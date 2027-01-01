import { PROVIDERS, type ProviderSeed } from "./providers.seed";

/**
 * Price sources per provider for the database, with the Phase 1 live comparison results
 * (docs/coverage.md, 31 Dec 2026). A source is published only when it was verified against
 * the live site, or by an owner exception (publishWithoutLiveCheck).
 */

export type LiveCheck = "verified" | "mismatch" | "unverified" | "not_checked";

export type SourceSeed = {
  providerSlug: string;
  kind: "esimdata" | "esimadvice" | "page";
  role: "primary" | "backup";
  sourceRef: string;
  liveCheck: LiveCheck;
  liveCheckNote: string;
  published: boolean;
  publishException: { decidedOn: string; reason: string } | null;
};

export const PHASE1_CHECKED_AT = "2026-12-31T00:00:00Z";

/** Phase 1 results: "<provider>:<kind>" → result. Anything not listed is not_checked. */
const PHASE1: Record<string, { result: LiveCheck; note: string }> = {
  "airalo:esimdata": { result: "verified", note: "Phase 1: 3 match / 0 mismatch / 0 unverified" },
  "airalo:esimadvice": { result: "verified", note: "Phase 1: 3 / 0 / 0" },
  "mobimatter:esimdata": { result: "verified", note: "Phase 1: 3 / 0 / 0" },
  "mobimatter:esimadvice": { result: "unverified", note: "Phase 1: 1 / 0 / 2 (live price not readable)" },
  "nomad:esimdata": { result: "verified", note: "Phase 1: 3 / 0 / 0" },
  "nomad:esimadvice": { result: "verified", note: "Phase 1: 3 / 0 / 0" },
  "gigsky:esimdata": { result: "mismatch", note: "Phase 1: 0 / 3 / 0 (site sale price; owner decision 1A: unpublished during sales)" },
  "gigsky:esimadvice": { result: "mismatch", note: "Phase 1: 0 / 3 / 0" },
  "ubigi:esimdata": { result: "verified", note: "Phase 1: 3 / 0 / 0" },
  "ubigi:esimadvice": { result: "unverified", note: "Phase 1: 0 / 0 / 3 (live price not readable)" },
  "breeze:page": { result: "verified", note: "Phase 1: 3 / 0 / 0" },
  "breeze:esimadvice": { result: "verified", note: "Phase 1: 3 / 0 / 0" },
  "roamless:esimdata": { result: "verified", note: "Phase 1: 3 / 0 / 0" },
  "redteago:esimdata": { result: "verified", note: "Phase 1: 3 / 0 / 0" },
  "airhub:esimdata": { result: "verified", note: "Phase 1: 3 / 0 / 0" },
  "jetpac:esimdata": { result: "verified", note: "Phase 1: 3 / 0 / 0" },
  "esimio:page": { result: "verified", note: "Phase 1: 3 / 0 / 0" },
  "blueesim:page": { result: "verified", note: "Phase 1: 3 / 0 / 0 (USD as Blue displays it)" },
  "esimdubai:page": { result: "verified", note: "Phase 1: 3 / 0 / 0" },
  "nadanada:esimadvice": { result: "not_checked", note: "No country page exists to compare with" },
};

function seedFor(p: ProviderSeed, kind: SourceSeed["kind"], role: SourceSeed["role"], sourceRef: string): SourceSeed {
  const r = PHASE1[`${p.slug}:${kind}`] ?? { result: "not_checked" as const, note: "" };
  const exception = role === "primary" ? p.publishWithoutLiveCheck ?? null : null;
  return {
    providerSlug: p.slug,
    kind,
    role,
    sourceRef,
    liveCheck: r.result,
    liveCheckNote: r.note,
    published: r.result === "verified" || exception !== null,
    publishException: exception,
  };
}

export function sourceSeeds(): SourceSeed[] {
  const out: SourceSeed[] = [];
  for (const p of PROVIDERS) {
    const s = p.source;
    if (s.kind === "esimdata") {
      out.push(seedFor(p, "esimdata", "primary", s.slug));
      if (s.esimadviceSlug) out.push(seedFor(p, "esimadvice", "backup", s.esimadviceSlug));
    } else if (s.kind === "esimadvice") {
      out.push(seedFor(p, "esimadvice", "primary", s.slug));
    } else if (s.kind === "page") {
      out.push(seedFor(p, "page", "primary", s.adapter));
      if (s.esimadviceSlug) out.push(seedFor(p, "esimadvice", "backup", s.esimadviceSlug));
    }
  }
  return out;
}

/** Providers without a tracked price: "Price not tracked. Check on {provider}." */
export function linkOnlyNote(p: ProviderSeed): string | null {
  return p.source.kind === "link-only" || p.source.kind === "investigate" ? p.source.note : null;
}
