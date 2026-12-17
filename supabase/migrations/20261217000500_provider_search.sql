-- =============================================================================
-- Busca pública de profissionais e perfil público ("estilo iFood").
--
-- Decisão de 17/12/2026: os dois caminhos convivem. O pedido aberto continua
-- sendo a entrada principal; a busca deixa o cliente escolher um profissional
-- e pedir orçamento direto a ele (convite direto, já suportado pelo banco).
--
-- As funções são security definer porque a cidade/raio de atendimento usa
-- base_location, que não é exposta. Elas devolvem só dados públicos: nada de
-- telefone, e-mail, documento ou localização exata.
-- =============================================================================

-- Centro aproximado de cada cidade (faltava no seed). Usado no raio de
-- atendimento e na localização aproximada da solicitação.
update public.cities c
set center = extensions.st_setsrid(extensions.st_makepoint(v.lon, v.lat), 4326)::extensions.geography
from (values
  ('Itajaí', -26.9078, -48.6619), ('Navegantes', -26.8989, -48.6542),
  ('Balneário Camboriú', -26.9906, -48.6348), ('Camboriú', -27.0254, -48.6545),
  ('Itapema', -27.0896, -48.6110), ('Porto Belo', -27.1586, -48.5530),
  ('Bombinhas', -27.1382, -48.5146), ('Penha', -26.7696, -48.6459),
  ('Balneário Piçarras', -26.7639, -48.6717), ('Luiz Alves', -26.7151, -48.9322),
  ('Ilhota', -26.9023, -48.8251), ('Brusque', -27.0977, -48.9107),
  ('Gaspar', -26.9336, -48.9588), ('Blumenau', -26.9194, -49.0661)
) as v(name, lat, lon)
where c.name = v.name and c.state = 'SC' and c.center is null;

-- O profissional atende a cidade: está na lista de cidades ou dentro do raio.
create function public.provider_serves_city(p_provider_id uuid, p_city_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.provider_service_cities sc
    where sc.provider_id = p_provider_id and sc.city_id = p_city_id
  ) or exists (
    select 1
    from public.provider_profiles p
    join public.cities c on c.id = p_city_id
    where p.user_id = p_provider_id
      and p.base_location is not null and p.service_radius_km is not null and c.center is not null
      and extensions.st_dwithin(p.base_location, c.center, p.service_radius_km * 1000)
  );
$$;

create function public.search_providers(
  p_specialty_id uuid default null,
  p_city_id uuid default null,
  p_only_available boolean default false,
  p_only_verified boolean default false,
  p_limit int default 20,
  p_offset int default 0
) returns table (
  provider_id uuid,
  full_name text,
  business_name text,
  avatar_path text,
  bio text,
  availability public.provider_availability,
  availability_note text,
  verified boolean,
  rating_avg numeric,
  rating_count int,
  jobs_completed int,
  pricing_models public.pricing_model[],
  base_city text,
  specialties text[],
  total_count bigint
)
language sql stable security definer set search_path = '' as $$
  with listed as (
    select p.*, pr.full_name, pr.avatar_path
    from public.provider_profiles p
    join public.profiles pr on pr.id = p.user_id
    where pr.status = 'active' and pr.deleted_at is null
      and exists (select 1 from public.provider_specialties ps where ps.provider_id = p.user_id)
      and (p_specialty_id is null or exists (
        select 1 from public.provider_specialties ps
        where ps.provider_id = p.user_id and ps.specialty_id = p_specialty_id))
      and (p_city_id is null or public.provider_serves_city(p.user_id, p_city_id))
      and (not p_only_available or p.availability = 'available')
      and (not p_only_verified or p.document_status = 'verified')
  )
  select
    l.user_id,
    l.full_name,
    l.business_name,
    l.avatar_path,
    left(l.bio, 280),
    l.availability,
    l.availability_note,
    l.document_status = 'verified',
    l.rating_avg,
    l.rating_count,
    l.jobs_completed,
    l.pricing_models,
    c.name,
    array(
      select s.name from public.provider_specialties ps
      join public.specialties s on s.id = ps.specialty_id
      where ps.provider_id = l.user_id
      order by s.sort_order, s.name
    ),
    count(*) over ()
  from listed l
  left join public.cities c on c.id = l.base_city_id
  order by
    (l.availability = 'available') desc,
    (l.document_status = 'verified') desc,
    l.rating_avg desc nulls last,
    l.rating_count desc,
    l.jobs_completed desc,
    l.created_at desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50)
  offset greatest(coalesce(p_offset, 0), 0);
$$;

-- Perfil público completo, em um JSON só. Retorna null se o profissional não
-- existe ou está inativo.
create function public.get_provider_public(p_provider_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', p.user_id,
    'full_name', pr.full_name,
    'business_name', p.business_name,
    'avatar_path', pr.avatar_path,
    'bio', p.bio,
    'person_type', p.person_type,
    'availability', p.availability,
    'availability_note', p.availability_note,
    'verified', p.document_status = 'verified',
    'rating_avg', p.rating_avg,
    'rating_count', p.rating_count,
    'jobs_completed', p.jobs_completed,
    'pricing_models', to_jsonb(p.pricing_models),
    'member_since', p.created_at,
    'base_city', (select c.name from public.cities c where c.id = p.base_city_id),
    'cities', coalesce((
      select jsonb_agg(c.name order by c.name)
      from public.provider_service_cities sc join public.cities c on c.id = sc.city_id
      where sc.provider_id = p.user_id), '[]'::jsonb),
    'specialties', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id, 'name', s.name, 'years_experience', ps.years_experience,
        'service_types', coalesce((
          select jsonb_agg(jsonb_build_object('slug', st.slug, 'name', st.name) order by st.sort_order, st.name)
          from public.service_types st
          where st.specialty_id = s.id and st.active
            and exists (select 1 from public.question_sets qs where qs.service_type_id = st.id and qs.active)
        ), '[]'::jsonb)
      ) order by s.sort_order, s.name)
      from public.provider_specialties ps join public.specialties s on s.id = ps.specialty_id
      where ps.provider_id = p.user_id and s.active), '[]'::jsonb),
    'portfolio', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', pi.id, 'title', pi.title, 'description', pi.description,
        'media', coalesce((
          select jsonb_agg(jsonb_build_object('path', pm.storage_path, 'kind', pm.kind) order by pm.position)
          from public.portfolio_media pm where pm.item_id = pi.id), '[]'::jsonb)
      ) order by pi.created_at desc)
      from public.portfolio_items pi where pi.provider_id = p.user_id), '[]'::jsonb),
    -- Só avaliações publicadas e já visíveis; o autor aparece pelo primeiro nome.
    'reviews', coalesce((
      select jsonb_agg(r order by r.created_at desc)
      from (
        select rv.overall, rv.comment, rv.created_at,
               split_part(a.full_name, ' ', 1) as author_first_name
        from public.reviews rv
        join public.profiles a on a.id = rv.author_id
        where rv.subject_id = p.user_id
          and rv.direction = 'client_to_provider'
          and rv.status = 'published'
          and rv.visible_at <= now()
        order by rv.created_at desc
        limit 10
      ) r), '[]'::jsonb)
  )
  from public.provider_profiles p
  join public.profiles pr on pr.id = p.user_id
  where p.user_id = p_provider_id
    and pr.status = 'active' and pr.deleted_at is null;
$$;

revoke execute on function public.provider_serves_city(uuid, uuid) from anon, authenticated, public;
grant execute on function public.search_providers(uuid, uuid, boolean, boolean, int, int) to anon, authenticated;
grant execute on function public.get_provider_public(uuid) to anon, authenticated;
