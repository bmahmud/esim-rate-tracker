import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import http from "node:http";
import https from "node:https";
import type { LookupFunction } from "node:net";
import zlib from "node:zlib";
import { DEFAULT_UA, waitForHost } from "../prices/http";
import { checkPublicUrl, isPublicAddress } from "./public-address";

/**
 * Fetch a URL that came from /admin. Each hop of a redirect chain is checked again, and the
 * address is checked when the connection is made (so a DNS answer can't swap in a private
 * address after the check). Time and size are capped. One request per 2 s per host.
 */

export type SafeFetchOptions = {
  timeoutMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
  minIntervalMs?: number;
  accept?: string;
  /** Tests only: which resolved addresses may be used. Defaults to public addresses only. */
  allowAddress?: (ip: string) => boolean;
};

export type SafeFetchResult = { url: string; finalUrl: string; status: number; body: string; fetchedAt: string };

export class BlockedUrlError extends Error {}

function guardedLookup(allow: (ip: string) => boolean): LookupFunction {
  return (hostname, options, callback) => {
    dnsLookup(hostname, { all: true, verbatim: true }, (err, addresses: LookupAddress[]) => {
      if (err) return callback(err, "", 4);
      const list = addresses ?? [];
      // Refuse the host if any answer is private: mixing public and private answers is a known trick.
      const bad = list.find((a) => !allow(a.address));
      if (!list.length || bad) {
        const e = new BlockedUrlError(`${hostname} resolves to a private or reserved address`);
        return callback(e as NodeJS.ErrnoException, "", 4);
      }
      if ((options as { all?: boolean }).all) return (callback as unknown as (e: null, a: LookupAddress[]) => void)(null, list);
      callback(null, list[0].address, list[0].family);
    });
  };
}

function requestOnce(
  url: URL,
  opts: Required<Pick<SafeFetchOptions, "timeoutMs" | "maxBytes" | "accept">> & { allow: (ip: string) => boolean; deadline: number },
): Promise<{ status: number; location: string | null; body: string }> {
  return new Promise((resolve, reject) => {
    const mod = url.protocol === "https:" ? https : http;
    const remaining = Math.max(1, opts.deadline - Date.now());
    const req = mod.request(
      url,
      {
        method: "GET",
        lookup: guardedLookup(opts.allow),
        headers: {
          "User-Agent": DEFAULT_UA,
          Accept: opts.accept,
          "Accept-Language": "en-US,en;q=0.8",
          "Accept-Encoding": "gzip, deflate, br",
        },
        timeout: remaining,
        // A fresh agent per request: no pooled socket to an address checked for another host.
        agent: false,
      },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400 && res.headers.location) {
          res.resume();
          return resolve({ status, location: res.headers.location, body: "" });
        }
        const declared = Number(res.headers["content-length"] ?? 0);
        if (declared > opts.maxBytes) {
          res.destroy();
          return reject(new Error(`response too large (${declared} bytes)`));
        }
        const enc = String(res.headers["content-encoding"] ?? "").toLowerCase();
        const stream =
          enc === "gzip" ? res.pipe(zlib.createGunzip()) :
          enc === "deflate" ? res.pipe(zlib.createInflate()) :
          enc === "br" ? res.pipe(zlib.createBrotliDecompress()) : res;
        const chunks: Buffer[] = [];
        let total = 0;
        stream.on("data", (c: Buffer) => {
          total += c.length;
          if (total > opts.maxBytes) {
            res.destroy();
            stream.destroy();
            reject(new Error(`response exceeded ${opts.maxBytes} bytes`));
            return;
          }
          chunks.push(c);
        });
        stream.on("end", () => resolve({ status, location: null, body: Buffer.concat(chunks).toString("utf8") }));
        stream.on("error", reject);
      },
    );
    req.on("timeout", () => req.destroy(new Error(`timed out after ${opts.timeoutMs} ms`)));
    req.on("error", reject);
    req.end();
  });
}

export async function safeFetch(input: string, options: SafeFetchOptions = {}): Promise<SafeFetchResult> {
  const {
    timeoutMs = 20_000,
    maxBytes = 4 * 1024 * 1024,
    maxRedirects = 5,
    minIntervalMs = 2000,
    accept = "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
    allowAddress = isPublicAddress,
  } = options;
  const deadline = Date.now() + timeoutMs;
  let current = input;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const check = checkPublicUrl(current);
    if (!check.ok) {
      // IP literals skip DNS, so the shape check is the only gate for them; tests may allow loopback.
      const host = (() => { try { return new URL(current).hostname.replace(/^\[|\]$/g, ""); } catch { return ""; } })();
      const testAllowed = allowAddress !== isPublicAddress && host && allowAddress(host) && /^https?:$/.test(new URL(current).protocol);
      if (!testAllowed) throw new BlockedUrlError(`${hop ? "redirect to " : ""}${current}: ${check.reason}`);
    }
    const url = new URL(current);
    await waitForHost(url.host, minIntervalMs);
    if (Date.now() > deadline) throw new Error(`timed out after ${timeoutMs} ms`);
    const r = await requestOnce(url, { timeoutMs, maxBytes, accept, allow: allowAddress, deadline });
    if (r.location) {
      current = new URL(r.location, url).toString();
      continue;
    }
    return { url: input, finalUrl: url.toString(), status: r.status, body: r.body, fetchedAt: new Date().toISOString() };
  }
  throw new Error(`more than ${maxRedirects} redirects`);
}
