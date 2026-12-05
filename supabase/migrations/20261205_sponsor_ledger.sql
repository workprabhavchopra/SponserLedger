create schema if not exists sponsor_ledger;
set search_path = sponsor_ledger, public;

create table profiles (
  id uuid primary key,
  name text not null check (length(name) between 1 and 80),
  email text not null,
  role text not null check (role in ('organizer', 'sponsor')),
  demo_scope uuid
);

create table campaigns (
  id uuid primary key default gen_random_uuid(),
  organizer_id uuid not null references profiles(id),
  title text not null check (length(title) between 1 and 100),
  category text not null,
  location text not null,
  description text not null,
  target_paise integer not null check (target_paise between 100000 and 99999900),
  created_at timestamptz not null default now()
);

create table deals (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references campaigns(id),
  sponsor_id uuid not null references profiles(id),
  amount_paise integer not null check (amount_paise between 100000 and 99999900),
  status text not null default 'proposed' check (status in ('proposed','active','declined','complete')),
  created_at timestamptz not null default now()
);
create unique index one_open_deal_per_sponsor on deals (campaign_id, sponsor_id)
  where status in ('proposed','active');

create table milestones (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references deals(id),
  position smallint not null check (position between 1 and 3),
  title text not null,
  amount_paise integer not null check (amount_paise > 0),
  status text not null default 'pending' check (status in ('pending','submitted','changes','approved','paid')),
  evidence_url text,
  evidence_note text,
  review_note text,
  checkout_session text unique,
  checkout_attempt integer not null default 1,
  paid_at timestamptz,
  unique (deal_id, position)
);

create table activity (
  id bigint generated always as identity primary key,
  deal_id uuid not null references deals(id),
  label text not null,
  actor text not null,
  created_at timestamptz not null default now()
);

create index campaign_organizer_idx on campaigns (organizer_id);
create index deal_sponsor_idx on deals (sponsor_id);
create index activity_deal_idx on activity (deal_id, id desc);

-- Application queries use a server-only database connection.
revoke all on schema sponsor_ledger from public;
revoke all on all tables in schema sponsor_ledger from public;
reset search_path;
