import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

const ERRORS: Record<string, string> = {
  link: "That sign-in link didn't work. It may have expired, been used already, or been opened in another browser. Ask for a new email and type its code instead.",
  "not-allowed": "That account can't use admin.",
};

export default function LoginPage({ searchParams }: PageProps<"/admin/login">) {
  return (
    <section className="admin-login">
      <h1>Sign in to admin</h1>
      <p className="muted">We email a one-time code and sign-in link. Only the owner&apos;s address can sign in.</p>
      <Suspense fallback={null}>
        <LinkError searchParams={searchParams} />
      </Suspense>
      <LoginForm />
    </section>
  );
}

async function LinkError({ searchParams }: { searchParams: PageProps<"/admin/login">["searchParams"] }) {
  const { error } = await searchParams;
  const message = typeof error === "string" ? ERRORS[error] : undefined;
  if (!message) return null;
  return (
    <p className="notice notice-fail" role="alert">
      <strong>{message}</strong>
    </p>
  );
}
