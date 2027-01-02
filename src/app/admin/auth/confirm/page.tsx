import type { Metadata } from "next";
import { Suspense } from "react";
import { ConfirmForm } from "./confirm-form";

export const metadata: Metadata = { title: "Sign in" };

/**
 * The sign-in email links here (see the Magic Link template in Supabase). Opening the page signs
 * nobody in: mail scanners that open links can't use the link up. Pressing the button does.
 */
export default function ConfirmPage({ searchParams }: PageProps<"/admin/auth/confirm">) {
  return (
    <section className="admin-login">
      <h1>Sign in to admin</h1>
      <Suspense fallback={null}>
        <Confirm searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

async function Confirm({ searchParams }: { searchParams: PageProps<"/admin/auth/confirm">["searchParams"] }) {
  const q = await searchParams;
  const tokenHash = typeof q.token_hash === "string" ? q.token_hash : "";
  const type = typeof q.type === "string" ? q.type : "email";
  if (!tokenHash) {
    return (
      <p className="notice notice-fail" role="alert">
        <strong>This link is incomplete.</strong> <a href="/admin/login">Ask for a new email.</a>
      </p>
    );
  }
  return <ConfirmForm tokenHash={tokenHash} type={type} />;
}
