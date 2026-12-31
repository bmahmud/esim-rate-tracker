import { politeFetch } from "../../http";
import type { CountryRef } from "../../countries";
import type { AdapterResult } from "../../types";
import { type BlueConversion, parseBlueesimPage, readBlueConversion } from "./blueesim";
import { parseBreezePage } from "./breeze";
import { parseEsimdubaiPage } from "./esimdubai";
import { parseEsimioPage } from "./esimio";
import { parseSimoptionsPage } from "./simoptions";

export type PageAdapterId = "esimio" | "blueesim" | "simoptions" | "esimdubai" | "breeze";

type Parser = (html: string, url: string, countryCode: string, fetchedAt: string, extra?: unknown) => AdapterResult;

/** Optional step that reads more from the site (e.g. a script) before parsing. Its problems are kept. */
type Prepare = (html: string, url: string) => Promise<{ extra: unknown; problems: AdapterResult["problems"] }>;

const ADAPTERS: Record<PageAdapterId, { url: (c: CountryRef) => string | null; parse: Parser; prepare?: Prepare }> = {
  esimio: {
    url: (c) => (c.slugs.esimio ? `https://esim.io/destinations/esim-${c.slugs.esimio}` : null),
    parse: parseEsimioPage,
  },
  blueesim: {
    url: (c) => (c.slugs.blueesim ? `https://blue-esim.com/en/${c.slugs.blueesim}` : null),
    parse: (h, u, c, f, extra) => parseBlueesimPage(h, u, c, f, (extra as BlueConversion | null) ?? null),
    prepare: findBlueConversion,
  },
  simoptions: {
    url: (c) => (c.slugs.simoptions ? `https://www.simoptions.com/esim-${c.slugs.simoptions}/` : null),
    parse: parseSimoptionsPage,
  },
  esimdubai: {
    url: (c) => (c.code === "AE" ? "https://esimdubai.net/product/esim-uae-fixed-data/" : null),
    parse: parseEsimdubaiPage,
  },
  breeze: {
    url: (c) => (c.slugs.breeze ? `https://breezesim.com/products/esim-${c.slugs.breeze}` : null),
    parse: parseBreezePage,
  },
};

let blueConversionCache: BlueConversion | null | undefined;

/**
 * Read Blue's EUR→USD display rate from the scripts the page loads (layout chunks first).
 * Returns null (→ EUR prices are kept) when it can't be found or its code shape changed.
 */
async function findBlueConversion(html: string, pageUrl: string): Promise<{ extra: unknown; problems: AdapterResult["problems"] }> {
  if (blueConversionCache !== undefined) return { extra: blueConversionCache, problems: [] };
  const origin = new URL(pageUrl).origin;
  const srcs = [...new Set([...html.matchAll(/\/_next\/static\/chunks\/[^"'\s]+?\.js/g)].map((m) => m[0]))];
  srcs.sort((a, b) => Number(/layout/.test(b)) - Number(/layout/.test(a)));
  for (const src of srcs.slice(0, 40)) {
    const url = origin + src;
    try {
      const res = await politeFetch(url, { ttlMs: 6 * 3600_000, headers: { Accept: "*/*" } });
      if (res.status !== 200) continue;
      const conv = readBlueConversion(res.body, url);
      if (conv) {
        blueConversionCache = conv;
        return { extra: conv, problems: [] };
      }
    } catch {
      /* try the next script */
    }
  }
  blueConversionCache = null;
  return {
    extra: null,
    problems: [{ level: "warn", message: "Blue's USD display code not found or changed; prices kept in EUR", url: pageUrl }],
  };
}

/** Cloudflare-style interstitials ("Just a moment...", cf-chl, captcha). */
export function isChallengePage(body: string): boolean {
  const head = body.slice(0, 20_000);
  return body.length < 80_000 && /<title>\s*Just a moment\.\.\.|cf-chl-|challenge-platform\/h\/|captcha-container/i.test(head);
}

export function pageUrlFor(adapter: PageAdapterId, country: CountryRef): string | null {
  return ADAPTERS[adapter].url(country);
}

/** Fetch and parse one provider page. Never throws: failures become problems. */
export async function fetchPageAdapter(adapter: PageAdapterId, country: CountryRef): Promise<AdapterResult> {
  const url = ADAPTERS[adapter].url(country);
  if (!url) return { plans: [], problems: [], meta: { skipped: "country not served" } };
  try {
    const res = await politeFetch(url, { headers: { Accept: "text/html" } });
    if (isChallengePage(res.body)) {
      return {
        plans: [],
        problems: [{ level: "error", message: `bot protection challenge (HTTP ${res.status}); not bypassed. Treat as link-only or manual.`, url }],
        meta: { blockedByBotProtection: true },
      };
    }
    if (res.status !== 200) {
      return { plans: [], problems: [{ level: "error", message: `HTTP ${res.status}`, url }] };
    }
    const prep = ADAPTERS[adapter].prepare ? await ADAPTERS[adapter].prepare!(res.body, res.finalUrl) : { extra: undefined, problems: [] };
    const r = ADAPTERS[adapter].parse(res.body, res.finalUrl, country.code, res.fetchedAt, prep.extra);
    return { ...r, problems: [...prep.problems, ...r.problems], meta: { ...(r.meta ?? {}), fetchedAt: res.fetchedAt, finalUrl: res.finalUrl } };
  } catch (e) {
    return { plans: [], problems: [{ level: "error", message: (e as Error).message, url }] };
  }
}
