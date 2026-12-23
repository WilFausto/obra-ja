-- =============================================================================
-- Avisos por e-mail: pedido novo (profissional), proposta nova (cliente) e
-- proposta aceita (profissional).
--
-- Como funciona:
--   1. Gatilhos colocam uma linha em `notifications` (channel = 'email').
--   2. A cada minuto, o pg_cron roda send_pending_emails(), que monta o texto
--      e envia pela API da Brevo usando o pg_net.
--   3. A chave da Brevo fica no Vault do Supabase (nome 'brevo_api_key'), junto
--      com 'email_from' (remetente confirmado na Brevo) e 'site_url'. Nenhuma
--      chave vai para o site nem para a Vercel.
--
-- Sem a chave no Vault nada é enviado: os avisos ficam na fila esperando.
-- Para trocar de provedor no futuro, só a função send_email_http muda.
-- =============================================================================

alter table public.notifications
  add column attempts int not null default 0,
  add column http_request_id bigint,
  add column last_error text check (char_length(last_error) <= 1000);

create index notifications_email_pending on public.notifications (created_at)
  where channel = 'email' and sent_at is null;

-- -----------------------------------------------------------------------------
-- Fila
-- -----------------------------------------------------------------------------

create function public.enqueue_email(p_user_id uuid, p_kind text, p_payload jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, channel, kind, payload)
  select p_user_id, 'email', p_kind, p_payload
  from public.profiles pr
  where pr.id = p_user_id and pr.status = 'active' and pr.deleted_at is null
    and nullif(trim(pr.email), '') is not null;
$$;

-- Dados do pedido usados nos textos (nada de endereço ou telefone).
create function public.request_summary(p_request_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'request_id', r.id,
    'title', r.title,
    'service', st.name,
    'city', c.name,
    'neighborhood', r.neighborhood
  )
  from public.service_requests r
  join public.service_types st on st.id = r.service_type_id
  join public.cities c on c.id = r.city_id
  where r.id = p_request_id;
$$;

create function public.notify_new_match() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_invited uuid;
begin
  select invited_provider_id into v_invited from public.service_requests where id = new.request_id;
  perform public.enqueue_email(
    new.provider_id,
    case when v_invited = new.provider_id then 'direct_request' else 'new_request' end,
    public.request_summary(new.request_id)
  );
  return new;
end $$;

create trigger request_matches_notify after insert on public.request_matches
  for each row execute function public.notify_new_match();

create function public.notify_new_proposal() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_client uuid;
  v_provider_name text;
begin
  select client_id into v_client from public.service_requests where id = new.request_id;
  select coalesce(nullif(trim(pp.business_name), ''), pr.full_name) into v_provider_name
  from public.provider_profiles pp join public.profiles pr on pr.id = pp.user_id
  where pp.user_id = new.provider_id;

  perform public.enqueue_email(
    v_client,
    'new_proposal',
    public.request_summary(new.request_id) || jsonb_build_object('provider_name', coalesce(v_provider_name, ''))
  );
  return new;
end $$;

create trigger proposals_notify_new after insert on public.proposals
  for each row execute function public.notify_new_proposal();

create function public.notify_proposal_accepted() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_client_name text;
begin
  if new.status = 'accepted' and old.status is distinct from 'accepted' then
    select pr.full_name into v_client_name
    from public.service_requests r join public.profiles pr on pr.id = r.client_id
    where r.id = new.request_id;

    perform public.enqueue_email(
      new.provider_id,
      'proposal_accepted',
      public.request_summary(new.request_id)
        || jsonb_build_object('client_name', split_part(trim(coalesce(v_client_name, '')), ' ', 1))
    );
  end if;
  return new;
end $$;

create trigger proposals_notify_accepted after update of status on public.proposals
  for each row execute function public.notify_proposal_accepted();

-- -----------------------------------------------------------------------------
-- Textos dos e-mails (português, frases curtas, um botão só)
-- -----------------------------------------------------------------------------

