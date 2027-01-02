"use server";

import { refresh } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { configuredAdminEmail, isAllowedAdmin } from "@/lib/admin/allow";
import { adminSetupProblem, requireAdmin, supabaseForRequest } from "@/lib/admin/auth";
import { csvObjects } from "@/lib/admin/csv";
import {
  parseManualPrice, parseManualPriceRows, parsePageConfig, parseSite, parseSiteRows, parseSource, type RowResult,
} from "@/lib/admin/forms";
import { runPreview, type PreviewOutcome } from "@/lib/admin/preview";
import { minorToDecimal } from "@/lib/admin/labels";
import {
  addSource, approvePreview, countryCodes, createSite, decideReview, getSite, importSites, manualPrice, removeSource,
  saveManualPrices, setSiteStatus, setSourceEnabled, setTemplateVerified, siteSlugs, updatePageConfig, updateSite,
  type ActionResult,
} from "@/lib/admin/store";

/**
 * Every action checks the owner on the server first (requireAdmin), whatever the page showed.
 * Next.js also refuses Server Action posts from another origin.
 */

const str = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" ? v : "";
};
const fields = (fd: FormData) => Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === "string")) as Record<string, string>;
const int = (fd: FormData, k: string) => {
  const n = Number(str(fd, k));
  return Number.isSafeInteger(n) && n > 0 ? n : null;
};
const fail = (message: string, details?: string[]): ActionResult => ({ ok: false, message, details });
const SAFE_ERROR = "Something went wrong saving that. Nothing was changed.";

async function guarded(fn: () => Promise<ActionResult>): Promise<ActionResult> {
  try {
    const r = await fn();
    if (r.ok) refresh();
    return r;
  } catch (e) {
    // Let redirects through; hide database details from the page.
    if ((e as { digest?: string })?.digest?.startsWith("NEXT_REDIRECT")) throw e;
    console.error("admin action failed:", (e as Error).message);
    return fail(SAFE_ERROR);
  }
}

// ---------------------------------------------------------------------------
// Sign in / out
// ---------------------------------------------------------------------------

/** Supabase's reason for a failed sign-in, for the server log only (never shown, never the token). */
function logAuthFailure(where: string, error: { message?: string; code?: string; status?: number } | null) {
  console.error(`admin sign-in failed (${where}):`, error?.code ?? "", error?.status ?? "", error?.message ?? "no user");
}

/** After a code or link is accepted: keep the session only for the owner. */
async function finishSignIn(supabase: Awaited<ReturnType<typeof supabaseForRequest>>, email: string | undefined | null): Promise<ActionResult> {
  if (!isAllowedAdmin(email)) {
    await supabase.auth.signOut();
    return fail("That account can't use admin.");
  }
  redirect("/admin");
}

/** The 6-digit code from the sign-in email. Works in any browser, and mail scanners can't use it up. */
export async function verifyEmailCode(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const problem = adminSetupProblem();
  if (problem) return fail(`Sign-in isn't set up: ${problem}`);
  const email = str(fd, "email").trim().toLowerCase();
  const token = str(fd, "code").replace(/\s+/g, "");
  if (!/^\d{6,10}$/.test(token)) return fail("Enter the code from the email (numbers only).");
  // Only the owner's address is ever sent a code, so don't even ask Supabase for anyone else.
  if (!isAllowedAdmin(email)) return fail("That code didn't work. Ask for a new email and use the newest code.");
  const supabase = await supabaseForRequest();
  const { data, error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error || !data.user) {
    logAuthFailure("code", error);
    return fail("That code didn't work. Ask for a new email and use the newest code.");
  }
  return finishSignIn(supabase, data.user.email);
}

