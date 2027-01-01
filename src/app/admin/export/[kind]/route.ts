import { currentAdmin } from "@/lib/admin/auth";
import { pricesCsv, sitesCsv } from "@/lib/admin/export";
import { listPrices, listSites } from "@/lib/admin/store";

/**
 * CSV downloads for the owner. `prices` = manual prices (re-importable), `all-prices` = every
 * current price with its source (for audits; stays with the owner, never committed or published).
 */
export async function GET(_req: Request, ctx: RouteContext<"/admin/export/[kind]">) {
  const admin = await currentAdmin();
  if (!admin) return new Response("Sign in first.", { status: 401, headers: { "Cache-Control": "no-store" } });
  const { kind } = await ctx.params;
  const day = new Date().toISOString().slice(0, 10);
  let body: string;
  if (kind === "sites") body = sitesCsv(await listSites());
  else if (kind === "prices") body = pricesCsv(await listPrices({ manualOnly: true }), { audit: false });
  else if (kind === "all-prices") body = pricesCsv(await listPrices({ manualOnly: false }), { audit: true });
  else return new Response("Not found", { status: 404 });
  return new Response("\uFEFF" + body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="esim-rate-tracker-${kind}-${day}.csv"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
