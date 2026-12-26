-- MedaNet 1/4. Run once in a fresh Supabase project as the database owner.
-- Each file is one transaction. Stop on an error and fix it before continuing.
-- No demo data, application RPCs or Storage configuration are included.
begin;

-- Only the Auth trigger needs elevated privileges. Keep its schema off the Data API.
create schema medanet_private;
revoke all on schema medanet_private from public, anon, authenticated, service_role;

-- Public directory. Slugs are also used in the existing partner URLs.
create table public.partners (
  id text primary key default ('org-' || gen_random_uuid()::text),
  name text not null,
  city text not null,
  address text not null,
  pickup text not null,
  hours text not null,
  phone text not null,
  email text not null,
  categories text[] not null,
  delivery boolean not null default false,
  description text not null default '',
  created_at timestamptz not null default now()
);

-- Auth owns email and credentials. A dashboard-created identity may initially
-- lack contact metadata. The user can complete it in account settings.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text,
  phone text,
  partner_id text references public.partners(id),
  created_at timestamptz not null default now()
);

-- Keep the submitted organization details as a historical snapshot.
-- "role" describes the applicant's job and never grants permissions.
create table public.partner_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id),
  role text not null,
  name text not null,
  city text not null,
  address text not null,
  pickup text not null,
  hours text not null,
  phone text not null,
  email text not null,
  categories text[] not null,
  description text not null default '',
  delivery boolean not null default false,
  status text not null default 'pending',
  reason text not null default '',
  partner_id text references public.partners(id),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

-- The member's contact snapshot may differ from the current profile.
-- Both donations and temporary loans from owners share the same review process.
create table public.equipment_offers (
  id text primary key default gen_random_uuid()::text,
  user_id uuid not null references public.profiles(id),
  partner_id text not null references public.partners(id),
  type text not null,
  name text not null,
  category text not null,
  condition text not null,
  model text not null default '',
  size text not null default '',
  accessories text not null default '',
  faults text not null default '',
  missing_parts text not null default '',
  photo_path text,
  contact_name text not null,
  contact_email text not null,
  contact_phone text not null,
  status text not null default 'pending',
  terms boolean not null default false,
  instructions text,
  reason text,
  available_from date,
  owner_deadline date,
  collection_plan text,
  latest_return date,
  handover_date date,
  recall_date date,
  collection_date date,
  collection_notes text,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  -- This key lets equipment check the offer, partner and contribution type together.
  constraint offers_origin_key unique (id, partner_id, type)
);

-- One physical unit per row. Get the city from partners. Keep text IDs to
-- preserve URLs, the 26 bundled JPG names and the ten older classroom units.
create table public.equipment (
  id text primary key default ('U-' || gen_random_uuid()::text),
  partner_id text not null references public.partners(id),
  name text not null,
  category text not null,
  condition text not null,
  model text not null default '',
  size text not null default '',
  accessories text not null default '',
  description text,
  photo_path text,
  source text not null default 'stock',
  offer_id text unique,
  status text not null default 'inspection',
  inspected boolean not null default false,
  cleaned boolean not null default false,
  inquiry_only boolean not null default false,
  available_from date not null default ((now() at time zone 'Europe/Sarajevo')::date),
  latest_return date,
  availability_notes text not null default '',
  delivery_notes text not null default '',
  recalled boolean not null default false,
  hold_reason text,
  inspection_date date,
  inspection_notes text,
  cleaned_date date,
  catalog_group text not null default 'managed',
  catalog_order integer,
  created_at timestamptz not null default now(),
  constraint equipment_offer_origin_fk foreign key (offer_id, partner_id, source)
    references public.equipment_offers(id, partner_id, type)
);

