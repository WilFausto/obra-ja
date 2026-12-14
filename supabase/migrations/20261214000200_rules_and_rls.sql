-- =============================================================================
-- Regras de negócio (funções e gatilhos) e permissões (Row Level Security).
-- Toda função "security definer" fixa search_path = '' e qualifica os nomes.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Prestador
-- -----------------------------------------------------------------------------

-- Transforma a conta atual em prestador (o usuário não pode inserir papéis).
create function public.become_provider(
  p_person_type public.person_type default 'pf',
  p_business_name text default null,
  p_bio text default null
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_active_user() then
    raise exception 'Conta inativa' using errcode = '42501';
  end if;
  insert into public.provider_profiles (user_id, person_type, business_name, bio)
  values (auth.uid(), p_person_type, p_business_name, p_bio)
  on conflict (user_id) do nothing;
  insert into public.user_roles (user_id, role)
  values (auth.uid(), 'provider')
  on conflict do nothing;
end $$;

-- -----------------------------------------------------------------------------
-- Visibilidade de solicitações
-- -----------------------------------------------------------------------------
create function public.can_see_request(p_request_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_staff() or exists (
    select 1 from public.service_requests r
    where r.id = p_request_id
      and (
        r.client_id = auth.uid()
        or r.invited_provider_id = auth.uid()
        or exists (
          select 1 from public.request_matches m
          where m.request_id = r.id and m.provider_id = auth.uid()
        )
      )
  );
$$;

-- -----------------------------------------------------------------------------
-- Publicação e distribuição de solicitações
-- -----------------------------------------------------------------------------
create function public.before_request_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_active_set uuid;
  v_city_center extensions.geography;
begin
  if new.client_id is distinct from auth.uid() and not public.is_staff() then
    raise exception 'Solicitação deve ser do próprio usuário' using errcode = '42501';
  end if;

  select qs.id into v_active_set
  from public.question_sets qs
  where qs.service_type_id = new.service_type_id and qs.active;

  if v_active_set is null or v_active_set <> new.question_set_id then
    raise exception 'Questionário inválido para este tipo de serviço' using errcode = '22023';
  end if;

  if new.approx_location is null then
    select c.center into v_city_center from public.cities c where c.id = new.city_id;
    new.approx_location := v_city_center;
  end if;

  if new.address_id is not null and not exists (
    select 1 from public.addresses a where a.id = new.address_id and a.user_id = new.client_id
  ) then
    raise exception 'Endereço não pertence ao cliente' using errcode = '42501';
  end if;

  new.status := 'open';
  return new;
end $$;

create trigger service_requests_before_insert before insert on public.service_requests
  for each row execute function public.before_request_insert();

-- Encontra prestadores compatíveis: especialidade + área de atendimento +
-- disponibilidade "recebendo pedidos". Convite direto vai só ao convidado.
create function public.after_request_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_specialty uuid;
begin
  select st.specialty_id into v_specialty
  from public.service_types st where st.id = new.service_type_id;

  if new.invited_provider_id is not null then
    insert into public.request_matches (request_id, provider_id)
    select new.id, p.user_id
    from public.provider_profiles p
    join public.profiles pr on pr.id = p.user_id
    where p.user_id = new.invited_provider_id
      and p.user_id <> new.client_id
      and pr.status = 'active' and pr.deleted_at is null
      and exists (
        select 1 from public.provider_specialties ps
        where ps.provider_id = p.user_id and ps.specialty_id = v_specialty
      );
    if not found then
      raise exception 'Profissional convidado não atende este serviço' using errcode = '22023';
    end if;
    return new;
  end if;

  insert into public.request_matches (request_id, provider_id)
  select new.id, p.user_id
  from public.provider_profiles p
  join public.profiles pr on pr.id = p.user_id
  where p.user_id <> new.client_id
    and pr.status = 'active' and pr.deleted_at is null
    and p.availability = 'available'
    and exists (
      select 1 from public.provider_specialties ps
      where ps.provider_id = p.user_id and ps.specialty_id = v_specialty
    )
    and (
      exists (
        select 1 from public.provider_service_cities sc
        where sc.provider_id = p.user_id and sc.city_id = new.city_id
      )
      or (
        p.base_location is not null and p.service_radius_km is not null
        and new.approx_location is not null
        and extensions.st_dwithin(p.base_location, new.approx_location, p.service_radius_km * 1000)
      )
    );
  return new;
end $$;

create trigger service_requests_after_insert after insert on public.service_requests
  for each row execute function public.after_request_insert();

-- Para rodar periodicamente (pg_cron): fecha solicitações vencidas.
create function public.expire_requests() returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_count int;
begin
  update public.service_requests
  set status = 'expired'
  where status = 'open' and expires_at < now();
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- -----------------------------------------------------------------------------
-- Propostas
-- -----------------------------------------------------------------------------
create function public.before_proposal_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_req public.service_requests;
  v_active int;
begin
  if new.provider_id is distinct from auth.uid() then
    raise exception 'Proposta deve ser do próprio prestador' using errcode = '42501';
  end if;
  if not public.is_active_user() then
    raise exception 'Conta inativa' using errcode = '42501';
  end if;

  select * into v_req from public.service_requests r where r.id = new.request_id for update;

  if v_req.status <> 'open' or v_req.expires_at < now() then
    raise exception 'Solicitação não está aberta' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.request_matches m
    where m.request_id = new.request_id and m.provider_id = new.provider_id
  ) then
    raise exception 'Prestador não recebeu esta solicitação' using errcode = '42501';
  end if;

  select count(*) into v_active from public.proposals p
  where p.request_id = new.request_id and p.status in ('sent', 'accepted');
  if v_active >= v_req.max_proposals then
    raise exception 'Limite de propostas atingido' using errcode = '22023';
  end if;

  new.status := 'sent';
  return new;
end $$;

create trigger proposals_before_insert before insert on public.proposals
  for each row execute function public.before_proposal_insert();

-- Aceite: cria a contratação, fecha a solicitação e recusa as demais propostas.
create function public.accept_proposal(p_proposal_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_prop public.proposals;
  v_req public.service_requests;
  v_job_id uuid;
begin
  select * into v_prop from public.proposals where id = p_proposal_id for update;
  if not found then
    raise exception 'Proposta não encontrada' using errcode = 'P0002';
  end if;

  select * into v_req from public.service_requests where id = v_prop.request_id for update;
  if v_req.client_id is distinct from auth.uid() then
    raise exception 'Somente o cliente pode aceitar' using errcode = '42501';
  end if;
  if v_req.status <> 'open' or v_prop.status <> 'sent' then
    raise exception 'Proposta ou solicitação não está disponível' using errcode = '22023';
  end if;

  update public.proposals set status = 'accepted' where id = v_prop.id;
  update public.proposals set status = 'declined'
    where request_id = v_req.id and id <> v_prop.id and status = 'sent';
  update public.service_requests set status = 'hired' where id = v_req.id;

  insert into public.jobs (request_id, proposal_id, client_id, provider_id, agreed_amount_cents)
  values (
    v_req.id, v_prop.id, v_req.client_id, v_prop.provider_id,
    case when v_prop.kind = 'fixed' then v_prop.amount_cents else null end
  )
  returning id into v_job_id;

  insert into public.job_events (job_id, author_id, kind)
  values (v_job_id, auth.uid(), 'accepted');

  return v_job_id;
end $$;

-- -----------------------------------------------------------------------------
-- Andamento da contratação (máquina de estados; espelhada em
-- src/lib/domain/job-status.ts para a interface)
-- -----------------------------------------------------------------------------
create function public.advance_job(p_job_id uuid, p_action text, p_note text default null)
returns public.job_status
language plpgsql security definer set search_path = '' as $$
declare
  v_job public.jobs;
  v_is_client boolean;
  v_is_provider boolean;
  v_next public.job_status;
begin
  select * into v_job from public.jobs where id = p_job_id for update;
  if not found then
    raise exception 'Contratação não encontrada' using errcode = 'P0002';
  end if;

  v_is_client := v_job.client_id = auth.uid();
  v_is_provider := v_job.provider_id = auth.uid();
  if not (v_is_client or v_is_provider) then
    raise exception 'Sem permissão' using errcode = '42501';
  end if;

  v_next := case
    when p_action = 'schedule' and v_is_provider and v_job.status = 'accepted' then 'scheduled'
    when p_action = 'start' and v_is_provider and v_job.status in ('accepted', 'scheduled') then 'in_progress'
    when p_action = 'mark_done' and v_is_provider and v_job.status = 'in_progress' then 'provider_done'
    when p_action = 'confirm_done' and v_is_client and v_job.status = 'provider_done' then 'completed'
    when p_action = 'dispute' and v_job.status in ('scheduled', 'in_progress', 'provider_done') then 'disputed'
    when p_action = 'cancel' and v_job.status in ('accepted', 'scheduled') then 'cancelled'
    else null
  end::public.job_status;

  if v_next is null then
    raise exception 'Ação "%" não permitida no estado "%"', p_action, v_job.status
      using errcode = '22023';
  end if;

  update public.jobs set
    status = v_next,
    provider_done_at = case when v_next = 'provider_done' then now() else provider_done_at end,
    completed_at = case when v_next = 'completed' then now() else completed_at end
  where id = v_job.id;

  if v_next = 'completed' then
    update public.provider_profiles
    set jobs_completed = jobs_completed + 1
    where user_id = v_job.provider_id;
  end if;

  if v_next = 'disputed' then
    insert into public.disputes (job_id, opened_by, description)
    values (v_job.id, auth.uid(), coalesce(p_note, 'Sem descrição'));
  end if;

  insert into public.job_events (job_id, author_id, kind, note)
  values (v_job.id, auth.uid(), p_action, p_note);

  return v_next;
end $$;

-- Confirmação automática quando o cliente não responde (rodar via pg_cron).
create function public.auto_confirm_jobs(p_after interval default interval '7 days') returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_job record;
  v_count int := 0;
begin
  for v_job in
    select id, provider_id from public.jobs
    where status = 'provider_done' and provider_done_at < now() - p_after
    for update
  loop
    update public.jobs set status = 'completed', completed_at = now() where id = v_job.id;
    update public.provider_profiles set jobs_completed = jobs_completed + 1
      where user_id = v_job.provider_id;
    insert into public.job_events (job_id, kind) values (v_job.id, 'auto_confirmed');
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

-- -----------------------------------------------------------------------------
-- Contatos: só depois do aceite (decisão de 14/12/2026)
-- -----------------------------------------------------------------------------
create function public.get_my_profile()
returns table (id uuid, full_name text, phone text, email text, status public.account_status)
language sql stable security definer set search_path = '' as $$
  select p.id, p.full_name, p.phone, p.email, p.status
  from public.profiles p where p.id = auth.uid();
$$;

create function public.get_counterpart_contact(p_job_id uuid)
returns table (user_id uuid, full_name text, phone text, street_line text)
language sql stable security definer set search_path = '' as $$
  select
    other.id,
    other.full_name,
    other.phone,
    case when j.provider_id = auth.uid() then a.street_line end
  from public.jobs j
  join public.service_requests r on r.id = j.request_id
  left join public.addresses a on a.id = r.address_id
  join public.profiles other
    on other.id = case when j.client_id = auth.uid() then j.provider_id else j.client_id end
  where j.id = p_job_id
    and auth.uid() in (j.client_id, j.provider_id)
    and j.status <> 'cancelled';
$$;

-- -----------------------------------------------------------------------------
-- Avaliações: só com contratação concluída; publicadas juntas
-- -----------------------------------------------------------------------------
create function public.before_review_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_job public.jobs;
  v_other public.reviews;
begin
  select * into v_job from public.jobs where id = new.job_id;
  if not found or v_job.status <> 'completed' then
    raise exception 'Avaliação só é permitida após a conclusão do serviço' using errcode = '22023';
  end if;

  if new.author_id is distinct from auth.uid() then
    raise exception 'Autor inválido' using errcode = '42501';
  end if;

  if new.direction = 'client_to_provider' then
    if new.author_id <> v_job.client_id then
      raise exception 'Somente o cliente avalia o prestador' using errcode = '42501';
    end if;
    new.subject_id := v_job.provider_id;
  else
    if new.author_id <> v_job.provider_id then
      raise exception 'Somente o prestador avalia o cliente' using errcode = '42501';
    end if;
    new.subject_id := v_job.client_id;
  end if;

  new.status := 'published';
  select * into v_other from public.reviews
  where job_id = new.job_id and direction <> new.direction;

  if found then
    new.visible_at := now();
    update public.reviews set visible_at = now() where id = v_other.id;
  else
    new.visible_at := v_job.completed_at + interval '14 days';
  end if;
  return new;
end $$;

create trigger reviews_before_insert before insert on public.reviews
  for each row execute function public.before_review_insert();

create function public.refresh_provider_rating() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_provider uuid := coalesce(new.subject_id, old.subject_id);
begin
  if coalesce(new.direction, old.direction) <> 'client_to_provider' then
    return null;
  end if;
  update public.provider_profiles p set
    rating_avg = s.avg_overall,
    rating_count = s.n
  from (
    select round(avg(overall)::numeric, 2) as avg_overall, count(*)::int as n
    from public.reviews
    where subject_id = v_provider and direction = 'client_to_provider' and status = 'published'
  ) s
  where p.user_id = v_provider;
  return null;
end $$;

create trigger reviews_refresh_rating after insert or update or delete on public.reviews
  for each row execute function public.refresh_provider_rating();

-- -----------------------------------------------------------------------------
-- Certificados: o prestador envia, só a equipe verifica
-- -----------------------------------------------------------------------------
create function public.before_credential_write() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_staff() then
    if tg_op = 'INSERT' then
      new.status := 'pending';
      new.reviewed_by := null;
      new.reviewed_at := null;
    elsif new.status is distinct from old.status then
      raise exception 'Somente a equipe pode verificar documentos' using errcode = '42501';
    end if;
  elsif new.status is distinct from coalesce(old.status, 'pending'::public.verification_status) then
    new.reviewed_by := auth.uid();
    new.reviewed_at := now();
  end if;
  return new;
end $$;

create trigger credentials_before_write before insert or update on public.credentials
  for each row execute function public.before_credential_write();

-- O selo de documento do prestador também só muda pela equipe.
create function public.guard_provider_document_status() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.document_status is distinct from old.document_status and not public.is_staff() then
    raise exception 'Somente a equipe pode verificar documentos' using errcode = '42501';
  end if;
  if (new.rating_avg is distinct from old.rating_avg
      or new.rating_count is distinct from old.rating_count
      or new.jobs_completed is distinct from old.jobs_completed)
     and auth.uid() = old.user_id then
    raise exception 'Indicadores não podem ser editados' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger provider_profiles_guard before update on public.provider_profiles
  for each row execute function public.guard_provider_document_status();

-- =============================================================================
-- Row Level Security
-- =============================================================================
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.consents enable row level security;
alter table public.cities enable row level security;
alter table public.addresses enable row level security;
alter table public.categories enable row level security;
alter table public.specialties enable row level security;
alter table public.service_types enable row level security;
alter table public.question_sets enable row level security;
alter table public.questions enable row level security;
alter table public.provider_profiles enable row level security;
alter table public.provider_service_cities enable row level security;
alter table public.provider_specialties enable row level security;
alter table public.portfolio_items enable row level security;
alter table public.portfolio_media enable row level security;
alter table public.credentials enable row level security;
alter table public.service_requests enable row level security;
alter table public.request_answers enable row level security;
alter table public.request_attachments enable row level security;
alter table public.request_matches enable row level security;
alter table public.proposals enable row level security;
alter table public.jobs enable row level security;
alter table public.job_events enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.reviews enable row level security;
alter table public.reports enable row level security;
alter table public.disputes enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;
alter table public.partners enable row level security;
alter table public.ad_campaigns enable row level security;
alter table public.ad_clicks enable row level security;

-- Perfis: nome e foto são públicos; telefone e e-mail não (ver grants abaixo).
create policy profiles_read on public.profiles for select
  using (status = 'active' and deleted_at is null or id = auth.uid() or public.is_staff());
create policy profiles_update_own on public.profiles for update
  using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_staff on public.profiles for update
  using (public.is_staff()) with check (public.is_staff());

create policy roles_read on public.user_roles for select
  using (user_id = auth.uid() or public.is_staff());
create policy roles_admin on public.user_roles for all
  using (public.has_role('admin')) with check (public.has_role('admin'));

create policy consents_own on public.consents for select using (user_id = auth.uid() or public.is_staff());
create policy consents_insert on public.consents for insert with check (user_id = auth.uid());

-- Catálogo: leitura pública, escrita da equipe.
create policy cities_read on public.cities for select using (true);
create policy cities_staff on public.cities for all using (public.is_staff()) with check (public.is_staff());
create policy categories_read on public.categories for select using (true);
create policy categories_staff on public.categories for all using (public.is_staff()) with check (public.is_staff());
create policy specialties_read on public.specialties for select using (true);
create policy specialties_staff on public.specialties for all using (public.is_staff()) with check (public.is_staff());
create policy service_types_read on public.service_types for select using (true);
create policy service_types_staff on public.service_types for all using (public.is_staff()) with check (public.is_staff());
create policy question_sets_read on public.question_sets for select using (true);
create policy question_sets_staff on public.question_sets for all using (public.is_staff()) with check (public.is_staff());
create policy questions_read on public.questions for select using (true);
create policy questions_staff on public.questions for all using (public.is_staff()) with check (public.is_staff());

create policy addresses_own on public.addresses for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy addresses_staff on public.addresses for select using (public.is_staff());

-- Prestadores: perfil público (sem documento), edição pelo dono.
create policy provider_read on public.provider_profiles for select using (true);
create policy provider_update_own on public.provider_profiles for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy provider_staff on public.provider_profiles for update
  using (public.is_staff()) with check (public.is_staff());

create policy psc_read on public.provider_service_cities for select using (true);
create policy psc_own on public.provider_service_cities for all
  using (provider_id = auth.uid()) with check (provider_id = auth.uid());
create policy pspec_read on public.provider_specialties for select using (true);
create policy pspec_own on public.provider_specialties for all
  using (provider_id = auth.uid()) with check (provider_id = auth.uid());
create policy portfolio_read on public.portfolio_items for select using (true);
create policy portfolio_own on public.portfolio_items for all
  using (provider_id = auth.uid()) with check (provider_id = auth.uid());
create policy portfolio_media_read on public.portfolio_media for select using (true);
create policy portfolio_media_own on public.portfolio_media for all
  using (exists (select 1 from public.portfolio_items i where i.id = item_id and i.provider_id = auth.uid()))
  with check (exists (select 1 from public.portfolio_items i where i.id = item_id and i.provider_id = auth.uid()));

create policy credentials_read on public.credentials for select
  using (status = 'verified' or provider_id = auth.uid() or public.is_staff());
create policy credentials_insert_own on public.credentials for insert
  with check (provider_id = auth.uid());
create policy credentials_delete_own on public.credentials for delete
  using (provider_id = auth.uid());
create policy credentials_staff on public.credentials for update
  using (public.is_staff()) with check (public.is_staff());

-- Solicitações
-- O dono é checado direto na linha (necessário para INSERT ... RETURNING).
create policy requests_read on public.service_requests for select
  using (client_id = auth.uid() or invited_provider_id = auth.uid() or public.can_see_request(id));
create policy requests_insert on public.service_requests for insert
  with check (client_id = auth.uid() and public.is_active_user());
create policy requests_cancel_own on public.service_requests for update
  using (client_id = auth.uid() and status = 'open')
  with check (client_id = auth.uid() and status in ('open', 'cancelled'));
create policy requests_staff on public.service_requests for update
  using (public.is_staff()) with check (public.is_staff());

create policy answers_read on public.request_answers for select using (public.can_see_request(request_id));
create policy answers_insert on public.request_answers for insert with check (
  exists (select 1 from public.service_requests r
          where r.id = request_id and r.client_id = auth.uid() and r.status = 'open'));
create policy attachments_read on public.request_attachments for select using (public.can_see_request(request_id));
create policy attachments_insert on public.request_attachments for insert with check (
  exists (select 1 from public.service_requests r
          where r.id = request_id and r.client_id = auth.uid() and r.status = 'open'));

create policy matches_read on public.request_matches for select using (
  provider_id = auth.uid()
  or public.is_staff()
  or exists (select 1 from public.service_requests r where r.id = request_id and r.client_id = auth.uid()));
create policy matches_update_own on public.request_matches for update
  using (provider_id = auth.uid()) with check (provider_id = auth.uid());

-- Propostas
create policy proposals_read on public.proposals for select using (
  provider_id = auth.uid()
  or public.is_staff()
  or exists (select 1 from public.service_requests r where r.id = request_id and r.client_id = auth.uid()));
create policy proposals_insert on public.proposals for insert with check (provider_id = auth.uid());
create policy proposals_withdraw on public.proposals for update
  using (provider_id = auth.uid() and status = 'sent')
  with check (provider_id = auth.uid() and status in ('sent', 'withdrawn'));

-- Contratações (escrita só via accept_proposal / advance_job)
create policy jobs_read on public.jobs for select
  using (auth.uid() in (client_id, provider_id) or public.is_staff());
create policy job_events_read on public.job_events for select using (
  public.is_staff() or exists (
    select 1 from public.jobs j where j.id = job_id and auth.uid() in (j.client_id, j.provider_id)));

-- Conversas
create policy conversations_read on public.conversations for select
  using (auth.uid() in (client_id, provider_id) or public.is_staff());
create policy conversations_insert on public.conversations for insert with check (
  auth.uid() in (client_id, provider_id)
  and exists (select 1 from public.service_requests r where r.id = request_id and r.client_id = client_id)
  and exists (select 1 from public.request_matches m where m.request_id = request_id and m.provider_id = provider_id));
create policy messages_read on public.messages for select using (
  public.is_staff() or exists (
    select 1 from public.conversations c where c.id = conversation_id and auth.uid() in (c.client_id, c.provider_id)));
create policy messages_insert on public.messages for insert with check (
  sender_id = auth.uid() and public.is_active_user() and exists (
    select 1 from public.conversations c where c.id = conversation_id and auth.uid() in (c.client_id, c.provider_id)));
create policy messages_mark_read on public.messages for update using (
  sender_id <> auth.uid() and exists (
    select 1 from public.conversations c where c.id = conversation_id and auth.uid() in (c.client_id, c.provider_id)));

-- Avaliações: o avaliado só vê depois da data de publicação conjunta.
create policy reviews_read on public.reviews for select using (
  (status = 'published' and visible_at <= now()) or author_id = auth.uid() or public.is_staff());
create policy reviews_insert on public.reviews for insert with check (author_id = auth.uid());
create policy reviews_moderate on public.reviews for update
  using (public.is_staff()) with check (public.is_staff());

-- Denúncias e disputas
create policy reports_insert on public.reports for insert with check (reporter_id = auth.uid());
create policy reports_read on public.reports for select using (reporter_id = auth.uid() or public.is_staff());
create policy reports_staff on public.reports for update using (public.is_staff()) with check (public.is_staff());
create policy disputes_read on public.disputes for select using (
  public.is_staff() or exists (
    select 1 from public.jobs j where j.id = job_id and auth.uid() in (j.client_id, j.provider_id)));
create policy disputes_staff on public.disputes for update using (public.is_staff()) with check (public.is_staff());

create policy notifications_own on public.notifications for select using (user_id = auth.uid());
create policy notifications_mark_read on public.notifications for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy audit_staff on public.audit_logs for select using (public.is_staff());

create policy partners_read on public.partners for select using (active or public.is_staff());
create policy partners_staff on public.partners for all using (public.is_staff()) with check (public.is_staff());
create policy campaigns_read on public.ad_campaigns for select
  using ((active and now() between starts_at and ends_at) or public.is_staff());
create policy campaigns_staff on public.ad_campaigns for all using (public.is_staff()) with check (public.is_staff());
create policy clicks_insert on public.ad_clicks for insert
  with check (user_id is null or user_id = auth.uid());
create policy clicks_staff on public.ad_clicks for select using (public.is_staff());

-- =============================================================================
-- Privilégios por coluna: dados pessoais nunca saem por consulta direta.
-- =============================================================================
revoke select, update on public.profiles from anon, authenticated;
grant select (id, full_name, avatar_path, status, created_at) on public.profiles to anon, authenticated;
grant update (full_name, avatar_path) on public.profiles to authenticated;

revoke select, update on public.provider_profiles from anon, authenticated;
grant select (
  user_id, person_type, business_name, document_status, bio, pricing_models, base_city_id,
  service_radius_km, availability, availability_note, rating_avg, rating_count,
  jobs_completed, created_at
) on public.provider_profiles to anon, authenticated;
grant update (
  person_type, business_name, document_number, bio, pricing_models, base_city_id,
  base_location, service_radius_km, availability, availability_note
) on public.provider_profiles to authenticated;

revoke select on public.addresses from anon;

revoke update on public.request_matches from authenticated;
grant update (viewed_at, declined_at) on public.request_matches to authenticated;

revoke update on public.proposals from authenticated;
grant update (status) on public.proposals to authenticated;

revoke update on public.service_requests from authenticated;
grant update (status, title, description, desired_start) on public.service_requests to authenticated;

revoke update on public.messages from authenticated;
grant update (read_at) on public.messages to authenticated;

revoke update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;

-- Funções internas de gatilho não são chamáveis por usuários.
revoke execute on function public.expire_requests() from anon, authenticated, public;
revoke execute on function public.auto_confirm_jobs(interval) from anon, authenticated, public;
revoke execute on function public.handle_new_user() from anon, authenticated, public;
