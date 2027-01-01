import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

/**
 * Polite HTTP client for price sources.
 * - honest user agent
 * - at most one request every `minIntervalMs` per host (default 2 s)
 * - timeout and response size cap
 * - on-disk cache with TTL plus ETag/Last-Modified revalidation
 * - honours Retry-After on 429/503 (one retry)
 */

export const DEFAULT_UA =
  process.env.HTTP_USER_AGENT ?? "esim-rate-tracker/0.1 (+https://github.com/bmahmud/esim-rate-tracker)";

// Local runs cache in data/raw (gitignored). On Vercel the project folder is read-only, so use /tmp.
const CACHE_DIR =
  process.env.HTTP_CACHE_DIR ??
  (process.env.VERCEL ? path.join(os.tmpdir(), "http-cache") : path.join(process.cwd(), "data", "raw", "http-cache"));

export type FetchOptions = {
  ttlMs?: number;
  minIntervalMs?: number;
  timeoutMs?: number;
  maxBytes?: number;
  headers?: Record<string, string>;
  /** Skip the cache read (still writes). */
  fresh?: boolean;
};

export type FetchResult = {
  url: string;
  finalUrl: string;
  status: number;
  body: string;
  fetchedAt: string;
  fromCache: boolean;
};

type CacheEntry = FetchResult & { etag?: string; lastModified?: string };

const nextSlot = new Map<string, number>();

/** Wait for this host's next request slot (shared by every client in this process). */
export async function waitForHost(host: string, minIntervalMs: number) {
  const now = Date.now();
  const slot = Math.max(now, nextSlot.get(host) ?? 0);
  nextSlot.set(host, slot + minIntervalMs);
  if (slot > now) await new Promise((r) => setTimeout(r, slot - now));
}

function cacheFile(url: string) {
  return path.join(CACHE_DIR, createHash("sha1").update(url).digest("hex") + ".json");
}

async function readCache(url: string): Promise<CacheEntry | null> {
  try {
    return JSON.parse(await readFile(cacheFile(url), "utf8")) as CacheEntry;
  } catch {
    return null;
  }
}

/** The cache is an optimisation: a failed write never fails the fetch. */
async function writeCache(entry: CacheEntry) {
  try {
    await mkdir(CACHE_DIR, { recursive: true });
    await writeFile(cacheFile(entry.url), JSON.stringify(entry));
  } catch {
    /* read-only or full disk: skip caching */
  }
}

export async function politeFetch(url: string, opts: FetchOptions = {}): Promise<FetchResult> {
  const {
    ttlMs = 60 * 60 * 1000,
    minIntervalMs = 2000,
    timeoutMs = 25_000,
    maxBytes = 8 * 1024 * 1024,
    headers = {},
    fresh = false,
  } = opts;

  const cached = await readCache(url);
  if (cached && !fresh && Date.now() - Date.parse(cached.fetchedAt) < ttlMs) {
    return { ...cached, fromCache: true };
  }

  const host = new URL(url).host;
  const reqHeaders: Record<string, string> = {
    "User-Agent": DEFAULT_UA,
    Accept: "application/json, text/html;q=0.9, */*;q=0.5",
    "Accept-Language": "en-US,en;q=0.8",
    ...headers,
  };
  if (cached?.etag) reqHeaders["If-None-Match"] = cached.etag;
  if (cached?.lastModified) reqHeaders["If-Modified-Since"] = cached.lastModified;

  for (let attempt = 0; attempt < 2; attempt++) {
    await waitForHost(host, minIntervalMs);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    let res: Response;
    try {
      res = await fetch(url, { headers: reqHeaders, signal: ctrl.signal, redirect: "follow" });
    } finally {
      clearTimeout(timer);
    }

    if ((res.status === 429 || res.status === 503) && attempt === 0) {
      const ra = res.headers.get("retry-after");
      const waitMs = ra ? (/^\d+$/.test(ra) ? Number(ra) * 1000 : Math.max(0, Date.parse(ra) - Date.now())) : 30_000;
      if (waitMs > 120_000) throw new Error(`${url}: Retry-After ${Math.round(waitMs / 1000)} s is too long`);
      await new Promise((r) => setTimeout(r, waitMs));
      continue;
    }

    const fetchedAt = new Date().toISOString();
    if (res.status === 304 && cached) {
      const entry = { ...cached, fetchedAt };
      await writeCache(entry);
      return { ...entry, fromCache: true };
    }

    const body = await readCapped(res, maxBytes, url);
    const entry: CacheEntry = {
      url,
      finalUrl: res.url || url,
      status: res.status,
      body,
      fetchedAt,
      fromCache: false,
      etag: res.headers.get("etag") ?? undefined,
      lastModified: res.headers.get("last-modified") ?? undefined,
    };
    if (res.ok) await writeCache(entry);
    return entry;
  }
  throw new Error(`${url}: gave up after retry`);
}

async function readCapped(res: Response, maxBytes: number, url: string): Promise<string> {
  const len = Number(res.headers.get("content-length") ?? 0);
  if (len > maxBytes) throw new Error(`${url}: response too large (${len} bytes)`);
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error(`${url}: response exceeded ${maxBytes} bytes`);
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export async function fetchJson<T = unknown>(url: string, opts?: FetchOptions): Promise<{ data: T; res: FetchResult }> {
  const res = await politeFetch(url, opts);
  if (res.status < 200 || res.status >= 300) {
    throw new Error(`${url}: HTTP ${res.status} ${res.body.slice(0, 200)}`);
  }
  return { data: JSON.parse(res.body) as T, res };
}
