-- Admin (Phase 5): source previews the owner approves before a site is enabled.
-- Server-only: no public grants or policies.

begin;

-- One row per "Test" run in /admin: what was fetched with which settings, for which country.
-- A source can be enabled only with an approved preview whose settings match the saved ones.
create table source_previews (
  id             bigint generated always as identity primary key,
  provider_slug  text not null,   -- may not exist yet (previewed before the site is saved)
  kind           text not null check (kind in ('esimdata', 'esimadvice', 'page')),
  source_ref     text not null,
  config         jsonb not null default '{}'::jsonb,
  -- The country URL template the preview used (page sources read prices from it)
  url_template   text,
  country_code   char(2) not null references countries (code) on delete cascade,
  live_url       text,            -- the provider's page the owner compared against
  plan_count     int not null default 0,
  problems       jsonb not null default '[]'::jsonb,
  sample         jsonb not null default '[]'::jsonb,  -- up to 50 plans as shown to the owner
  created_at     timestamptz not null default now(),
  created_by     text not null,
  approved_at    timestamptz,
  approved_by    text
);
create index source_previews_provider_idx on source_previews (provider_slug, created_at desc);

alter table provider_sources
  add column approved_preview_id bigint references source_previews (id) on delete set null;

alter table source_previews enable row level security;
revoke all on source_previews from anon, authenticated;

commit;
