-- TrustProof schema foundation. Mutations must use a trusted server after cryptographic checks.
create extension if not exists pgcrypto with schema extensions;

create type public.agreement_state as enum (
  'awaiting_owner',
  'awaiting_borrower',
  'completed',
  'declined',
  'cancelled',
  'superseded'
);

create type public.signature_role as enum ('owner', 'borrower');

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 80),
  public_account_code text not null unique default encode(extensions.gen_random_bytes(16), 'hex'),
  created_at timestamptz not null default now()
);

create function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id, display_name)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 80)
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_auth_user();

create table public.key_sets (
  id uuid primary key default extensions.gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  signing_kid text not null unique,
  encryption_kid text not null unique,
  signing_public_jwk jsonb not null,
  encryption_public_jwk jsonb not null,
  registration_proof jsonb not null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  replaced_by uuid references public.key_sets(id),
  check (signing_kid <> encryption_kid),
  check (jsonb_typeof(signing_public_jwk) = 'object'),
  check (jsonb_typeof(encryption_public_jwk) = 'object')
);

create unique index one_active_key_set_per_user
  on public.key_sets(user_id) where revoked_at is null;

create table public.agreements (
  id uuid primary key default extensions.gen_random_uuid(),
  owner_id uuid not null references public.profiles(user_id),
  borrower_id uuid not null references public.profiles(user_id),
  state public.agreement_state not null default 'awaiting_owner',
  replaces_agreement_id uuid references public.agreements(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (owner_id <> borrower_id)
);

create index agreements_owner_recent on public.agreements(owner_id, created_at desc);
create index agreements_borrower_recent on public.agreements(borrower_id, created_at desc);

create table public.agreement_versions (
  agreement_id uuid not null references public.agreements(id) on delete restrict,
  version integer not null check (version = 1),
  canonical_payload text not null check (octet_length(canonical_payload) <= 65536),
  payload_hash text not null,
  header jsonb not null,
  encryption jsonb not null,
  frozen_at timestamptz not null default now(),
  primary key (agreement_id, version),
  check (jsonb_typeof(header) = 'object'),
  check (jsonb_typeof(encryption) = 'object')
);

create table public.signatures (
  id uuid primary key default extensions.gen_random_uuid(),
  agreement_id uuid not null,
  version integer not null,
  role public.signature_role not null,
  user_id uuid not null references public.profiles(user_id),
  signing_kid text not null references public.key_sets(signing_kid),
  signature bytea not null check (octet_length(signature) = 64),
  received_at timestamptz not null default now(),
  foreign key (agreement_id, version)
    references public.agreement_versions(agreement_id, version) on delete restrict,
  unique (agreement_id, version, role)
);

create table public.invitations (
  id uuid primary key default extensions.gen_random_uuid(),
  agreement_id uuid not null references public.agreements(id) on delete cascade,
  target_user_id uuid not null references public.profiles(user_id),
  token_hash bytea not null unique check (octet_length(token_hash) = 32),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.auth_challenges (
  id uuid primary key,
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  session_binding text not null,
  signing_kid text not null references public.key_sets(signing_kid),
  action text not null,
  request_hash text not null,
  challenge_message jsonb not null,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now(),
  check (jsonb_typeof(challenge_message) = 'object')
);

create index challenges_expiry on public.auth_challenges(expires_at);

create table public.audit_events (
  id uuid primary key default extensions.gen_random_uuid(),
  agreement_id uuid references public.agreements(id) on delete set null,
  actor_user_id uuid references public.profiles(user_id) on delete set null,
  event_type text not null check (char_length(event_type) <= 50),
  payload_hash text,
  server_received_at timestamptz not null default now()
);

create index audit_events_agreement_recent
  on public.audit_events(agreement_id, server_received_at desc);

alter table public.profiles enable row level security;
alter table public.key_sets enable row level security;
alter table public.agreements enable row level security;
alter table public.agreement_versions enable row level security;
alter table public.signatures enable row level security;
alter table public.invitations enable row level security;
alter table public.auth_challenges enable row level security;
alter table public.audit_events enable row level security;

create policy profiles_read_self on public.profiles
  for select to authenticated using (user_id = (select auth.uid()));
create policy profiles_update_self on public.profiles
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy key_sets_read_self on public.key_sets
  for select to authenticated using (user_id = (select auth.uid()));

create policy agreements_read_participant on public.agreements
  for select to authenticated using (
    owner_id = (select auth.uid()) or borrower_id = (select auth.uid())
  );

create policy agreement_versions_read_participant on public.agreement_versions
  for select to authenticated using (
    exists (
      select 1 from public.agreements a
      where a.id = agreement_id
        and (a.owner_id = (select auth.uid()) or a.borrower_id = (select auth.uid()))
    )
  );

create policy signatures_read_participant on public.signatures
  for select to authenticated using (
    exists (
      select 1 from public.agreements a
      where a.id = agreement_id
        and (a.owner_id = (select auth.uid()) or a.borrower_id = (select auth.uid()))
    )
  );

create policy audit_events_read_participant on public.audit_events
  for select to authenticated using (
    exists (
      select 1 from public.agreements a
      where a.id = agreement_id
        and (a.owner_id = (select auth.uid()) or a.borrower_id = (select auth.uid()))
    )
  );

-- Invitations and one-time challenges are server-only; never expose token hashes or nonces via Data API.
revoke all on public.key_sets, public.agreements, public.agreement_versions,
  public.signatures, public.invitations, public.auth_challenges, public.audit_events
  from anon, authenticated;
grant select on public.key_sets, public.agreements, public.agreement_versions,
  public.signatures, public.audit_events to authenticated;
grant select, update(display_name) on public.profiles to authenticated;
revoke all on function public.handle_new_auth_user() from public, anon, authenticated;
