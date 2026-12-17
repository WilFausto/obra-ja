-- =============================================================================
-- Aceite de proposta com contato do cliente.
--
-- O login é por e-mail, então o cliente pode ainda não ter telefone nem nome.
-- Como o contato só é liberado depois do aceite (decisão de 14/12/2026), o
-- profissional precisa receber o WhatsApp do cliente nesse momento. Tudo numa
-- transação: se o telefone for inválido, a proposta não é aceita.
-- =============================================================================
create function public.accept_proposal_with_contact(
  p_proposal_id uuid,
  p_full_name text default null,
  p_phone text default null
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_phone text;
begin
  if nullif(trim(coalesce(p_full_name, '')), '') is not null then
    if char_length(trim(p_full_name)) > 120 then
      raise exception 'Nome muito longo' using errcode = '22023';
    end if;
    update public.profiles set full_name = trim(p_full_name) where id = auth.uid();
  end if;

  if nullif(trim(coalesce(p_phone, '')), '') is not null then
    perform public.set_my_phone(p_phone);
  end if;

  select phone into v_phone from public.get_my_profile();
  if nullif(v_phone, '') is null then
    raise exception 'Informe seu WhatsApp para o profissional entrar em contato' using errcode = '22023';
  end if;

  return public.accept_proposal(p_proposal_id);
end $$;

revoke execute on function public.accept_proposal_with_contact(uuid, text, text) from anon, public;
grant execute on function public.accept_proposal_with_contact(uuid, text, text) to authenticated;
