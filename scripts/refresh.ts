/**
 * Run the refresh locally against the database in .env.local.
 *
 *   npm run refresh -- JP AE   # refresh these countries now (trigger "manual")
 *   npm run refresh -- --step  # one step of the daily queue, as the cron would
 *   npm run refresh -- --all   # run the daily queue to the end, step after step
 */
import { loadEnvConfig } from "@next/env";
import { closeDb, db } from "../src/lib/db";
import { fetchEsimadviceFreshness } from "../src/lib/prices/adapters/esimadvice";
import { fetchEcbRates } from "../src/lib/prices/fx";
import { refreshCountry } from "../src/lib/refresh/country";
import { runRefreshStep } from "../src/lib/refresh/run";
import { storeRates } from "../src/lib/refresh/store";

async function main() {
  loadEnvConfig(process.cwd());
  const sql = db();
  const args = process.argv.slice(2);
  const log = (m: string) => console.log(m);

  if (args.includes("--step") || args.includes("--all")) {
    for (;;) {
      const r = await runRefreshStep(sql, { trigger: "manual", log });
      console.log(JSON.stringify(r));
      if (r.status !== "stepped" || r.finished || !args.includes("--all")) break;
    }
    return;
  }

  const codes = args.map((a) => a.toUpperCase()).filter((a) => /^[A-Z]{2}$/.test(a));
  if (!codes.length) throw new Error("give country codes, --step or --all");
  await storeRates(sql, await fetchEcbRates());
  const freshness = await fetchEsimadviceFreshness();
  const [run] = await sql`insert into refresh_runs (trigger, status, queue) values ('manual', 'partial', ${codes}) returning id`;
  for (const code of codes) {
    const r = await refreshCountry(sql, code, { runId: run.id, freshness });
    await sql`update refresh_runs set done = array_append(done, ${code}), results = results || ${sql.json({ [code]: r } as never)} where id = ${run.id}`;
    console.log(`\n${code}: ${r.sourcesOk} sources ok, ${r.sourcesFailed} failed, ${r.disagreements} disagreements`);
    for (const b of r.batches) {
      if (!b.plans && !b.failed) continue;
      console.log(
        `  ${b.providerSlug} ${b.kind}: ${b.plans} plans, ${b.changed} new/changed, ${b.confirmed} confirmed, ${b.unchanged} unchanged, ${b.held} held${b.countDropped ? " (count fell by half: held)" : ""}${b.failed ? " FAILED " + b.problems.filter((p) => p.startsWith("error")).slice(0, 2).join(" | ") : ""}`,
      );
    }
  }
  await sql`update refresh_runs set status = 'done', finished_at = now(), queue = '{}' where id = ${run.id}`;
}

main()
  .catch((e) => {
    console.error(`refresh failed: ${(e as Error).message}`);
    process.exitCode = 1;
  })
  .finally(closeDb);
