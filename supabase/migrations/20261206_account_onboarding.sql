alter table sponsor_ledger.profiles
  add column organization_type text check (organization_type in ('community', 'startup', 'company')),
  add column organization_name text check (length(organization_name) between 1 and 100),
  add column registration_method text not null default 'email' check (registration_method in ('email', 'stripe')),
  add column stripe_account_id text unique check (stripe_account_id ~ '^acct_[A-Za-z0-9]+$'),
  add column demo_stripe_connected boolean not null default false,
  add constraint organization_details_pair check ((organization_type is null) = (organization_name is null));

create unique index demo_one_profile_per_role on sponsor_ledger.profiles (demo_scope, role)
  where demo_scope is not null;

create table sponsor_ledger.stripe_connection_requests (
  profile_id uuid primary key references sponsor_ledger.profiles(id) on delete cascade,
  state_digest text not null,
  expires_at timestamptz not null
);
revoke all on sponsor_ledger.stripe_connection_requests from public;
