import type postgres from "postgres";
import { fetchEsimadviceFreshness, type FreshnessMap } from "../prices/adapters/esimadvice";
import { fetchEcbRates } from "../prices/fx";
import { refreshCountry, type CountryRefreshResult } from "./country";
import { dailyQueue, runAction, RUN_LEASE_MS, type RunState } from "./queue";
import { storeRates } from "./store";

/**
 * One step of the daily refresh: take the run's lease, refresh countries from its queue until
 * the time budget is used, save progress after every country, release the lease.
 * The caller starts the next step while `remaining > 0`.
 */

/** A country takes about 2 minutes (esimdata needs ~54 requests at one per 2 s). */
export const COUNTRY_ESTIMATE_MS = 150_000;
/** Vercel Hobby allows 300 s per function; leave room for the last country to finish. */
export const STEP_BUDGET_MS = 290_000;

export type StepResult =
  | { status: "busy" }
  | { status: "stepped"; runId: number; processed: string[]; remaining: number; finished: boolean };

type RunRow = {
  id: number;
  status: RunState["status"];
  started_at: Date;
  lease_until: Date | null;
  queue: string[];
  in_progress: RunState["inProgress"];
};

function toState(r: RunRow): RunState {
  return {
    status: r.status,
    startedAt: new Date(r.started_at).toISOString(),
    leaseUntil: r.lease_until ? new Date(r.lease_until).toISOString() : null,
    queue: r.queue,
    inProgress: r.in_progress,
  };
}

/** Fetch today's ECB rates when the stored ones are older than today. Failure is logged, not fatal. */
async function ensureRates(sql: postgres.Sql, errors: string[]) {
  try {
    const [r] = await sql`select max(rate_date)::text as d from exchange_rates`;
    const today = new Date().toISOString().slice(0, 10);
    if (r?.d && r.d >= today) return;
    const table = await fetchEcbRates();
    await storeRates(sql, table);
  } catch (e) {
    errors.push(`exchange rates: ${(e as Error).message}`);
  }
}

/** Take the lease on the current run, or start a new one. Returns null if another step holds it. */
async function acquireRun(sql: postgres.Sql, trigger: "cron" | "manual", now: Date): Promise<RunRow | null> {
  return sql.begin(async (tx) => {
    const t = tx as unknown as postgres.Sql;
    const [latest] = (await t`
      select id, status, started_at, lease_until, queue, in_progress from refresh_runs
       where status = 'running' order by id desc limit 1 for update`) as unknown as RunRow[];
    const action = runAction(latest ? toState(latest) : null, now);
    const leaseUntil = new Date(now.getTime() + RUN_LEASE_MS);

    if (action.action === "busy") return null;
    if (action.action === "resume") {
      const queue = action.requeue ? [action.requeue.code, ...latest.queue] : latest.queue;
      const errors = action.requeue ? [] : latest.in_progress ? [`${latest.in_progress.code}: gave up after ${latest.in_progress.attempts} attempts`] : [];
      const [r] = (await t`
        update refresh_runs set lease_until = ${leaseUntil}, heartbeat_at = now(), queue = ${queue},
               in_progress = ${action.requeue ? t.json({ ...latest.in_progress!, resumed: true }) : null},
               errors = errors || ${t.json(errors)}
         where id = ${latest.id}
        returning id, status, started_at, lease_until, queue, in_progress`) as unknown as RunRow[];
      return r;
    }
    if (action.action === "close_partial") {
      await t`update refresh_runs set status = 'partial', finished_at = now(), lease_until = null where id = ${latest.id}`;
    }
    const countries = await t`select code, popular_rank, last_searched_at from countries`;
    const queue = dailyQueue(
      countries.map((c) => ({
        code: String(c.code).trim(),
        popularRank: c.popular_rank,
        lastSearchedAt: c.last_searched_at ? new Date(c.last_searched_at).toISOString() : null,
      })),
      now,
    );
    const [r] = (await t`
      insert into refresh_runs (trigger, queue, lease_until)
      values (${trigger}, ${queue}, ${leaseUntil})
      returning id, status, started_at, lease_until, queue, in_progress`) as unknown as RunRow[];
    return r;
  });
}

export async function runRefreshStep(
  sql: postgres.Sql,
  opts: { trigger?: "cron" | "manual"; budgetMs?: number; log?: (msg: string) => void } = {},
): Promise<StepResult> {
  const started = Date.now();
  const budget = opts.budgetMs ?? STEP_BUDGET_MS;
  const log = opts.log ?? (() => {});
  const run = await acquireRun(sql, opts.trigger ?? "cron", new Date());
  if (!run) return { status: "busy" };

  const stepErrors: string[] = [];
  await ensureRates(sql, stepErrors);
  let freshness: FreshnessMap = {};
  try {
    freshness = await fetchEsimadviceFreshness();
  } catch (e) {
    stepErrors.push(`eSIMAdvice freshness: ${(e as Error).message}`);
  }

  const processed: string[] = [];
  let queue = run.queue;
  let resumedAttempts = run.in_progress && (run.in_progress as { resumed?: boolean }).resumed ? run.in_progress.attempts : 0;

  while (queue.length && Date.now() - started + COUNTRY_ESTIMATE_MS <= budget) {
    const code = queue[0];
    const attempts = (queue[0] === run.in_progress?.code ? resumedAttempts : 0) + 1;
    resumedAttempts = 0;
    queue = queue.slice(1);
    await sql`
      update refresh_runs set queue = ${queue}, heartbeat_at = now(),
             in_progress = ${sql.json({ code, startedAt: new Date().toISOString(), attempts })},
             lease_until = greatest(lease_until, now() + ${`${RUN_LEASE_MS / 1000} seconds`}::interval)
       where id = ${run.id}`;
    log(`refreshing ${code}`);
    let result: CountryRefreshResult;
    try {
      result = await refreshCountry(sql, code, { runId: run.id, freshness });
    } catch (e) {
      const now = new Date().toISOString();
      result = { code, startedAt: now, finishedAt: now, batches: [], sourcesOk: 0, sourcesFailed: 0, disagreements: 0, error: (e as Error).message };
    }
    log(`${code}: ${result.sourcesOk} sources ok, ${result.sourcesFailed} failed${result.error ? `, error ${result.error}` : ""}`);
    await sql`
      update refresh_runs set done = array_append(done, ${code}), in_progress = null, heartbeat_at = now(),
             results = results || ${sql.json({ [code]: result } as unknown as postgres.JSONValue)},
             errors = errors || ${sql.json(result.error ? [`${code}: ${result.error}`] : [])}
       where id = ${run.id}`;
    processed.push(code);
  }

  const finished = queue.length === 0;
  await sql`
    update refresh_runs set lease_until = null, heartbeat_at = now(),
           errors = errors || ${sql.json(stepErrors)},
           status = ${finished ? "done" : "running"},
           finished_at = ${finished ? sql`now()` : null}
     where id = ${run.id}`;
  return { status: "stepped", runId: run.id, processed, remaining: queue.length, finished };
}
