-- =============================================================================
-- Criação atômica de solicitação + respostas do questionário.
-- "security invoker": roda com as permissões do usuário, então o RLS e os
-- gatilhos da tabela continuam valendo. Tudo acontece numa transação só.
-- =============================================================================
create function public.create_service_request(
  p_service_type_id uuid,
  p_title text,
  p_city_id uuid,
  p_answers jsonb,
  p_description text default null,
  p_neighborhood text default null,
  p_desired_start date default null,
  p_invited_provider_id uuid default null
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_set uuid;
  v_request uuid;
  v_unknown text;
  v_missing text;
begin
  if auth.uid() is null then
    raise exception 'É preciso entrar para publicar' using errcode = '42501';
  end if;
  if jsonb_typeof(p_answers) <> 'object' then
    raise exception 'Respostas inválidas' using errcode = '22023';
  end if;

  select qs.id into v_set
  from public.question_sets qs
  where qs.service_type_id = p_service_type_id and qs.active;
  if v_set is null then
    raise exception 'Serviço indisponível' using errcode = '22023';
  end if;

  select k into v_unknown
  from jsonb_object_keys(p_answers) as k
  where not exists (select 1 from public.questions q where q.question_set_id = v_set and q.key = k)
  limit 1;
  if v_unknown is not null then
    raise exception 'Pergunta desconhecida: %', v_unknown using errcode = '22023';
  end if;

  select q.key into v_missing
  from public.questions q
  where q.question_set_id = v_set and q.required
    and (not (p_answers ? q.key) or p_answers -> q.key = 'null'::jsonb)
  limit 1;
  if v_missing is not null then
    raise exception 'Pergunta obrigatória sem resposta: %', v_missing using errcode = '22023';
  end if;

  insert into public.service_requests
    (client_id, service_type_id, question_set_id, title, description, city_id, neighborhood,
     desired_start, invited_provider_id)
  values
    (auth.uid(), p_service_type_id, v_set, p_title, nullif(trim(p_description), ''), p_city_id,
     nullif(trim(p_neighborhood), ''), p_desired_start, p_invited_provider_id)
  returning id into v_request;

  insert into public.request_answers (request_id, question_id, value)
  select v_request, q.id, p_answers -> q.key
  from public.questions q
  where q.question_set_id = v_set and p_answers ? q.key and p_answers -> q.key <> 'null'::jsonb;

  return v_request;
end $$;

revoke execute on function public.create_service_request(uuid, text, uuid, jsonb, text, text, date, uuid) from anon, public;
grant execute on function public.create_service_request(uuid, text, uuid, jsonb, text, text, date, uuid) to authenticated;
