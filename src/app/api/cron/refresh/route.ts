import { timingSafeEqual } from "node:crypto";
import { after } from "next/server";
import { db } from "@/lib/db";
import { runRefreshStep } from "@/lib/refresh/run";

/**
 * Daily refresh, called by Vercel Cron (GET with "Authorization: Bearer $CRON_SECRET").
 * Each call does one step (about two countries) after replying, then calls this route again
 * while countries remain. Progress is saved per country, so a lost step is resumed by the next call.
 */

export const maxDuration = 300;

function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

export async function GET(req: Request) {
  if (!process.env.CRON_SECRET) return new Response("CRON_SECRET is not set", { status: 500 });
  if (!authorized(req)) return new Response("Unauthorized", { status: 401 });

  const nextUrl = new URL(req.url);
  after(async () => {
    const result = await runRefreshStep(db(), { trigger: "cron", log: (m) => console.log(`[refresh] ${m}`) });
    console.log(`[refresh] step: ${JSON.stringify(result)}`);
    if (result.status === "stepped" && result.remaining > 0) {
      // Start the next step. It replies at once and does its work in its own after().
      const res = await fetch(nextUrl, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` }, cache: "no-store" });
      console.log(`[refresh] next step requested: HTTP ${res.status}`);
    }
  });

  return Response.json({ accepted: true }, { status: 202 });
}
