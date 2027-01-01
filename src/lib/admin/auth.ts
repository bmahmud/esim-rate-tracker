import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { configuredAdminEmail, isAllowedAdmin } from "./allow";

/**
 * /admin sign-in: Supabase magic link for one owner (ADMIN_EMAIL). Every admin page, action and
 * export calls requireAdmin(), which asks Supabase Auth who the cookie belongs to (getUser checks
 * the token with the Auth server, not just its signature) and compares the email on the server.
 */

export type Admin = { email: string };

/**
 * Server-side Supabase settings. SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY (read at run time) win
 * over the NEXT_PUBLIC_ ones, which are fixed at build time; the admin e2e test uses this.
 */
export function supabaseAuthConfig(): { url: string; key: string } | null {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  return url && key ? { url, key } : null;
}

/** Why sign-in can't work yet (shown on the login page), or null when configured. */
export function adminSetupProblem(): string | null {
  if (!configuredAdminEmail()) return "ADMIN_EMAIL is not set on the server.";
  if (!supabaseAuthConfig()) return "NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is not set.";
  return null;
}

export async function supabaseForRequest() {
  const cfg = supabaseAuthConfig();
  if (!cfg) throw new Error("Supabase is not configured");
  const store = await cookies();
  return createServerClient(cfg.url, cfg.key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Server Components can't set cookies; the proxy refreshes the session instead.
        }
      },
    },
  });
}

export async function currentAdmin(): Promise<Admin | null> {
  // Always decide at request time: never let a build-time answer ("not configured") be prerendered.
  await connection();
  if (adminSetupProblem()) return null;
  const supabase = await supabaseForRequest();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user?.email) return null;
  if (!isAllowedAdmin(data.user.email)) return null;
  return { email: data.user.email.toLowerCase() };
}

/** For pages and server actions: the admin, or a redirect to the sign-in page. */
export async function requireAdmin(): Promise<Admin> {
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}
