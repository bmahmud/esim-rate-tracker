import type { Metadata } from "next";
import { Suspense } from "react";
import { ActionForm } from "@/components/admin/action-form";
import { SourceFields } from "@/components/admin/source-fields";
import { requireAdmin } from "@/lib/admin/auth";
import { createSiteAction } from "../../actions";
import { SiteFields } from "../site-fields";

export const metadata: Metadata = { title: "Add a site" };

export default function NewSitePage() {
  return (
    <section>
      <h1 className="admin-h1">Add a site</h1>
      <p className="admin-lede">
        The site is saved hidden. Then test its price source with a country and approve what it finds: that turns it on. No code or redeploy is needed.
      </p>
      <Suspense fallback={<p className="muted">Loading…</p>}>
        <Form />
      </Suspense>
    </section>
  );
}

async function Form() {
  await requireAdmin();
  return (
    <ActionForm action={createSiteAction} submit="Save site" buttonClass="btn btn-primary">
      <SiteFields />
      <SourceFields />
    </ActionForm>
  );
}
