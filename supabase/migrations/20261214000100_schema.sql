-- =============================================================================
-- Obra Já (nome provisório) — esquema inicial do MVP
-- Banco: PostgreSQL (Supabase) com PostGIS.
-- Decisões: docs/adr/0002-banco-e-permissoes.md
--
-- Princípios:
--  * Regras críticas ficam no banco (RLS + funções), não só na interface.
--  * Telefone, e-mail e documento NUNCA são legíveis por outros usuários
--    diretamente; o contato só é liberado após o aceite de uma proposta
--    (função get_counterpart_contact).
--  * Avaliação só existe para contratação concluída.
-- =============================================================================

create schema if not exists extensions;
create extension if not exists postgis with schema extensions;

-- -----------------------------------------------------------------------------
-- Tipos
-- -----------------------------------------------------------------------------
create type public.account_status as enum ('active', 'suspended', 'blocked');
create type public.app_role as enum ('client', 'provider', 'admin', 'moderator');
create type public.person_type as enum ('pf', 'pj');
create type public.pricing_model as enum ('hora', 'diaria', 'empreitada', 'orcamento');
create type public.verification_status as enum ('pending', 'verified', 'rejected');
create type public.provider_availability as enum ('available', 'busy');
create type public.question_type as enum ('text', 'number', 'choice', 'multi_choice', 'boolean', 'date');
create type public.request_status as enum ('open', 'hired', 'expired', 'cancelled');
create type public.proposal_kind as enum ('fixed', 'estimate', 'after_visit');
create type public.proposal_status as enum ('sent', 'withdrawn', 'accepted', 'declined');
create type public.job_status as enum ('accepted', 'scheduled', 'in_progress', 'provider_done', 'completed', 'disputed', 'cancelled');
create type public.review_direction as enum ('client_to_provider', 'provider_to_client');
create type public.moderation_status as enum ('published', 'hidden');
create type public.report_status as enum ('open', 'under_review', 'resolved', 'dismissed');
create type public.attachment_kind as enum ('image', 'video', 'document');

-- -----------------------------------------------------------------------------
-- Utilitário: updated_at automático
-- -----------------------------------------------------------------------------
create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- -----------------------------------------------------------------------------
-- Contas
-- -----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  avatar_path text,
  phone text,          -- privado (ver grants no fim do arquivo)
  email text,          -- privado
  status public.account_status not null default 'active',
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

create table public.user_roles (
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

create function public.has_role(target public.app_role) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_roles r
    where r.user_id = auth.uid() and r.role = target
  );
$$;

create function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_roles r
    where r.user_id = auth.uid() and r.role in ('admin', 'moderator')
  );
$$;

create function public.is_active_user() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.status = 'active' and p.deleted_at is null
  );
$$;

-- Cria o perfil quando a conta é criada no Supabase Auth.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, phone, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.phone,
    new.email
  );
  insert into public.user_roles (user_id, role) values (new.id, 'client');
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('terms', 'privacy', 'marketing')),
  document_version text not null,
  accepted_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Localização
-- -----------------------------------------------------------------------------
create table public.cities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  state char(2) not null default 'SC',
  ibge_code text unique,
  center extensions.geography (point, 4326),
  active boolean not null default true,
  unique (name, state)
);

create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  label text not null default 'Principal',
  city_id uuid not null references public.cities (id),
  neighborhood text,
  postal_code text,
  street_line text,   -- endereço exato: só o dono e a equipe veem
  location extensions.geography (point, 4326),
  is_primary boolean not null default false,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Catálogo (gerenciado pelo admin)
-- -----------------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  sort_order int not null default 0,
  active boolean not null default true
);

create table public.specialties (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id),
  slug text not null unique,
  name text not null,
  sort_order int not null default 0,
  active boolean not null default true
);

create table public.service_types (
  id uuid primary key default gen_random_uuid(),
  specialty_id uuid not null references public.specialties (id),
  slug text not null unique,
  name text not null,
  sort_order int not null default 0,
  active boolean not null default true
);

-- Questionários versionados: a solicitação guarda a versão respondida.
create table public.question_sets (
  id uuid primary key default gen_random_uuid(),
  service_type_id uuid not null references public.service_types (id),
  version int not null default 1,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (service_type_id, version)
);
create unique index question_sets_one_active
  on public.question_sets (service_type_id) where active;

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  question_set_id uuid not null references public.question_sets (id) on delete cascade,
  key text not null check (key ~ '^[a-z][a-z0-9_]*$'),
  position int not null,
  label text not null,
  help_text text,
  type public.question_type not null,
  options jsonb,            -- lista de opções para choice / multi_choice
  unit text,                -- ex.: 'm²' para number
  min_value numeric,
  max_value numeric,
  required boolean not null default true,
  unique (question_set_id, key),
  check (type not in ('choice', 'multi_choice') or jsonb_typeof(options) = 'array')
);

