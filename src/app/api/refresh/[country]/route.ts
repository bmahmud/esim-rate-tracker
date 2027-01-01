import { after, connection } from "next/server";
import { db } from "@/lib/db";
import { siteCountries } from "@/lib/data/site";
import { claimOnDemandRefresh, recordCountrySearch, runClaimedRefresh } from "@/lib/refresh/on-demand";
import { ON_DEMAND_MIN_INTERVAL_MS } from "@/lib/refresh/queue";

/**
 * "Check prices again" and the background refresh of a country with old or no data.
 * POST claims the country's hourly slot (one atomic update, so visitors can't stack refreshes),
 * replies at once and refreshes after the reply. GET reports progress for the page to poll.
 */

export const maxDuration = 300;

function countryOf(code: string) {
  const c = code.toUpperCase();
  return siteCountries().find((x) => x.code === c) ?? null;
}

async function status(code: string) {
  const [r] = await db()`select last_refreshed_at, last_refresh_attempt_at from countries where code = ${code}`;
  const iso = (d: Date | null) => (d ? new Date(d).toISOString() : null);
  return { lastRefreshedAt: iso(r?.last_refreshed_at ?? null), lastAttemptAt: iso(r?.last_refresh_attempt_at ?? null) };
}

export async function GET(_req: Request, ctx: RouteContext<"/api/refresh/[country]">) {
  await connection();
  const country = countryOf((await ctx.params).country);
  if (!country) return Response.json({ error: "Unknown country" }, { status: 404 });
  return Response.json(await status(country.code), { headers: { "cache-control": "no-store" } });
}

export async function POST(_req: Request, ctx: RouteContext<"/api/refresh/[country]">) {
  const country = countryOf((await ctx.params).country);
  if (!country) return Response.json({ error: "Unknown country" }, { status: 404 });
  const sql = db();
  // Counted as a search only here (the page calls this from the browser), so crawlers that
  // open every country page don't push all of them into the daily refresh.
  await recordCountrySearch(sql, country.code);
  if (!(await claimOnDemandRefresh(sql, country.code))) {
    const s = await status(country.code);
    const nextAllowedAt = s.lastAttemptAt ? new Date(Date.parse(s.lastAttemptAt) + ON_DEMAND_MIN_INTERVAL_MS).toISOString() : null;
    return Response.json({ started: false, ...s, nextAllowedAt }, { status: 429, headers: { "cache-control": "no-store" } });
  }
  const s = await status(country.code);
  after(async () => {
    try {
      const r = await runClaimedRefresh(sql, country.code);
      console.log(`[on-demand] ${country.code}: ${JSON.stringify({ ok: r.sourcesOk, failed: r.sourcesFailed })}`);
    } catch (e) {
      console.error(`[on-demand] ${country.code} failed`, e);
    }
  });
  return Response.json({ started: true, ...s }, { status: 202, headers: { "cache-control": "no-store" } });
}
