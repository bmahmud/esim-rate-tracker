/**
 * Database tests against an in-process Postgres (PGlite) through its socket server, using the
 * same postgres.js code as production: migration, refresh writes, holds, append-only history,
 * public read rules (RLS). Prices below are made up for tests only.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadOfferInputs } from "@/lib/data/offers";
import type { NormalizedPlan } from "@/lib/prices/types";
import { claimOnDemandRefresh, recordCountrySearch } from "@/lib/refresh/on-demand";
import { loadEnabledSources, writeBatch, type SourceRow } from "@/lib/refresh/store";

let pg: PGlite;
let server: PGLiteSocketServer;
let sql: postgres.Sql;
let airaloEd: SourceRow, gigskyEd: SourceRow;

const PORT = 55432 + Math.floor(Math.random() * 1000);
const now = Date.now();
const hoursAgo = (h: number) => new Date(now - h * 3_600_000).toISOString();

function plan(o: Partial<NormalizedPlan> = {}): NormalizedPlan {
  return {
    providerSlug: "airalo", source: "esimdata", sourcePlanId: "jp-5gb-30d", sourceUrl: "https://example.test/api/plans?country=JP",
    countryCode: "JP", name: "Japan 5 GB 30 days", amountMinor: 1000, currency: "USD", priceText: "10.00 USD",
    planType: "fixed", dataMb: 5120, dataText: "5 GB", dailyCapMb: null, throttleText: null, validityDays: 30,
    scope: "country", coverageLabel: null, countriesCovered: null, fiveG: true, hotspot: null, networks: ["Docomo"],
    coupon: null, introOffer: null, buyUrl: "https://example.test/buy", buyUrlViaThirdParty: false,
    checkedAt: hoursAgo(30), raw: { price: "10.00 USD" }, ...o,
  };
}

const batch = (source: SourceRow, plans: NormalizedPlan[], extra: { failed?: boolean; problems?: { level: "error" | "warn"; message: string }[] } = {}) =>
  writeBatch(sql, { runId: null, countryCode: "JP", source, plans, problems: extra.problems ?? [], failed: extra.failed ?? false });

beforeAll(async () => {
  pg = await PGlite.create();
  // Supabase's API roles, so the migration's grants and policies apply.
  await pg.exec(`create role anon nologin; create role authenticated nologin;`);
  server = new PGLiteSocketServer({ db: pg, port: PORT, host: "127.0.0.1" });
  await server.start();
  sql = postgres(`postgres://postgres:postgres@127.0.0.1:${PORT}/postgres`, {
    max: 1, prepare: false, onnotice: () => {},
    types: { bigint: { to: 20, from: [20], serialize: (x: number) => String(x), parse: (x: string) => Number(x) } },
  });
  const migration = await readFile(path.join(process.cwd(), "supabase/migrations/20261231000001_init.sql"), "utf8");
  await sql.unsafe(migration);

  await sql`insert into providers (slug, name, site_url) values
    ('airalo', 'Airalo', 'https://www.airalo.com/'), ('gigsky', 'GigSky', 'https://www.gigsky.com/')`;
  await sql`insert into provider_sources (provider_slug, kind, role, source_ref, live_check, published) values
    ('airalo', 'esimdata', 'primary', 'airalo', 'verified', true),
    ('gigsky', 'esimdata', 'primary', 'gigsky', 'mismatch', false)`;
  await sql`insert into countries (code, name, slug, popular_rank) values ('JP', 'Japan', 'japan', 1)`;
  const sources = await loadEnabledSources(sql);
  airaloEd = sources.find((s) => s.provider_slug === "airalo")!;
  gigskyEd = sources.find((s) => s.provider_slug === "gigsky")!;
}, 60_000);

afterAll(async () => {
  await sql?.end({ timeout: 2 });
  await server?.stop();
  await pg?.close();
});

describe("schema", () => {
  it("refuses to publish a source that was not verified without an owner exception", async () => {
    await expect(sql`update provider_sources set published = true where id = ${gigskyEd.id}`).rejects.toThrow(/check constraint/);
  });
  it("allows only one running refresh", async () => {
    await sql`insert into refresh_runs (trigger) values ('cron')`;
    await expect(sql`insert into refresh_runs (trigger) values ('cron')`).rejects.toThrow(/duplicate key/);
    await sql`delete from refresh_runs`;
  });
});

describe("refresh writes", () => {
  it("first sighting: stores the plan, a history row and the current price", async () => {
    const s = await batch(airaloEd, [plan()]);
    expect(s).toMatchObject({ plans: 1, changed: 1, held: 0 });
    const [cp] = await sql`select amount_minor, currency, checked_at, raw from current_prices`;
    expect(cp).toMatchObject({ amount_minor: 1000, currency: "USD", raw: { price: "10.00 USD" } });
    expect(new Date(cp.checked_at).toISOString()).toBe(hoursAgo(30));
    expect((await sql`select count(*)::int as n from price_checks`)[0].n).toBe(1);
    expect((await sql`select country_code from plan_countries`).map((r) => r.country_code)).toEqual(["JP"]);
  });

  it("the same check again writes nothing new", async () => {
    const s = await batch(airaloEd, [plan()]);
    expect(s).toMatchObject({ unchanged: 1, changed: 0 });
    expect((await sql`select count(*)::int as n from price_checks`)[0].n).toBe(1);
  });

  it("same price, newer check: moves the check time forward without a history row", async () => {
    const s = await batch(airaloEd, [plan({ checkedAt: hoursAgo(20), raw: { price: "10.00 USD", run: 2 } })]);
    expect(s.confirmed).toBe(1);
    const [cp] = await sql`select checked_at, raw from current_prices`;
    expect(new Date(cp.checked_at).toISOString()).toBe(hoursAgo(20));
    expect(cp.raw).toEqual({ price: "10.00 USD", run: 2 });
    expect((await sql`select count(*)::int as n from price_checks`)[0].n).toBe(1);
  });

  it("an older check is ignored", async () => {
    const s = await batch(airaloEd, [plan({ amountMinor: 900, checkedAt: hoursAgo(25) })]);
    expect(s.stale).toBe(1);
    expect((await sql`select amount_minor from current_prices`)[0].amount_minor).toBe(1000);
  });

  it("a normal price change adds history and updates the current price", async () => {
    const s = await batch(airaloEd, [plan({ amountMinor: 1100, priceText: "11.00 USD", checkedAt: hoursAgo(10) })]);
    expect(s.changed).toBe(1);
    expect((await sql`select amount_minor from current_prices`)[0].amount_minor).toBe(1100);
    expect((await sql`select count(*)::int as n from price_checks where status = 'accepted'`)[0].n).toBe(2);
  });

  it("a change over 40% is held: history row, review item, current price untouched", async () => {
    const s = await batch(airaloEd, [plan({ amountMinor: 2000, checkedAt: hoursAgo(5) })]);
    expect(s.held).toBe(1);
    expect((await sql`select amount_minor from current_prices`)[0].amount_minor).toBe(1100);
    const [held] = await sql`select status, hold_reasons from price_checks where status = 'held'`;
    expect(held.hold_reasons).toEqual(["large_change"]);
    const items = await sql`select kind, status, details from review_items`;
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ kind: "large_change", status: "open" });
    expect(items[0].details.previous.amountMinor).toBe(1100);
  });

  it("the same problem seen again updates the open review item instead of adding one", async () => {
    await batch(airaloEd, [plan({ amountMinor: 2000, checkedAt: hoursAgo(4) })]);
    expect((await sql`select count(*)::int as n from review_items`)[0].n).toBe(1);
    expect((await sql`select cardinality(price_check_ids) as n from review_items`)[0].n).toBe(2);
  });

  it("a failed source writes only its error; old prices keep their real check time", async () => {
    const before = await sql`select checked_at from current_prices`;
    const s = await batch(airaloEd, [], { failed: true, problems: [{ level: "error", message: "HTTP 503" }] });
    expect(s.failed).toBe(true);
    expect(await sql`select checked_at from current_prices`).toEqual(before);
    const [st] = await sql`select last_error, last_plan_count from source_country_status where source_id = ${airaloEd.id}`;
    expect(st).toMatchObject({ last_error: "HTTP 503", last_plan_count: 1 });
  });

  it("a plan count falling by more than half holds the batch and keeps the old baseline", async () => {
    const many = Array.from({ length: 6 }, (_, i) =>
      plan({ sourcePlanId: `m${i}`, dataMb: 1024 * (i + 1), amountMinor: 500 + i * 100, checkedAt: hoursAgo(3) }));
    await batch(airaloEd, [plan({ amountMinor: 1100, checkedAt: hoursAgo(3) }), ...many]);
    expect((await sql`select last_plan_count from source_country_status where source_id = ${airaloEd.id}`)[0].last_plan_count).toBe(7);

    const s = await batch(airaloEd, [plan({ sourcePlanId: "m0", dataMb: 1024, amountMinor: 450, checkedAt: hoursAgo(2) })]);
    expect(s).toMatchObject({ countDropped: true, held: 1, changed: 0 });
    expect((await sql`select amount_minor from current_prices c join plans p on p.id = c.plan_id where p.source_plan_id = 'm0'`)[0].amount_minor).toBe(500);
    expect((await sql`select last_plan_count from source_country_status where source_id = ${airaloEd.id}`)[0].last_plan_count).toBe(7);
    expect((await sql`select count(*)::int as n from review_items where kind = 'plan_count_drop'`)[0].n).toBe(1);
  });
});

describe("price history is append-only", () => {
  it("refuses to change or delete an accepted check", async () => {
    const [row] = await sql`select id from price_checks where status = 'accepted' limit 1`;
    await expect(sql`update price_checks set amount_minor = 1 where id = ${row.id}`).rejects.toThrow(/append-only/);
    await expect(sql`delete from price_checks where id = ${row.id}`).rejects.toThrow(/append-only/);
  });
  it("lets only a held check's status change (owner review)", async () => {
    const [row] = await sql`select id from price_checks where status = 'held' limit 1`;
    await sql`update price_checks set status = 'rejected' where id = ${row.id}`;
    await expect(sql`update price_checks set status = 'accepted' where id = ${row.id}`).rejects.toThrow(/append-only/);
  });
});

describe("published data and public read rules", () => {
  beforeAll(async () => {
    // An unpublished source (GigSky: live prices did not match) with a fresh price.
    await batch(gigskyEd, [plan({ providerSlug: "gigsky", sourcePlanId: "g1", checkedAt: hoursAgo(1) })]);
    // A price older than 7 days.
    await batch(airaloEd, [plan({ sourcePlanId: "old", validityDays: 7, checkedAt: hoursAgo(200) })]);
  });

  it("the server read returns published, active, fresh-enough prices only", async () => {
    const inputs = await loadOfferInputs("JP", sql);
    expect(new Set(inputs.map((i) => i.providerSlug))).toEqual(new Set(["airalo"]));
    expect(inputs.some((i) => i.shapeKey.includes("|7|"))).toBe(false);
    const main = inputs.find((i) => i.shapeKey === "airalo|fixed|5120|30|country|JP")!;
    expect(main).toMatchObject({ amountMinor: 1100, currency: "USD", liveChecked: true, fiveG: true, hotspot: null, networks: ["Docomo"] });
  });

  it("anon sees the same rows through RLS, and never raw payloads or history", async () => {
    const asAnon = async <T>(q: (t: postgres.Sql) => Promise<T>) =>
      sql.begin(async (tx) => {
        const t = tx as unknown as postgres.Sql;
        await t`set local role anon`;
        return q(t);
      });

    const plans = await asAnon((t) => t`select provider_slug from plans`);
    expect(new Set(plans.map((r) => r.provider_slug))).toEqual(new Set(["airalo"]));

    const prices = await asAnon((t) => t`select plan_id, amount_minor, checked_at from current_prices`);
    expect(prices.length).toBeGreaterThan(0);
    expect(prices.every((r) => Date.parse(r.checked_at) > now - 7 * 24 * 3_600_000)).toBe(true);

    await expect(asAnon((t) => t`select raw from current_prices`)).rejects.toThrow(/permission denied/);
    await expect(asAnon((t) => t`select * from price_checks`)).rejects.toThrow(/permission denied/);
    await expect(asAnon((t) => t`select * from review_items`)).rejects.toThrow(/permission denied/);
    await expect(asAnon((t) => t`insert into countries (code, name, slug) values ('XX', 'X', 'x')`)).rejects.toThrow(/permission denied/);
    const sources = await asAnon((t) => t`select provider_slug from provider_sources`);
    expect(sources.map((r) => r.provider_slug)).toEqual(["airalo"]);
  });
});

describe("searches and on-demand refresh slots", () => {
  it("records a search", async () => {
    await recordCountrySearch(sql, "JP");
    const [c] = await sql`select last_searched_at from countries where code = 'JP'`;
    expect(Date.now() - Date.parse(c.last_searched_at)).toBeLessThan(60_000);
  });
  it("gives out the hourly slot once", async () => {
    await sql`update countries set last_refresh_attempt_at = null where code = 'JP'`;
    expect(await claimOnDemandRefresh(sql, "JP")).toBe(true);
    expect(await claimOnDemandRefresh(sql, "JP")).toBe(false);
    await sql`update countries set last_refresh_attempt_at = now() - interval '61 minutes' where code = 'JP'`;
    expect(await claimOnDemandRefresh(sql, "JP")).toBe(true);
  });
});