-- -----------------------------------------------------------------------------
-- Prestadores
-- -----------------------------------------------------------------------------
create table public.provider_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  person_type public.person_type not null default 'pf',
  business_name text,
  document_number text,            -- CPF/CNPJ: privado
  document_status public.verification_status not null default 'pending',
  bio text check (char_length(bio) <= 2000),
  pricing_models public.pricing_model[] not null default '{orcamento}',
  base_city_id uuid references public.cities (id),
  base_location extensions.geography (point, 4326),
  service_radius_km int check (service_radius_km between 1 and 200),
  availability public.provider_availability not null default 'available',
  availability_note text check (char_length(availability_note) <= 140),
  -- indicadores (mantidos por gatilhos)
  rating_avg numeric(3, 2),
  rating_count int not null default 0,
  jobs_completed int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger provider_profiles_touch before update on public.provider_profiles
  for each row execute function public.touch_updated_at();

create table public.provider_service_cities (
  provider_id uuid not null references public.provider_profiles (user_id) on delete cascade,
  city_id uuid not null references public.cities (id),
  primary key (provider_id, city_id)
);

create table public.provider_specialties (
  provider_id uuid not null references public.provider_profiles (user_id) on delete cascade,
  specialty_id uuid not null references public.specialties (id),
  years_experience int check (years_experience between 0 and 80),
  primary key (provider_id, specialty_id)
);

create table public.portfolio_items (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.provider_profiles (user_id) on delete cascade,
  specialty_id uuid references public.specialties (id),
  title text not null check (char_length(title) <= 120),
  description text check (char_length(description) <= 2000),
  created_at timestamptz not null default now()
);

create table public.portfolio_media (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.portfolio_items (id) on delete cascade,
  storage_path text not null,
  kind public.attachment_kind not null default 'image',
  position int not null default 0
);

