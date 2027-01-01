"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

type Props = {
  code: string;
  countryName: string;
  lastRefreshedAt: string | null;
  lastAttemptAt: string | null;
  /** No data, or last refresh over 24 h old: start a background refresh on load. */
  auto: boolean;
};

type State =
  | { s: "idle" }
  | { s: "starting" }
  | { s: "refreshing"; since: string }
  | { s: "done" }
  | { s: "limited"; nextAt: string | null }
  | { s: "failed" };

const POLL_MS = 8000;
const GIVE_UP_MS = 6 * 60 * 1000;
const RECENT_ATTEMPT_MS = 5 * 60 * 1000;

const clock = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

/**
 * "Check prices again": refreshes this country from the price sources (at most once per country
 * per hour), keeps the stored prices on screen meanwhile, and reloads them when done.
 */
export function RefreshControl({ code, countryName, lastRefreshedAt, auto }: Props) {
  const router = useRouter();
  const [state, setState] = useState<State>({ s: "idle" });
  const startedAuto = useRef(false);
  const timer = useRef<number | undefined>(undefined);

  const poll = useCallback(
    (since: string) => {
      setState({ s: "refreshing", since });
      const began = Date.now();
      const tick = async () => {
        try {
          const r = await fetch(`/api/refresh/${code}`, { cache: "no-store" });
          const j = (await r.json()) as { lastRefreshedAt: string | null };
          if (j.lastRefreshedAt && Date.parse(j.lastRefreshedAt) >= Date.parse(since)) {
            setState({ s: "done" });
            router.refresh();
            return;
          }
        } catch {
          /* network blip: try again */
        }
        if (Date.now() - began > GIVE_UP_MS) setState({ s: "failed" });
        else timer.current = window.setTimeout(tick, POLL_MS);
      };
      timer.current = window.setTimeout(tick, POLL_MS);
    },
    [code, router],
  );
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const start = useCallback(
    async (quiet: boolean) => {
      if (!quiet) setState({ s: "starting" });
      try {
        const r = await fetch(`/api/refresh/${code}`, { method: "POST" });
        const j = (await r.json()) as { lastAttemptAt: string | null; lastRefreshedAt: string | null; nextAllowedAt?: string | null };
        if (r.status === 202 && j.lastAttemptAt) return poll(j.lastAttemptAt);
        if (r.status === 429) {
          // Someone started one a moment ago and it hasn't finished: follow it.
          const attempt = j.lastAttemptAt ? Date.parse(j.lastAttemptAt) : 0;
          const done = j.lastRefreshedAt ? Date.parse(j.lastRefreshedAt) : 0;
          if (attempt > done && Date.now() - attempt < RECENT_ATTEMPT_MS) return poll(j.lastAttemptAt!);
          setState(quiet ? { s: "idle" } : { s: "limited", nextAt: j.nextAllowedAt ?? null });
          return;
        }
        setState(quiet ? { s: "idle" } : { s: "failed" });
      } catch {
        setState(quiet ? { s: "idle" } : { s: "failed" });
      }
    },
    [code, poll],
  );

  useEffect(() => {
    if (auto && !startedAuto.current) {
      startedAuto.current = true;
      void start(true);
    }
  }, [auto, start]);

  const busy = state.s === "starting" || state.s === "refreshing";
  const hasData = lastRefreshedAt !== null;

  let note: React.ReactNode = null;
  if (state.s === "refreshing") note = hasData ? "Checking prices again. This takes about two minutes; the prices below stay usable." : `Checking prices for ${countryName}. This takes about two minutes.`;
  else if (state.s === "done") note = "Updated just now.";
  else if (state.s === "limited") note = state.nextAt ? `Prices here were checked in the last hour. You can check again after ${clock(state.nextAt)}.` : "Prices here were checked in the last hour.";
  else if (state.s === "failed") note = "We couldn't finish checking just now. The prices below keep their real check times.";

  return (
    <div className="refresh-row">
      <button type="button" className="btn" onClick={() => start(false)} disabled={busy} aria-describedby={`refresh-note-${code}`}>
        {busy ? "Checking…" : "Check prices again"}
      </button>
      <p id={`refresh-note-${code}`} className="refresh-note" role="status" aria-live="polite">
        {note}
      </p>
    </div>
  );
}
