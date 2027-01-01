-- eSIM price tracker: initial schema.
-- Money is integer minor units + ISO 4217 currency. No floats.
-- Row Level Security is on for every table. The public (anon/authenticated) can read
-- published data only. All writes happen on the server with the service connection.

begin;

-- ---------------------------------------------------------------------------
-- Providers and how each one is priced
-- ---------------------------------------------------------------------------
create table providers (
  slug                  text primary key check (slug ~ '^[a-z0-9][a-z0-9-]*$'),
  name                  text not null,
  site_url              text not null check (site_url ~ '^https?://'),
  logo_url              text check (logo_url ~ '^https?://'),
  -- {slug}, {longname} or a source-specific placeholder ({esimio}, {breeze}…) from countries.source_slugs
  country_url_template  text,
  template_verified     boolean not null default false,
  -- null = sells everywhere it has plans; otherwise ISO codes (e.g. eSIM Dubai: {AE})
  countries_served      text[],
  is_comparison_site    boolean not null default false,
  status                text not null default 'active' check (status in ('active', 'paused', 'removed')),
  -- Shown when the provider has no tracked price: "Price not tracked. Check on {provider}."
  link_only_note        text,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create table provider_sources (
  id                  bigint generated always as identity primary key,
  provider_slug       text not null references providers (slug) on delete cascade,
  kind                text not null check (kind in ('esimdata', 'esimadvice', 'page', 'manual', 'partner')),
  -- primary: the main price source; backup: fills plans the primary lacks and is used to cross-check
  role                text not null default 'primary' check (role in ('primary', 'backup')),
  -- esimdata / eSIMAdvice slug, or page adapter id
  source_ref          text not null,
  -- page adapters added in admin: selectors etc.
  config              jsonb not null default '{}'::jsonb,
  enabled             boolean not null default true,
  -- Result of the last comparison with the provider's live site
  live_check          text not null default 'not_checked'
                        check (live_check in ('verified', 'mismatch', 'unverified', 'not_checked')),
  live_checked_at     timestamptz,
  live_check_note     text,
  -- Owner approval to show this source's prices publicly. A source is published only when
  -- live_check = 'verified', or with an explicit owner exception (publish_exception).
  published           boolean not null default false,
  publish_exception   jsonb, -- {"decidedOn": "2026-12-31", "reason": "..."}; shown as "not checked on the live site"
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (provider_slug, kind, source_ref),
  check (not published or live_check = 'verified' or publish_exception is not null)
);

-- ---------------------------------------------------------------------------
-- Countries
-- ---------------------------------------------------------------------------
create table countries (
  code                    char(2) primary key check (code ~ '^[A-Z]{2}$'),
  name                    text not null,
  slug                    text not null unique check (slug ~ '^[a-z0-9-]+$'),
  aliases                 text[] not null default '{}',
  esimadvice_slug         text,
  -- Per-site slugs confirmed against the live site: {"esimio": "...", "blueesim": "...", "breeze": "...", "longname": "..."}
  source_slugs            jsonb not null default '{}'::jsonb,
  -- 1 = most popular. Popular countries are refreshed daily.
  popular_rank            int unique check (popular_rank > 0),
  last_searched_at        timestamptz,
  last_refresh_attempt_at timestamptz,
  last_refreshed_at       timestamptz
);

-- ---------------------------------------------------------------------------
-- Plans: one row per plan listing from one source. Prices live in price_checks / current_prices.
-- ---------------------------------------------------------------------------
create table plans (
  id                    bigint generated always as identity primary key,
  provider_slug         text not null references providers (slug) on delete cascade,
  source_id             bigint not null references provider_sources (id) on delete cascade,
  source_plan_id        text not null,
  -- provider|type|data|validity|scope|countries: the same plan seen by two sources shares this key
  shape_key             text not null,
  name                  text not null,
  plan_type             text not null check (plan_type in ('fixed', 'daily', 'unlimited', 'payg')),
  data_mb               int check (data_mb > 0),       -- total MB (fixed) or MB per day (daily)
  data_text             text,
  daily_cap_mb          int check (daily_cap_mb > 0),  -- unlimited: high-speed MB per day, when stated
  throttle_text         text,
  validity_days         int not null check (validity_days > 0),
  scope                 text not null check (scope in ('country', 'regional', 'global')),
  coverage_label        text,
  countries_covered     int check (countries_covered > 0),
  five_g                boolean,   -- null = not stated: show nothing
  hotspot               boolean,
  networks              text[],
  intro_offer           text,      -- trials / new-customer offers: own section, never ranked
  buy_url               text,
  buy_url_via_third_party boolean not null default false,
  first_seen_at         timestamptz not null default now(),
  last_seen_at          timestamptz not null default now(),
  unique (source_id, source_plan_id),
  check (plan_type not in ('fixed', 'daily') or data_mb is not null),
  check (plan_type = 'unlimited' or daily_cap_mb is null)
);
create index plans_search_idx on plans (plan_type, data_mb, validity_days);
create index plans_provider_shape_idx on plans (provider_slug, shape_key);

create table plan_countries (
  plan_id       bigint not null references plans (id) on delete cascade,
  country_code  char(2) not null references countries (code) on delete cascade,
  primary key (country_code, plan_id)
);
create index plan_countries_plan_idx on plan_countries (plan_id);

-- ---------------------------------------------------------------------------
-- Refresh runs (daily cron, manual, on demand)
-- ---------------------------------------------------------------------------
create table refresh_runs (
  id            bigint generated always as identity primary key,
  trigger       text not null check (trigger in ('cron', 'manual', 'on_demand')),
  status        text not null default 'running' check (status in ('running', 'done', 'partial', 'failed')),
  started_at    timestamptz not null default now(),
  heartbeat_at  timestamptz not null default now(),
  -- The invocation working on this run holds a lease; an expired lease means it stopped and the run can resume.
  lease_until   timestamptz,
  finished_at   timestamptz,
  queue         text[] not null default '{}',   -- country codes still to do
  in_progress   jsonb,                           -- {"code": "JP", "startedAt": "...", "attempts": 1}
  done          text[] not null default '{}',
  -- per country: sources tried, plans accepted/held/unchanged, errors
  results       jsonb not null default '{}'::jsonb,
  errors        jsonb not null default '[]'::jsonb
);
create unique index refresh_runs_one_running on refresh_runs ((true)) where status = 'running';

-- ---------------------------------------------------------------------------
-- Price history (append-only: one row per price change, first sighting or hold) and the
-- current accepted price per plan listing
-- ---------------------------------------------------------------------------
create table price_checks (
  id              bigint generated always as identity primary key,
  plan_id         bigint not null references plans (id) on delete cascade,
  amount_minor    bigint not null,
  currency        char(3),        -- null only for held checks with a missing currency
  price_text      text not null,  -- exact text the price came from
  source_url      text not null,
  coupon          jsonb,          -- {"code": "...", "text": "..."}: shown separately, never ranked
  checked_at      timestamptz not null, -- the source's real check time; never re-dated
  fetched_at      timestamptz not null default now(),
  refresh_run_id  bigint references refresh_runs (id) on delete set null,
  status          text not null check (status in ('accepted', 'held', 'rejected')),
  hold_reasons    text[] not null default '{}',
  raw             jsonb not null,
  check (status <> 'accepted' or (currency is not null and amount_minor > 0))
);
create index price_checks_plan_time_idx on price_checks (plan_id, checked_at desc);

-- Append-only: history rows are never updated or deleted, except a held row's status
-- when the owner approves or rejects it.
create function price_checks_append_only() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'price_checks is append-only';
  end if;
  if (new.plan_id, new.amount_minor, new.currency, new.price_text, new.source_url, new.checked_at, new.raw)
     is distinct from (old.plan_id, old.amount_minor, old.currency, old.price_text, old.source_url, old.checked_at, old.raw)
     or old.status <> 'held' then
    raise exception 'price_checks is append-only (only a held row''s status may change)';
  end if;
  return new;
end $$;
create trigger price_checks_append_only before update or delete on price_checks
  for each row execute function price_checks_append_only();

create table current_prices (
  plan_id         bigint primary key references plans (id) on delete cascade,
  price_check_id  bigint not null references price_checks (id),
  amount_minor    bigint not null check (amount_minor > 0),
  currency        char(3) not null,
  price_text      text not null,
  source_url      text not null,
  coupon          jsonb,
  -- Latest check that confirmed this price (the source's real time) and its raw payload.
  -- price_checks gets a new row only when the price changes, is first seen, or is held.
  checked_at      timestamptz not null,
  raw             jsonb not null,
  updated_at      timestamptz not null default now()
);
create index current_prices_amount_idx on current_prices (amount_minor);
create index current_prices_checked_idx on current_prices (checked_at);

-- ---------------------------------------------------------------------------
-- Exchange rates (ECB daily reference rates, EUR base). rate = units of currency per 1 EUR.
-- ---------------------------------------------------------------------------
create table exchange_rates (
  rate_date   date not null,
  currency    char(3) not null,
  rate        numeric(20, 10) not null check (rate > 0),
  source      text not null default 'ECB',
  fetched_at  timestamptz not null default now(),
  primary key (rate_date, currency)
);

-- ---------------------------------------------------------------------------
-- Per source × country status: last plan count (for the "count fell by half" hold) and errors
-- ---------------------------------------------------------------------------
create table source_country_status (
  source_id         bigint not null references provider_sources (id) on delete cascade,
  country_code      char(2) not null references countries (code) on delete cascade,
  last_plan_count   int,
  last_success_at   timestamptz,
  last_attempt_at   timestamptz,
  last_error        text,
  primary key (source_id, country_code)
);

-- ---------------------------------------------------------------------------
-- Review list
-- ---------------------------------------------------------------------------
create table review_items (
  id              bigint generated always as identity primary key,
  kind            text not null check (kind in (
                    'sources_disagree', 'large_change', 'non_positive', 'missing_currency',
                    'currency_changed', 'plan_count_drop', 'rejected_plan')),
  status          text not null default 'open' check (status in ('open', 'approved', 'rejected', 'resolved')),
  -- one open item per problem: e.g. "sources_disagree|airalo|<shape_key>|JP"
  dedupe_key      text not null,
  provider_slug   text references providers (slug) on delete cascade,
  country_code    char(2) references countries (code) on delete cascade,
  plan_id         bigint references plans (id) on delete cascade,
  price_check_ids bigint[] not null default '{}',
  details         jsonb not null default '{}'::jsonb,
  created_at      timestamptz not null default now(),
  last_seen_at    timestamptz not null default now(),
  resolved_at     timestamptz,
  resolved_by     text,
  resolution_note text
);
create unique index review_items_open_dedupe on review_items (dedupe_key) where status = 'open';
create index review_items_status_idx on review_items (status, created_at desc);

-- ---------------------------------------------------------------------------
-- updated_at
-- ---------------------------------------------------------------------------
create function touch_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger providers_touch before update on providers for each row execute function touch_updated_at();
create trigger provider_sources_touch before update on provider_sources for each row execute function touch_updated_at();
create trigger current_prices_touch before update on current_prices for each row execute function touch_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table providers              enable row level security;
alter table provider_sources       enable row level security;
alter table countries              enable row level security;
alter table plans                  enable row level security;
alter table plan_countries         enable row level security;
alter table price_checks           enable row level security;
alter table current_prices         enable row level security;
alter table exchange_rates         enable row level security;
alter table refresh_runs           enable row level security;
alter table source_country_status  enable row level security;
alter table review_items           enable row level security;

-- Start from nothing, then grant read access to the public tables only.
revoke all on all tables in schema public from anon, authenticated;
grant select on providers, provider_sources, countries, plans, plan_countries, exchange_rates
  to anon, authenticated;
-- Raw source payloads stay server-side (no bulk copies of source data): display columns only.
grant select (plan_id, amount_minor, currency, price_text, source_url, coupon, checked_at)
  on current_prices to anon, authenticated;

create policy providers_public_read on providers for select to anon, authenticated
  using (status <> 'removed');

create policy provider_sources_public_read on provider_sources for select to anon, authenticated
  using (published and enabled);

create policy countries_public_read on countries for select to anon, authenticated using (true);

create policy plans_public_read on plans for select to anon, authenticated
  using (exists (
    select 1 from provider_sources s join providers p on p.slug = s.provider_slug
    where s.id = plans.source_id and s.published and s.enabled and p.status = 'active'));

create policy plan_countries_public_read on plan_countries for select to anon, authenticated
  using (exists (select 1 from plans where plans.id = plan_countries.plan_id));

-- Published sources only, and never a price older than 7 days (those are hidden).
create policy current_prices_public_read on current_prices for select to anon, authenticated
  using (
    checked_at > now() - interval '7 days'
    and exists (select 1 from plans where plans.id = current_prices.plan_id));

create policy exchange_rates_public_read on exchange_rates for select to anon, authenticated using (true);

-- price_checks (raw payloads), refresh_runs, source_country_status and review_items have
-- no public policy: only the server can read or write them.

commit;