-- Certificados, registros e referências. Selo só com status 'verified'.
create table public.credentials (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.provider_profiles (user_id) on delete cascade,
  kind text not null check (kind in ('certificate', 'registration', 'reference', 'identity')),
  title text not null,
  storage_path text,
  status public.verification_status not null default 'pending',
  reviewed_by uuid references public.profiles (id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Solicitações
-- -----------------------------------------------------------------------------
create table public.service_requests (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles (id),
  service_type_id uuid not null references public.service_types (id),
  question_set_id uuid not null references public.question_sets (id),
  title text not null check (char_length(title) between 5 and 120),
  description text check (char_length(description) <= 4000),
  city_id uuid not null references public.cities (id),
  neighborhood text,
  approx_location extensions.geography (point, 4326),
  address_id uuid references public.addresses (id),  -- endereço exato, revelado após o aceite
  desired_start date,
  invited_provider_id uuid references public.provider_profiles (user_id), -- convite direto
  status public.request_status not null default 'open',
  max_proposals int not null default 5 check (max_proposals between 1 and 20),
  expires_at timestamptz not null default (now() + interval '7 days'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index service_requests_open on public.service_requests (status, expires_at);
create trigger service_requests_touch before update on public.service_requests
  for each row execute function public.touch_updated_at();

create table public.request_answers (
  request_id uuid not null references public.service_requests (id) on delete cascade,
  question_id uuid not null references public.questions (id),
  value jsonb not null,
  primary key (request_id, question_id)
);

create table public.request_attachments (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests (id) on delete cascade,
  storage_path text not null,
  kind public.attachment_kind not null,
  size_bytes bigint check (size_bytes between 1 and 52428800), -- até 50 MB
  created_at timestamptz not null default now()
);

-- Quem recebeu cada solicitação (base da taxa de resposta).
create table public.request_matches (
  request_id uuid not null references public.service_requests (id) on delete cascade,
  provider_id uuid not null references public.provider_profiles (user_id) on delete cascade,
  notified_at timestamptz not null default now(),
  viewed_at timestamptz,
  declined_at timestamptz,
  primary key (request_id, provider_id)
);
create index request_matches_provider on public.request_matches (provider_id, notified_at desc);

-- -----------------------------------------------------------------------------
-- Propostas e contratação
-- -----------------------------------------------------------------------------
create table public.proposals (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests (id) on delete cascade,
  provider_id uuid not null references public.provider_profiles (user_id),
  kind public.proposal_kind not null,
  amount_cents bigint check (amount_cents > 0),
  amount_max_cents bigint check (amount_max_cents > 0),
  includes_material boolean not null default false,
  estimated_days int check (estimated_days between 1 and 730),
  requires_visit boolean not null default false,
  conditions text check (char_length(conditions) <= 4000),
  valid_until date,
  status public.proposal_status not null default 'sent',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- coerência entre tipo e valores
  check (
    (kind = 'fixed' and amount_cents is not null and amount_max_cents is null)
    or (kind = 'estimate' and amount_cents is not null and amount_max_cents is not null and amount_max_cents >= amount_cents)
    or (kind = 'after_visit' and amount_cents is null and amount_max_cents is null)
  )
);
create unique index proposals_one_active
  on public.proposals (request_id, provider_id) where status in ('sent', 'accepted');
create trigger proposals_touch before update on public.proposals
  for each row execute function public.touch_updated_at();

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique references public.service_requests (id),
  proposal_id uuid not null unique references public.proposals (id),
  client_id uuid not null references public.profiles (id),
  provider_id uuid not null references public.provider_profiles (user_id),
  agreed_amount_cents bigint,
  status public.job_status not null default 'accepted',
  visit_at timestamptz,
  start_at timestamptz,
  provider_done_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger jobs_touch before update on public.jobs
  for each row execute function public.touch_updated_at();

create table public.job_events (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id) on delete cascade,
  author_id uuid references public.profiles (id),
  kind text not null,
  note text check (char_length(note) <= 2000),
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Conversas
-- -----------------------------------------------------------------------------
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests (id) on delete cascade,
  client_id uuid not null references public.profiles (id),
  provider_id uuid not null references public.provider_profiles (user_id),
  created_at timestamptz not null default now(),
  unique (request_id, provider_id)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.profiles (id),
  body text check (char_length(body) <= 4000),
  attachment_path text,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  check (body is not null or attachment_path is not null)
);
create index messages_conversation on public.messages (conversation_id, created_at);

-- -----------------------------------------------------------------------------
-- Reputação e confiança
-- -----------------------------------------------------------------------------
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id),
  author_id uuid not null references public.profiles (id),
  subject_id uuid not null references public.profiles (id),
  direction public.review_direction not null,
  overall smallint not null check (overall between 1 and 5),
  criteria jsonb not null default '{}'::jsonb,  -- ex.: {"qualidade":5,"pontualidade":4}
  comment text check (char_length(comment) <= 2000),
  status public.moderation_status not null default 'published',
  visible_at timestamptz,  -- avaliações aparecem juntas (ou após o prazo)
  created_at timestamptz not null default now(),
  unique (job_id, direction)
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id),
  target_type text not null check (target_type in ('profile', 'proposal', 'review', 'message', 'request')),
  target_id uuid not null,
  reason text not null check (char_length(reason) between 3 and 120),
  details text check (char_length(details) <= 4000),
  status public.report_status not null default 'open',
  resolution text,
  handled_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

create table public.disputes (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id),
  opened_by uuid not null references public.profiles (id),
  description text not null check (char_length(description) <= 4000),
  status public.report_status not null default 'open',
  resolution text,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Sistema
-- -----------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  channel text not null check (channel in ('in_app', 'email', 'whatsapp', 'push')),
  kind text not null,
  payload jsonb not null default '{}'::jsonb,
  sent_at timestamptz,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id),
  action text not null,
  target_type text,
  target_id uuid,
  details jsonb,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Monetização futura (sem cobrança ativa no MVP)
-- -----------------------------------------------------------------------------
create table public.partners (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  city_id uuid references public.cities (id),
  website text,
  commission_note text,
  active boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.ad_campaigns (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.partners (id),
  title text not null,
  target_url text not null,
  image_path text,
  category_id uuid references public.categories (id),
  city_id uuid references public.cities (id),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  active boolean not null default false,
  check (ends_at > starts_at)
);

create table public.ad_clicks (
  id bigint generated always as identity primary key,
  campaign_id uuid not null references public.ad_campaigns (id),
  user_id uuid references public.profiles (id),
  clicked_at timestamptz not null default now()
);
