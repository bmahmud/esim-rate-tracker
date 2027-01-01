/**
 * Admin database flows against in-process Postgres (PGlite), same postgres.js code as production.
 * Prices below are made up for tests only.
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parseManualPrice } from "@/lib/admin/forms";
import { pricesCsv } from "@/lib/admin/export";
import {
  addSource, approvePreview, createSite, decideReview, getSite, importSites, listPrices, listReviews, recordPreview, saveManualPrices,
  setSourceEnabled, updatePageConfig, updateSite,
} from "@/lib/admin/store";
import { loadOfferInputs } from "@/lib/data/offers";
import type { NormalizedPlan } from "@/lib/prices/types";
import { loadEnabledSources, writeBatch } from "@/lib/refresh/store";

let pg: PGlite;
let server: PGLiteSocketServer;
let sql: postgres.Sql;
const PORT = 56500 + Math.floor(Math.random() * 1000);
const OWNER = "owner@example.test";
const now = new Date();
const hoursAgo = (h: number) => new Date(now.getTime() - h * 3_600_000);

const site = {
  slug: "testsim", name: "TestSim", site_url: "https://www.testsim.example/", logo_url: undefined,
  country_url_template: "https://www.testsim.example/esim/{slug}", countries_served: null, is_comparison_site: false, link_only_note: undefined,
};
const pageConfig = { mode: "css" as const, currency: "USD", scope: "country" as const, item: ".plan", price: ".price", name: "h3" };

function manual(o: Record<string, string>) {
  const r = parseManualPrice(
    { provider: "testsim", country: "JP", data: "5 GB", days: "30", price: "8.50", currency: "USD", source_url: "https://www.testsim.example/esim/japan", checked_at: hoursAgo(2).toISOString(), ...o },
    { knownCountries: new Set(["JP"]), knownProviders: new Set(["testsim", "apisim"]), now },
  );
  if (!r.ok) throw new Error(r.errors.join("; "));
  return r.value;
}

const preview = (over: Partial<Parameters<typeof recordPreview>[0]> = {}) =>
  recordPreview(
    {
      providerSlug: "testsim", kind: "page", sourceRef: "custom", config: pageConfig, urlTemplate: site.country_url_template,
      countryCode: "JP", liveUrl: "https://www.testsim.example/esim/japan", planCount: 3, problems: [], sample: [], createdBy: OWNER, ...over,
    },
    sql,
  );

beforeAll(async () => {
  pg = await PGlite.create();
  await pg.exec(`create role anon nologin; create role authenticated nologin;`);
  server = new PGLiteSocketServer({ db: pg, port: PORT, host: "127.0.0.1" });
  await server.start();
  sql = postgres(`postgres://postgres:postgres@127.0.0.1:${PORT}/postgres`, {
    max: 1, prepare: false, onnotice: () => {},
    types: { bigint: { to: 20, from: [20], serialize: (x: number) => String(x), parse: (x: string) => Number(x) } },
  });
  const dir = path.join(process.cwd(), "supabase/migrations");
  for (const f of (await readdir(dir)).filter((x) => x.endsWith(".sql")).sort()) await sql.unsafe(await readFile(path.join(dir, f), "utf8"));
  await sql`insert into countries (code, name, slug, popular_rank) values ('JP', 'Japan', 'japan', 1)`;
}, 60_000);

afterAll(async () => {
  await sql?.end({ timeout: 2 });
  await server?.stop();
  await pg?.close();
});

describe("add a site", () => {
  it("saves a new site hidden, with its page source off", async () => {
    const r = await createSite(site, { kind: "page", ref: "custom", config: pageConfig }, sql);
    expect(r.ok).toBe(true);
    const s = (await getSite("testsim", sql))!;
    expect(s.status).toBe("paused");
    expect(s.sources[0]).toMatchObject({ kind: "page", enabled: false, published: false, liveCheck: "not_checked" });
    expect(await loadEnabledSources(sql)).toHaveLength(0);
    expect((await createSite(site, { kind: "none" }, sql)).ok).toBe(false);
  });

  it("won't turn a source on without an approved preview", async () => {
    const s = (await getSite("testsim", sql))!;
    expect((await setSourceEnabled(s.sources[0].id, true, sql)).ok).toBe(false);
  });

  it("refuses previews that found nothing, are too old, or used other settings", async () => {
    const empty = await preview({ planCount: 0 });
    expect((await approvePreview(empty, { admin: OWNER, templateOk: true }, sql)).message).toMatch(/no plans/);
    const old = await preview();
    const later = new Date(now.getTime() + 25 * 3_600_000);
    expect((await approvePreview(old, { admin: OWNER, templateOk: true, now: later }, sql)).message).toMatch(/over a day old/);
    const other = await preview({ config: { ...pageConfig, price: ".other" } });
    expect((await approvePreview(other, { admin: OWNER, templateOk: true }, sql)).message).toMatch(/settings changed/);
  });

  it("approving a matching preview verifies, publishes and shows the site", async () => {
    const id = await preview();
    const r = await approvePreview(id, { admin: OWNER, templateOk: true }, sql);
    expect(r.ok).toBe(true);
    const s = (await getSite("testsim", sql))!;
    expect(s.status).toBe("active");
    expect(s.templateVerified).toBe(true);
    expect(s.sources[0]).toMatchObject({ enabled: true, published: true, liveCheck: "verified", approvedPreviewId: id });
    expect(s.sources[0].liveCheckNote).toMatch(/Owner compared 3 plans for JP/);
    const enabled = await loadEnabledSources(sql);
    expect(enabled[0]).toMatchObject({ provider_slug: "testsim", kind: "page", source_ref: "custom", country_url_template: site.country_url_template });
    expect(enabled[0].config).toMatchObject({ item: ".plan" });
    expect((await approvePreview(id, { admin: OWNER, templateOk: true }, sql)).ok).toBe(false); // once only
  });

  it("changed page settings switch the source off until approved again", async () => {
    const s = (await getSite("testsim", sql))!;
    await updatePageConfig(s.sources[0].id, { ...pageConfig, price: ".now" }, sql);
    expect((await getSite("testsim", sql))!.sources[0]).toMatchObject({ enabled: false, published: false, liveCheck: "not_checked" });
    const id = await preview({ config: { ...pageConfig, price: ".now" } });
    expect((await approvePreview(id, { admin: OWNER, templateOk: false }, sql)).ok).toBe(true);
  });

  it("a changed country template unconfirms links and switches the page source off", async () => {
    const r = await updateSite("testsim", { ...site, country_url_template: "https://www.testsim.example/destinations/{slug}" }, sql);
    expect(r.message).toMatch(/page source is off/);
    const s = (await getSite("testsim", sql))!;
    expect(s.templateVerified).toBe(false);
    expect(s.sources[0].enabled).toBe(false);
    const stale = await preview(); // preview with the old template
    expect((await approvePreview(stale, { admin: OWNER, templateOk: true }, sql)).message).toMatch(/template changed/);
  });

  it("a manual source is on as soon as it's added", async () => {
    expect((await addSource("testsim", { kind: "manual", ref: "owner", config: {} }, sql)).ok).toBe(true);
    const m = (await getSite("testsim", sql))!.sources.find((x) => x.kind === "manual")!;
    expect(m).toMatchObject({ enabled: true, published: true, liveCheck: "verified" });
  });
});

describe("manual prices", () => {
  it("publish with the owner's check time and show on the country page", async () => {
    const s = await saveManualPrices([manual({})], sql);
    expect(s).toMatchObject({ saved: 1, olderThanStored: 0 });
    const offers = await loadOfferInputs("JP", sql);
    const mine = offers.find((o) => o.sourceKind === "manual")!;
    expect(mine).toMatchObject({ amountMinor: 850, currency: "USD", liveChecked: true, sourceUrl: "https://www.testsim.example/esim/japan" });
    expect(mine.checkedAt).toBe(new Date(manual({}).checkedAt).toISOString());
  });

  it("a correction over 40% is the owner's decision: published, with history kept", async () => {
    const s = await saveManualPrices([manual({ price: "19.00", checked_at: hoursAgo(1).toISOString() })], sql);
    expect(s.saved).toBe(1);
    const [cp] = await sql`select c.amount_minor from current_prices c join plans p on p.id = c.plan_id join provider_sources s on s.id = p.source_id where s.kind = 'manual'`;
    expect(cp.amount_minor).toBe(1900);
    expect((await sql`select count(*)::int as n from price_checks where status = 'accepted'`)[0].n).toBe(2);
    expect((await listReviews("open", sql)).length).toBe(0);
  });

  it("an older entry never moves a price back in time", async () => {
    const s = await saveManualPrices([manual({ price: "5.00", checked_at: hoursAgo(5).toISOString() })], sql);
    expect(s).toMatchObject({ saved: 0, olderThanStored: 1 });
  });

  it("list and export: manual only, or every current price", async () => {
    const mine = await listPrices({ manualOnly: true }, sql);
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ country: "JP", amountMinor: 1900, currency: "USD", sourceKind: "manual" });
    const all = await listPrices({ manualOnly: false }, sql);
    expect(all.length).toBeGreaterThanOrEqual(1);
    const csv = pricesCsv(mine, { audit: false });
    expect(csv.split("\r\n")[1]).toContain(",19.00,USD,");
  });

  it("a single manual price doesn't set or trip the plan-count rule", async () => {
    const rows = await sql`select st.last_plan_count from source_country_status st join provider_sources s on s.id = st.source_id where s.kind = 'manual'`;
    expect(rows).toHaveLength(0);
  });
});

describe("review decisions", () => {
  let apiSourceId: number;
  const apiPlan = (o: Partial<NormalizedPlan> = {}): NormalizedPlan => ({
    ...manual({}), providerSlug: "apisim", source: "esimdata", sourcePlanId: "jp-1", sourceUrl: "https://api.example.test/plans?country=JP",
    priceText: "10.00 USD", amountMinor: 1000, raw: { price: "10.00 USD" }, ...o,
  });

  beforeAll(async () => {
    await sql`insert into providers (slug, name, site_url) values ('apisim', 'ApiSim', 'https://apisim.example/')`;
    const [s] = await sql`insert into provider_sources (provider_slug, kind, source_ref, live_check, published) values ('apisim', 'esimdata', 'apisim', 'verified', true) returning id`;
    apiSourceId = s.id;
  });

  const source = () => ({ id: apiSourceId, provider_slug: "apisim", kind: "esimdata" as const, role: "primary" as const, source_ref: "apisim", countries_served: null });

  it("approving a held change publishes it and closes the item", async () => {
    await writeBatch(sql, { runId: null, countryCode: "JP", source: source(), plans: [apiPlan({ checkedAt: hoursAgo(10).toISOString() })], problems: [], failed: false });
    await writeBatch(sql, { runId: null, countryCode: "JP", source: source(), plans: [apiPlan({ amountMinor: 2000, priceText: "20.00 USD", checkedAt: hoursAgo(3).toISOString() })], problems: [], failed: false });
    const [item] = await listReviews("open", sql);
    expect(item.kind).toBe("large_change");
    expect(item.heldChecks[0]).toMatchObject({ amountMinor: 2000, status: "held" });
    expect((await decideReview(item.id, "approve", { admin: OWNER, note: "checked the site" }, sql)).message).toMatch(/1 price published/);
    const [cp] = await sql`select amount_minor from current_prices where plan_id = ${item.planId}`;
    expect(cp.amount_minor).toBe(2000);
    const [closed] = await listReviews("closed", sql);
    expect(closed).toMatchObject({ status: "approved", resolvedBy: OWNER, note: "checked the site" });
    expect((await decideReview(item.id, "reject", { admin: OWNER }, sql)).ok).toBe(false);
  });

  it("rejecting keeps the held price off and marks it rejected in history", async () => {
    await writeBatch(sql, { runId: null, countryCode: "JP", source: source(), plans: [apiPlan({ amountMinor: 500, priceText: "5.00 USD", checkedAt: hoursAgo(1).toISOString() })], problems: [], failed: false });
    const [item] = await listReviews("open", sql);
    await decideReview(item.id, "reject", { admin: OWNER }, sql);
    const [cp] = await sql`select amount_minor from current_prices where plan_id = ${item.planId}`;
    expect(cp.amount_minor).toBe(2000);
    const [c] = await sql`select status from price_checks where id = ${item.heldChecks[0].id}`;
    expect(c.status).toBe("rejected");
  });

  it("price history stays append-only", async () => {
    await expect(sql`delete from price_checks`).rejects.toThrow(/append-only/);
    await expect(sql`update price_checks set amount_minor = 1 where status = 'accepted'`).rejects.toThrow(/append-only/);
  });
});

describe("sites import", () => {
  it("creates new sites hidden with API sources off, and updates existing ones", async () => {
    const r = await importSites(
      [
        { site: { ...site, slug: "newsim", name: "NewSim" }, templateVerified: false, status: "active", sources: [{ kind: "esimdata", ref: "newsim", config: {} }] },
        { site: { ...site, name: "TestSim Renamed", country_url_template: "https://www.testsim.example/destinations/{slug}" }, templateVerified: false, status: null, sources: [] },
      ],
      sql,
    );
    expect(r.message).toMatch(/1 new site .*1 updated, 1 new source/);
    const n = (await getSite("newsim", sql))!;
    expect(n.status).toBe("paused");
    expect(n.sources[0]).toMatchObject({ enabled: false, published: false });
    expect((await getSite("testsim", sql))!.name).toBe("TestSim Renamed");
  });
});
