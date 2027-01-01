import type { AdminSite } from "@/lib/admin/store";
import { TEMPLATE_KEYS } from "@/lib/admin/forms";

/** The site's details. Field names match parseSite. */
export function SiteFields({ site }: { site?: AdminSite }) {
  return (
    <div className="agrid">
      <label className="afield">
        <span>Name</span>
        <input name="name" required maxLength={80} defaultValue={site?.name} />
      </label>
      <label className="afield">
        <span>Short name (used in links; can&apos;t change later)</span>
        {site ? (
          <>
            <input value={site.slug} readOnly aria-readonly="true" />
            <input type="hidden" name="slug" value={site.slug} />
          </>
        ) : (
          <input name="slug" required pattern="[a-z0-9][a-z0-9\-]{0,39}" maxLength={40} placeholder="e.g. holafly" autoCapitalize="none" spellCheck={false} />
        )}
      </label>
      <label className="afield">
        <span>Site URL</span>
        <input name="site_url" type="url" required defaultValue={site?.siteUrl} placeholder="https://www.example.com/" />
      </label>
      <label className="afield">
        <span>Logo URL (optional)</span>
        <input name="logo_url" type="url" defaultValue={site?.logoUrl ?? ""} />
      </label>
      <label className="afield span2">
        <span>
          Country URL template (optional). Placeholders: {TEMPLATE_KEYS.map((k) => `{${k}}`).join(", ")}
        </span>
        <input name="country_url_template" defaultValue={site?.countryUrlTemplate ?? ""} placeholder="https://www.example.com/esim/{slug}" spellCheck={false} />
      </label>
      <label className="afield">
        <span>Only sells in (country codes, optional)</span>
        <input name="countries_served" defaultValue={site?.countriesServed?.join(" ") ?? ""} placeholder="e.g. AE (blank = everywhere it has plans)" />
      </label>
      <label className="afield">
        <span>Note when there&apos;s no price (optional)</span>
        <input name="link_only_note" maxLength={300} defaultValue={site?.linkOnlyNote ?? ""} />
      </label>
      <label className="check span2">
        <input type="checkbox" name="is_comparison_site" value="yes" defaultChecked={site?.isComparisonSite} />
        This is a comparison site, not a seller
      </label>
    </div>
  );
}
