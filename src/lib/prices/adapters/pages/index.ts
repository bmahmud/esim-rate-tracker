import { politeFetch } from "../../http";
import type { CountryRef } from "../../countries";
import type { AdapterResult } from "../../types";
import { parseBlueesimPage } from "./blueesim";
import { parseEsimdubaiPage } from "./esimdubai";
import { parseEsimioPage } from "./esimio";
import { parseSimoptionsPage } from "./simoptions";

export type PageAdapterId = "esimio" | "blueesim" | "simoptions" | "esimdubai";

type Parser = (html: string, url: string, countryCode: string, fetchedAt: string) => AdapterResult;

const ADAPTERS: Record<PageAdapterId, { url: (c: CountryRef) => string | null; parse: Parser }> = {
  esimio: {
    url: (c) => (c.slugs.esimio ? `https://esim.io/destinations/esim-${c.slugs.esimio}` : null),
    parse: parseEsimioPage,
  },
  blueesim: {
    url: (c) => (c.slugs.blueesim ? `https://blue-esim.com/en/${c.slugs.blueesim}` : null),
    parse: parseBlueesimPage,
  },
  simoptions: {
    url: (c) => (c.slugs.simoptions ? `https://www.simoptions.com/esim-${c.slugs.simoptions}/` : null),
    parse: parseSimoptionsPage,
  },
  esimdubai: {
    url: (c) => (c.code === "AE" ? "https://esimdubai.net/product/esim-uae-fixed-data/" : null),
    parse: parseEsimdubaiPage,
  },
};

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
    const r = ADAPTERS[adapter].parse(res.body, res.finalUrl, country.code, res.fetchedAt);
    return { ...r, meta: { ...(r.meta ?? {}), fetchedAt: res.fetchedAt, finalUrl: res.finalUrl } };
  } catch (e) {
    return { plans: [], problems: [{ level: "error", message: (e as Error).message, url }] };
  }
}
