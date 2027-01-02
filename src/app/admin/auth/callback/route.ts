import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { isAllowedAdmin } from "@/lib/admin/allow";
import { adminSetupProblem, supabaseForRequest } from "@/lib/admin/auth";

/**
 * The magic link lands here. PKCE links carry ?code= (the verifier cookie was set when the link
 * was requested, so it must be opened in the same browser); template links may carry
 * ?token_hash=&type=. Anyone but the owner is signed straight out again.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const to = (path: string) => NextResponse.redirect(new URL(path, url.origin));
  if (adminSetupProblem()) return to("/admin/login");

  const supabase = await supabaseForRequest();
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;

  const { data, error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : tokenHash && type
      ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
      : { data: { user: null }, error: new Error("missing code") };

  if (error || !data.user) {
    // Supabase may also send its own reason back (e.g. error_code=otp_expired when a mail scanner used the link first).
    console.error(
      "admin sign-in failed (callback):",
      url.searchParams.get("error_code") ?? "", (error as { code?: string } | null)?.code ?? "", error?.message ?? "no user",
    );
    return to("/admin/login?error=link");
  }
  if (!isAllowedAdmin(data.user.email)) {
    await supabase.auth.signOut();
    return to("/admin/login?error=not-allowed");
  }
  return to("/admin");
}