-- Partner ownership is derived through equipment. Preserve the original
-- requested dates even when a loan is extended later.
create table public.borrowing_requests (
  id text primary key default gen_random_uuid()::text,
  user_id uuid not null references public.profiles(id),
  equipment_id text not null references public.equipment(id),
  pickup_date date not null,
  return_date date not null,
  contact_name text not null,
  contact_email text not null,
  contact_phone text not null,
  terms boolean not null,
  status text not null default 'pending',
  reason text,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  constraint request_unit_key unique (id, equipment_id)
);

-- The unique request prevents double approval. The composite foreign key
-- prevents a loan from reserving a different unit than the one requested.
create table public.loans (
  id text primary key default gen_random_uuid()::text,
  request_id text not null unique,
  equipment_id text not null references public.equipment(id),
  pickup_date date not null,
  return_date date not null,
  status text not null default 'reserved',
  actual_pickup_date date,
  pickup_condition text,
  pickup_accessories text,
  actual_return_date date,
  return_condition text,
  return_accessories text,
  return_differences text,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  constraint loan_request_unit_fk foreign key (request_id, equipment_id)
    references public.borrowing_requests(id, equipment_id)
);

create table public.loan_extensions (
  id uuid primary key default gen_random_uuid(),
  loan_id text not null references public.loans(id),
  requested_date date not null,
  reason text not null,
  status text not null default 'pending',
  decision text,
  -- LoanExtension.created and .decided are calendar days from day().
  -- The protected operation should supply the app's local day. The default
  -- is for records created in the project's local time without an explicit day.
  created_at date not null default ((now() at time zone 'Europe/Sarajevo')::date),
  decided_at date
);

-- user_id identifies the reporter. The equipment and borrower come from the loan.
create table public.issues (
  id text primary key default gen_random_uuid()::text,
  loan_id text not null references public.loans(id),
  user_id uuid not null references public.profiles(id),
  type text not null,
  notes text not null,
  photo_path text,
  status text not null default 'open',
  review_notes text,
  outcome text,
  created_at timestamptz not null default now(),
  updated_at timestamptz
);

create table public.ratings (
  id uuid primary key default gen_random_uuid(),
  loan_id text not null references public.loans(id),
  user_id uuid not null references public.profiles(id),
  rated_by text not null,
  rating smallint not null,
  notes text not null default '',
  created_at timestamptz not null default now(),
  constraint one_rating_per_side unique (loan_id, rated_by)
);

-- Historical posts and comments have display names without Auth identities.
-- Future creation functions must derive new author IDs from the signed-in user.
create table public.community_posts (
  id text primary key default gen_random_uuid()::text,
  author_id uuid references public.profiles(id) on delete set null,
  author_name text not null,
  topic text not null,
  title text not null,
  body text not null,
  created_at timestamptz not null default now(),
  reported boolean not null default false,
  reported_by uuid references public.profiles(id),
  reporter_name text,
  reported_at timestamptz
);

create table public.community_comments (
  id text primary key default gen_random_uuid()::text,
  post_id text not null references public.community_posts(id) on delete cascade,
  author_id uuid references public.profiles(id) on delete set null,
  author_name text not null,
  text text not null,
  created_at timestamptz not null default now()
);

-- Close access before committing, regardless of project defaults.
-- Only migration 004 grants specific client access. No broad schema changes.
alter table public.partners enable row level security;
alter table public.profiles enable row level security;
alter table public.partner_applications enable row level security;
alter table public.equipment_offers enable row level security;
alter table public.equipment enable row level security;
alter table public.borrowing_requests enable row level security;
alter table public.loans enable row level security;
alter table public.loan_extensions enable row level security;
alter table public.issues enable row level security;
alter table public.ratings enable row level security;
alter table public.community_posts enable row level security;
alter table public.community_comments enable row level security;

revoke all privileges on table
  public.partners, public.profiles, public.partner_applications,
  public.equipment_offers, public.equipment, public.borrowing_requests,
  public.loans, public.loan_extensions, public.issues, public.ratings,
  public.community_posts, public.community_comments
from public, anon, authenticated, service_role;

commit;