create function public.html_escape(p text) returns text
language sql immutable set search_path = '' as $$
  select replace(replace(replace(replace(replace(coalesce(p, ''),
    '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '&quot;'), '''', '&#39;');
$$;

create function public.render_email(p_kind text, p_payload jsonb, p_full_name text, p_site_url text)
returns table (subject text, html text, body_text text)
language plpgsql immutable set search_path = '' as $$
declare
  v_first text := nullif(split_part(trim(coalesce(p_full_name, '')), ' ', 1), '');
  v_hello text := 'Olá' || coalesce(', ' || v_first, '') || '!';
  v_place text := coalesce(nullif(p_payload ->> 'neighborhood', '') || ', ', '') || coalesce(p_payload ->> 'city', '');
  v_url text := rtrim(coalesce(nullif(p_site_url, ''), 'https://obra-ja-blue.vercel.app'), '/')
                || '/pedidos/' || coalesce(p_payload ->> 'request_id', '');
  v_line text;
  v_button text;
begin
  case p_kind
    when 'new_request' then
      subject := 'Pedido novo: ' || coalesce(p_payload ->> 'service', 'serviço') || ' em ' || coalesce(p_payload ->> 'city', 'sua região');
      v_line := 'Um cliente pediu orçamento para "' || coalesce(p_payload ->> 'title', '') || '" (' || coalesce(p_payload ->> 'service', '') || '), em ' || v_place || '.';
      v_button := 'Ver pedido e mandar proposta';
    when 'direct_request' then
      subject := 'Um cliente escolheu você: ' || coalesce(p_payload ->> 'service', 'serviço');
      v_line := 'Um cliente viu o seu perfil e pediu orçamento direto para você: "' || coalesce(p_payload ->> 'title', '') || '", em ' || v_place || '.';
      v_button := 'Ver pedido e mandar proposta';
    when 'new_proposal' then
      subject := 'Você recebeu uma proposta para "' || coalesce(p_payload ->> 'title', 'seu pedido') || '"';
      v_line := coalesce(nullif(p_payload ->> 'provider_name', ''), 'Um profissional') || ' mandou uma proposta para o seu pedido "' || coalesce(p_payload ->> 'title', '') || '".';
      v_button := 'Ver proposta';
    when 'proposal_accepted' then
      subject := 'Sua proposta foi aceita!';
      v_line := coalesce(nullif(p_payload ->> 'client_name', ''), 'O cliente') || ' aceitou a sua proposta para "' || coalesce(p_payload ->> 'title', '') || '". O telefone do cliente já aparece no pedido.';
      v_button := 'Ver contato do cliente';
    else
      return;
  end case;

  body_text := v_hello || E'\n\n' || v_line || E'\n\n' || v_button || ': ' || v_url
    || E'\n\n--\nObra Já · Vale do Itajaí\nVocê recebe este aviso porque tem conta no Obra Já.';

  html := '<!doctype html><html lang="pt-BR"><body style="margin:0;background:#fafafa;font-family:Arial,Helvetica,sans-serif;color:#18181b">'
    || '<div style="max-width:560px;margin:0 auto;padding:24px">'
    || '<p style="font-size:20px;font-weight:bold;margin:0 0 16px">' || public.html_escape(v_hello) || '</p>'
    || '<p style="font-size:18px;line-height:1.5;margin:0 0 24px">' || public.html_escape(v_line) || '</p>'
    || '<a href="' || public.html_escape(v_url) || '" style="display:inline-block;background:#0f766e;color:#ffffff;font-size:18px;font-weight:bold;text-decoration:none;padding:16px 24px;border-radius:12px">'
    || public.html_escape(v_button) || '</a>'
    || '<p style="font-size:16px;line-height:1.5;color:#3f3f46;margin:32px 0 0">Obra Já · Vale do Itajaí<br>Você recebe este aviso porque tem conta no Obra Já.</p>'
    || '</div></body></html>';
  return next;
end $$;

-- -----------------------------------------------------------------------------
-- Envio (Brevo via pg_net). Só roda dentro do Supabase.
-- -----------------------------------------------------------------------------

create function public.app_secret(p_name text) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  v text;
begin
  if to_regclass('vault.decrypted_secrets') is null then
    return null;
  end if;
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1 limit 1' into v using p_name;
  return nullif(trim(v), '');
end $$;

create function public.send_email_http(p_to text, p_name text, p_subject text, p_html text, p_text text)
returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_id bigint;
begin
  execute $q$
    select net.http_post(
      url := 'https://api.brevo.com/v3/smtp/email',
      headers := jsonb_build_object('api-key', $1, 'content-type', 'application/json', 'accept', 'application/json'),
      body := jsonb_build_object(
        'sender', jsonb_build_object('name', 'Obra Já', 'email', $2),
        'to', jsonb_build_array(jsonb_build_object('email', $3, 'name', $4)),
        'subject', $5, 'htmlContent', $6, 'textContent', $7
      )
    )
  $q$ into v_id
  using public.app_secret('brevo_api_key'), public.app_secret('email_from'), p_to, coalesce(nullif(p_name, ''), p_to), p_subject, p_html, p_text;
  return v_id;
end $$;

-- Confere as respostas da Brevo dos envios anteriores. Erro volta para a fila
-- (até 3 tentativas no total).
create function public.check_email_responses() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if to_regclass('net._http_response') is null then
    return;
  end if;
  execute $q$
    update public.notifications n
    set sent_at = case when r.status_code between 200 and 299 then n.sent_at else null end,
        last_error = case when r.status_code between 200 and 299 then null
                          else left(coalesce(r.status_code::text, '') || ' ' || coalesce(r.error_msg, r.content::text, ''), 1000) end,
        http_request_id = null
    from net._http_response r
    where n.http_request_id = r.id
  $q$;
end $$;

create function public.send_pending_emails(p_limit int default 20) returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_site text := public.app_secret('site_url');
  v_count int := 0;
  rec record;
  msg record;
begin
  perform public.check_email_responses();

  if public.app_secret('brevo_api_key') is null or public.app_secret('email_from') is null then
    return 0;
  end if;

  for rec in
    select n.id, n.kind, n.payload, pr.email, pr.full_name
    from public.notifications n
    join public.profiles pr on pr.id = n.user_id
    where n.channel = 'email' and n.sent_at is null and n.http_request_id is null and n.attempts < 3
    order by n.created_at
    limit least(greatest(coalesce(p_limit, 20), 1), 100)
    for update of n skip locked
  loop
    select * into msg from public.render_email(rec.kind, rec.payload, rec.full_name, v_site);
    if msg.subject is null or nullif(trim(rec.email), '') is null then
      update public.notifications set attempts = 3, last_error = 'sem texto ou sem e-mail' where id = rec.id;
      continue;
    end if;

    update public.notifications
    set attempts = attempts + 1,
        sent_at = now(),
        http_request_id = public.send_email_http(rec.email, rec.full_name, msg.subject, msg.html, msg.body_text)
    where id = rec.id;
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

-- Só o banco usa essas funções; o site não chama nenhuma delas.
revoke execute on function public.enqueue_email(uuid, text, jsonb) from public, anon, authenticated;
revoke execute on function public.request_summary(uuid) from public, anon, authenticated;
revoke execute on function public.app_secret(text) from public, anon, authenticated;
revoke execute on function public.send_email_http(text, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.check_email_responses() from public, anon, authenticated;
revoke execute on function public.send_pending_emails(int) from public, anon, authenticated;
revoke execute on function public.render_email(text, jsonb, text, text) from public, anon, authenticated;

-- Agendamento a cada minuto (só no Supabase, onde pg_cron e pg_net existem).
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron')
     and exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net with schema extensions;
    create extension if not exists pg_cron with schema pg_catalog;
    execute $q$select cron.schedule('enviar-avisos-email', '* * * * *', 'select public.send_pending_emails()')$q$;
  end if;
end $$;
