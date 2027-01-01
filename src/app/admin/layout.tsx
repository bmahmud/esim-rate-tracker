import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { currentAdmin } from "@/lib/admin/auth";
import { signOut } from "./actions";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Admin · eSIM Rate Tracker" },
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="admin">
      <nav className="admin-nav" aria-label="Admin">
        <Link href="/admin">Sites</Link>
        <Link href="/admin/sites/new">Add a site</Link>
        <Link href="/admin/prices">Prices</Link>
        <Link href="/admin/review">Review</Link>
        <Link href="/admin/log">Refresh log</Link>
        <Link href="/admin/data">Import / export</Link>
        <Suspense fallback={null}>
          <Who />
        </Suspense>
      </nav>
      {children}
    </div>
  );
}

async function Who() {
  const admin = await currentAdmin();
  if (!admin) return null;
  return (
    <form action={signOut} className="admin-who">
      <span className="muted small">{admin.email}</span>
      <button type="submit" className="linkish">
        Sign out
      </button>
    </form>
  );
}
