/**
 * Seed providers, their price sources (with the Phase 1 live-check results) and countries.
 * No prices: prices only ever come from a refresh.
 *
 *   npm run db:seed              # insert missing rows, leave existing rows alone
 *   npm run db:seed -- --update  # also overwrite seed-managed fields on existing rows
 */
import { loadEnvConfig } from "@next/env";
import type postgres from "postgres";
import { closeDb, db } from "../src/lib/db";
import { countrySeeds } from "../src/lib/prices/countries.seed";
import { PROVIDERS } from "../src/lib/prices/providers.seed";
import { linkOnlyNote, PHASE1_CHECKED_AT, sourceSeeds } from "../src/lib/prices/sources.seed";

async function main() {
  loadEnvConfig(process.cwd());
  const update = process.argv.includes("--update");
  const sql = db();

  await sql.begin(async (tx) => {
    const t = tx as unknown as postgres.Sql;

    const providers = PROVIDERS.map((p) => ({
      slug: p.slug,
      name: p.name,
      site_url: p.site,
      country_url_template: p.countryUrlTemplate,
      template_verified: p.templateVerified,
      countries_served: p.countriesServed ?? null,
      is_comparison_site: p.isComparisonSite ?? false,
      link_only_note: linkOnlyNote(p),
    }));
    const pr = await t`
      insert into providers (slug, name, site_url, country_url_template, template_verified, countries_served, is_comparison_site, link_only_note)
      select x.slug, x.name, x.site_url, x.country_url_template, x.template_verified, x.countries_served, x.is_comparison_site, x.link_only_note
        from jsonb_to_recordset(${t.json(providers)}) as x(slug text, name text, site_url text, country_url_template text,
             template_verified boolean, countries_served text[], is_comparison_site boolean, link_only_note text)
      on conflict (slug) do ${update
        ? t`update set name = excluded.name, site_url = excluded.site_url, country_url_template = excluded.country_url_template,
               template_verified = excluded.template_verified, countries_served = excluded.countries_served,
               is_comparison_site = excluded.is_comparison_site, link_only_note = excluded.link_only_note`
        : t`nothing`}
      returning slug`;
    console.log(`providers: ${pr.length} ${update ? "inserted or updated" : "inserted"} (of ${providers.length})`);

    const sources = sourceSeeds().map((s) => ({
      provider_slug: s.providerSlug,
      kind: s.kind,
      role: s.role,
      source_ref: s.sourceRef,
      live_check: s.liveCheck,
      live_checked_at: s.liveCheck === "not_checked" ? null : PHASE1_CHECKED_AT,
      live_check_note: s.liveCheckNote || null,
      published: s.published,
      publish_exception: s.publishException,
    }));
    const sr = await t`
      insert into provider_sources (provider_slug, kind, role, source_ref, live_check, live_checked_at, live_check_note, published, publish_exception)
      select x.provider_slug, x.kind, x.role, x.source_ref, x.live_check, x.live_checked_at, x.live_check_note, x.published, x.publish_exception
        from jsonb_to_recordset(${t.json(sources)}) as x(provider_slug text, kind text, role text, source_ref text, live_check text,
             live_checked_at timestamptz, live_check_note text, published boolean, publish_exception jsonb)
      on conflict (provider_slug, kind, source_ref) do ${update
        ? t`update set role = excluded.role, live_check = excluded.live_check, live_checked_at = excluded.live_checked_at,
               live_check_note = excluded.live_check_note, published = excluded.published, publish_exception = excluded.publish_exception`
        : t`nothing`}
      returning id`;
    console.log(`price sources: ${sr.length} ${update ? "inserted or updated" : "inserted"} (of ${sources.length}); published: ${sources.filter((s) => s.published).length}`);

    const countries = countrySeeds().map((c) => ({
      code: c.code, name: c.name, slug: c.slug, aliases: c.aliases, esimadvice_slug: c.esimadviceSlug,
      source_slugs: c.sourceSlugs, popular_rank: c.popularRank,
    }));
    if (update) await t`update countries set popular_rank = null`;
    const cr = await t`
      insert into countries (code, name, slug, aliases, esimadvice_slug, source_slugs, popular_rank)
      select x.code, x.name, x.slug, x.aliases, x.esimadvice_slug, x.source_slugs, x.popular_rank
        from jsonb_to_recordset(${t.json(countries)}) as x(code text, name text, slug text, aliases text[],
             esimadvice_slug text, source_slugs jsonb, popular_rank int)
      on conflict (code) do ${update
        ? t`update set name = excluded.name, slug = excluded.slug, aliases = excluded.aliases,
               esimadvice_slug = excluded.esimadvice_slug, source_slugs = excluded.source_slugs, popular_rank = excluded.popular_rank`
        : t`nothing`}
      returning code`;
    console.log(`countries: ${cr.length} ${update ? "inserted or updated" : "inserted"} (of ${countries.length}); popular: ${countries.filter((c) => c.popular_rank).length}`);
  });
}

main()
  .catch((e) => {
    console.error(`seed failed: ${(e as Error).message}`);
    process.exitCode = 1;
  })
  .finally(closeDb);