/** The emailed link opens a page with a button; only pressing it signs in (link scanners only open pages). */
export async function confirmEmailLink(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const problem = adminSetupProblem();
  if (problem) return fail(`Sign-in isn't set up: ${problem}`);
  const tokenHash = str(fd, "token_hash");
  const type = str(fd, "type");
  if (!tokenHash || !["email", "magiclink"].includes(type)) return fail("That link is incomplete. Ask for a new email.");
  const supabase = await supabaseForRequest();
  const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: type as "email" | "magiclink" });
  if (error || !data.user) {
    logAuthFailure("link", error);
    return fail("That link has expired or was already used. Ask for a new email, or type the code from it.");
  }
  return finishSignIn(supabase, data.user.email);
}

export async function sendMagicLink(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const problem = adminSetupProblem();
  if (problem) return fail(`Sign-in isn't set up: ${problem}`);
  const email = str(fd, "email").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("Enter an email address.");
  const sent: ActionResult = { ok: true, message: "If that address may sign in, an email is on its way. Type the code from it below, or open its link." };
  // Same answer either way, so the page doesn't reveal which address is the owner's.
  if (!isAllowedAdmin(email, configuredAdminEmail())) return sent;
  const h = await headers();
  const origin = h.get("origin") ?? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const supabase = await supabaseForRequest();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origin}/admin/auth/callback`, shouldCreateUser: true },
  });
  if (error) {
    console.error("magic link failed:", error.message);
    return fail(/rate|too many|seconds/i.test(error.message) ? "Too many sign-in emails. Wait a minute and try again." : "The sign-in email could not be sent. Try again shortly.");
  }
  return sent;
}

export async function signOut() {
  const supabase = await supabaseForRequest();
  await supabase.auth.signOut();
  redirect("/admin/login");
}

// ---------------------------------------------------------------------------
// Sites and sources
// ---------------------------------------------------------------------------

export async function createSiteAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireAdmin();
  const input = fields(fd);
  const site = parseSite(input, await countryCodes());
  const source = parseSource(input);
  const errors = [...(site.ok ? [] : site.errors), ...(source.ok ? [] : source.errors)];
  if (!site.ok || !source.ok) return fail("Please fix these and save again.", errors);
  const r = await guarded(() => createSite(site.value, source.value));
  if (r.ok) redirect(`/admin/sites/${site.value.slug}?saved=1`);
  return r;
}

export async function updateSiteAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireAdmin();
  const slug = str(fd, "slug");
  const site = parseSite(fields(fd), await countryCodes());
  if (!site.ok) return fail("Please fix these and save again.", site.errors);
  return guarded(() => updateSite(slug, site.value));
}

export async function siteStatusAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireAdmin();
  const status = str(fd, "status");
  if (status !== "active" && status !== "paused" && status !== "removed") return fail("Unknown status.");
  return guarded(() => setSiteStatus(str(fd, "slug"), status));
}

export async function templateVerifiedAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireAdmin();
  return guarded(() => setTemplateVerified(str(fd, "slug"), str(fd, "verified") === "yes"));
}

export async function addSourceAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireAdmin();
  const source = parseSource(fields(fd));
  if (!source.ok) return fail("Please fix these.", source.errors);
  if (source.value.kind === "none") return fail("Choose a price source to add.");
  const value = source.value;
  return guarded(() => addSource(str(fd, "slug"), value));
}

export async function sourceEnabledAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireAdmin();
  const id = int(fd, "source_id");
  if (!id) return fail("Unknown source.");
  return guarded(() => setSourceEnabled(id, str(fd, "enabled") === "yes"));
}

export async function removeSourceAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireAdmin();
  const id = int(fd, "source_id");
  if (!id) return fail("Unknown source.");
  return guarded(() => removeSource(id));
}

export async function pageConfigAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireAdmin();
  const id = int(fd, "source_id");
  if (!id) return fail("Unknown source.");
  const cfg = parsePageConfig(fields(fd));
  if (!cfg.ok) return fail("Please fix these.", cfg.errors);
  if (cfg.value.kind !== "page") return fail("Not a page source.");
  const config = cfg.value.config;
  return guarded(() => updatePageConfig(id, config));
}

export type TestResult = ActionResult & { preview?: PreviewOutcome };

/** Run a source for one country and record the preview. Can take a minute (esimdata is read in slices). */
export async function testSourceAction(_prev: TestResult | null, fd: FormData): Promise<TestResult> {
  const admin = await requireAdmin();
  const site = await getSite(str(fd, "slug"));
  const id = int(fd, "source_id");
  const source = site?.sources.find((s) => s.id === id);
  if (!site || !source) return fail("That source no longer exists.");
  if (source.kind !== "esimdata" && source.kind !== "esimadvice" && source.kind !== "page") return fail("Only API and page sources can be tested.");
  const country = str(fd, "country").toUpperCase();
  if (!(await countryCodes()).has(country)) return fail("Choose a country.");
  try {
    const preview = await runPreview(
      { providerSlug: site.slug, siteUrl: site.siteUrl, urlTemplate: site.countryUrlTemplate, kind: source.kind, ref: source.sourceRef, config: source.config },
      country,
      admin.email,
    );
    return {
      ok: preview.planCount > 0,
      message: preview.planCount > 0 ? `Found ${preview.planCount} plan${preview.planCount === 1 ? "" : "s"}. Compare them with the live page before approving.` : "No plans found.",
      preview,
    };
  } catch (e) {
    console.error("preview failed:", (e as Error).message);
    return fail("The test could not run. Try again or pick another country.");
  }
}

export async function approvePreviewAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  const id = int(fd, "preview_id");
  if (!id) return fail("Unknown preview.");
  if (str(fd, "compared") !== "yes") return fail("Tick the box to confirm you compared the prices with the live page.");
  return guarded(() => approvePreview(id, { admin: admin.email, templateOk: str(fd, "template_ok") === "yes" }));
}

// ---------------------------------------------------------------------------
// Manual prices
// ---------------------------------------------------------------------------

function summarize(s: Awaited<ReturnType<typeof saveManualPrices>>): ActionResult {
  if (s.olderThanStored && !s.saved) return fail("Not saved: a newer check is already stored for that plan. Use a later check time.");
  const parts = [`${s.saved} price${s.saved === 1 ? "" : "s"} saved`];
  if (s.unchanged) parts.push(`${s.unchanged} already stored with the same time`);
  if (s.olderThanStored) parts.push(`${s.olderThanStored} skipped: a newer check is already stored`);
  return { ok: true, message: `${parts.join(", ")}.` };
}

export async function saveManualPriceAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireAdmin();
  const [codes, slugs] = await Promise.all([countryCodes(), siteSlugs()]);
  const r = parseManualPrice(fields(fd), { knownCountries: codes, knownProviders: slugs, now: new Date() });
  if (!r.ok) return fail("Please fix these and save again.", r.errors);
  const plan = r.value;
  return guarded(async () => summarize(await saveManualPrices([plan])));
}

/** "Still correct": the owner looked at the provider's page again now and the price is the same. */
export async function confirmManualPriceAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireAdmin();
  const id = int(fd, "plan_id");
  const row = id ? await manualPrice(id) : null;
  if (!row) return fail("That price no longer exists.");
  const [codes, slugs] = await Promise.all([countryCodes(), siteSlugs()]);
  const input = {
    provider: row.provider, country: row.country, plan_name: row.name, data: row.dataText ?? "", days: String(row.days),
    scope: row.scope, countries_covered: row.countriesCovered ? String(row.countriesCovered) : "", coverage_label: row.coverageLabel ?? "",
    price: minorToDecimal(row.amountMinor, row.currency), currency: row.currency, price_text: row.priceText, source_url: row.sourceUrl,
    checked_at: new Date().toISOString(), five_g: row.fiveG === null ? "" : row.fiveG ? "yes" : "no",
    hotspot: row.hotspot === null ? "" : row.hotspot ? "yes" : "no", buy_url: row.buyUrl ?? "",
    coupon_code: row.coupon?.code ?? "", coupon_text: row.coupon?.text ?? "", intro_offer: row.introOffer ?? "",
  };
  const r = parseManualPrice(input, { knownCountries: codes, knownProviders: slugs, now: new Date() });
  if (!r.ok) return fail("Could not confirm this price.", r.errors);
  const plan = r.value;
  return guarded(async () => summarize(await saveManualPrices([plan])));
}

// ---------------------------------------------------------------------------
// Review list
// ---------------------------------------------------------------------------

export async function reviewAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  const id = int(fd, "review_id");
  const decision = str(fd, "decision");
  if (!id || (decision !== "approve" && decision !== "reject" && decision !== "resolve")) return fail("Unknown decision.");
  const note = str(fd, "note").trim().slice(0, 500) || null;
  return guarded(() => decideReview(id, decision, { admin: admin.email, note }));
}

// ---------------------------------------------------------------------------
// CSV import
// ---------------------------------------------------------------------------

export type ImportResult = ActionResult & {
  step?: "checked" | "imported";
  csv?: string;
  kind?: "prices" | "sites";
  valid?: number;
  rowErrors?: { line: number; errors: string[] }[];
};

const MAX_IMPORT_BYTES = 1024 * 1024;
const MAX_IMPORT_ROWS = 2000;

async function readCsv(fd: FormData): Promise<string | null> {
  const file = fd.get("file");
  if (file && typeof file === "object" && "size" in file && file.size > 0) {
    if (file.size > MAX_IMPORT_BYTES) throw new Error("too-large");
    return await file.text();
  }
  const text = str(fd, "csv");
  if (text.length > MAX_IMPORT_BYTES) throw new Error("too-large");
  return text.trim() ? text : null;
}

/** Two steps: "Check" validates every row and shows problems; "Import" writes only if every row is valid. */
export async function importAction(_prev: ImportResult | null, fd: FormData): Promise<ImportResult> {
  await requireAdmin();
  const kind = str(fd, "kind") === "sites" ? "sites" : "prices";
  let text: string | null;
  try {
    text = await readCsv(fd);
  } catch {
    return { ...fail("The file is over 1 MB. Split it and import the parts."), kind };
  }
  if (!text) return { ...fail("Choose a CSV file or paste the rows."), kind };
  let parsed: ReturnType<typeof csvObjects>;
  try {
    parsed = csvObjects(text);
  } catch (e) {
    return { ...fail(`Can't read the CSV: ${(e as Error).message}.`), kind };
  }
  if (parsed.rows.length > MAX_IMPORT_ROWS) return { ...fail(`Too many rows (${parsed.rows.length}); import at most ${MAX_IMPORT_ROWS} at a time.`), kind };
  if (!parsed.rows.length) return { ...fail("No rows under the header line."), kind };

  const codes = await countryCodes();
  const check =
    kind === "prices"
      ? parseManualPriceRows(parsed.rows, parsed.header, { knownCountries: codes, knownProviders: await siteSlugs(), now: new Date() })
      : parseSiteRows(parsed.rows, parsed.header, codes);
  if (check.missing.length) return { ...fail(`The header line is missing: ${check.missing.join(", ")}.`), kind };
  const results = check.results as RowResult<unknown>[];
  const rowErrors = results.filter((r): r is { line: number; ok: false; errors: string[] } => !r.ok).map((r) => ({ line: r.line, errors: r.errors }));
  const valid = results.length - rowErrors.length;
  if (rowErrors.length) {
    return { ok: false, step: "checked", kind, valid, rowErrors: rowErrors.slice(0, 100), csv: text, message: `${rowErrors.length} row${rowErrors.length === 1 ? " has" : "s have"} problems. Fix them and check again; nothing was imported.` };
  }
  if (str(fd, "step") !== "import") {
    return { ok: true, step: "checked", kind, valid, csv: text, message: `All ${valid} rows look right. Import them?` };
  }
  const values = results.map((r) => (r as { value: unknown }).value);
  const r = await guarded(async () => {
    if (kind === "prices") return summarize(await saveManualPrices(values as Parameters<typeof saveManualPrices>[0]));
    return importSites(values as Parameters<typeof importSites>[0]);
  });
  return { ...r, step: "imported", kind };
}
