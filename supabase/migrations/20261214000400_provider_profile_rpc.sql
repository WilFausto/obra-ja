-- =============================================================================
-- Telefone de contato e cadastro do prestador.
-- =============================================================================

-- O telefone é coluna privada (sem UPDATE direto); só muda por aqui.
create function public.set_my_phone(p_phone text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_digits text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
begin
  if auth.uid() is null then
    raise exception 'É preciso entrar' using errcode = '42501';
  end if;
  -- Aceita DDD + número (10 ou 11 dígitos), com ou sem o 55 na frente.
  if v_digits ~ '^55\d{10,11}$' then
    v_digits := substr(v_digits, 3);
  end if;
  if v_digits !~ '^[1-9]{2}9?\d{8}$' then
    raise exception 'Telefone inválido' using errcode = '22023';
  end if;
  update public.profiles set phone = '+55' || v_digits where id = auth.uid();
end $$;

revoke execute on function public.set_my_phone(text) from anon, public;
grant execute on function public.set_my_phone(text) to authenticated;

-- Cria ou atualiza o perfil de prestador de uma vez (transação única).
create function public.save_provider_profile(
  p_person_type public.person_type,
  p_business_name text,
  p_bio text,
  p_pricing_models public.pricing_model[],
  p_specialty_ids uuid[],
  p_city_ids uuid[],
  p_phone text
) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if coalesce(array_length(p_specialty_ids, 1), 0) = 0 then
    raise exception 'Escolha pelo menos uma especialidade' using errcode = '22023';
  end if;
  if coalesce(array_length(p_city_ids, 1), 0) = 0 then
    raise exception 'Escolha pelo menos uma cidade' using errcode = '22023';
  end if;
  if coalesce(array_length(p_pricing_models, 1), 0) = 0 then
    raise exception 'Escolha pelo menos uma forma de cobrança' using errcode = '22023';
  end if;

  perform public.become_provider(p_person_type, nullif(trim(p_business_name), ''), nullif(trim(p_bio), ''));
  perform public.set_my_phone(p_phone);

  update public.provider_profiles set
    person_type = p_person_type,
    business_name = nullif(trim(p_business_name), ''),
    bio = nullif(trim(p_bio), ''),
    pricing_models = p_pricing_models
  where user_id = auth.uid();

  delete from public.provider_specialties
  where provider_id = auth.uid() and specialty_id <> all (p_specialty_ids);
  insert into public.provider_specialties (provider_id, specialty_id)
  select auth.uid(), s from unnest(p_specialty_ids) as s
  on conflict do nothing;

  delete from public.provider_service_cities
  where provider_id = auth.uid() and city_id <> all (p_city_ids);
  insert into public.provider_service_cities (provider_id, city_id)
  select auth.uid(), c from unnest(p_city_ids) as c
  on conflict do nothing;
end $$;

revoke execute on function public.save_provider_profile(public.person_type, text, text, public.pricing_model[], uuid[], uuid[], text) from anon, public;
grant execute on function public.save_provider_profile(public.person_type, text, text, public.pricing_model[], uuid[], uuid[], text) to authenticated;
