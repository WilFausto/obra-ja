-- =============================================================================
-- Configuração inicial do catálogo (NÃO são dados fictícios de usuários).
-- Cidades da região de lançamento e as categorias/questionários iniciais.
-- Tudo pode ser alterado depois pelo painel administrativo.
-- Coordenadas das cidades ficam vazias até serem preenchidas no admin; até lá
-- a correspondência usa a lista de cidades atendidas de cada prestador.
-- =============================================================================

insert into public.cities (name, state) values
  ('Itajaí', 'SC'), ('Navegantes', 'SC'), ('Balneário Camboriú', 'SC'), ('Camboriú', 'SC'),
  ('Itapema', 'SC'), ('Porto Belo', 'SC'), ('Bombinhas', 'SC'), ('Penha', 'SC'),
  ('Balneário Piçarras', 'SC'), ('Luiz Alves', 'SC'), ('Ilhota', 'SC'), ('Brusque', 'SC'),
  ('Gaspar', 'SC'), ('Blumenau', 'SC')
on conflict (name, state) do nothing;

-- Centro aproximado (lat/lon) de cada cidade.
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

do $seed$
declare
  catalog jsonb := $json$
  [
    {"slug": "construcao-civil", "name": "Construção civil", "specialties": [
      {"slug": "pedreiro", "name": "Pedreiro", "types": [
        {"slug": "pequenos-reparos-alvenaria", "name": "Pequenos reparos de alvenaria", "questions": [
          {"key": "servico", "label": "O que precisa ser feito?", "type": "multi_choice", "options": ["Rachadura ou trinca", "Reboco", "Muro", "Contrapiso", "Calçada", "Outro"]},
          {"key": "metragem", "label": "Qual a área aproximada?", "type": "number", "unit": "m²", "required": false, "min": 0, "max": 10000},
          {"key": "material_comprado", "label": "O material já foi comprado?", "type": "boolean"},
          {"key": "local_acessivel", "label": "O local está livre e acessível para o trabalho?", "type": "boolean"}
        ]},
        {"slug": "construcao-reforma", "name": "Construção ou reforma", "questions": [
          {"key": "tipo_obra", "label": "Qual o tipo de obra?", "type": "choice", "options": ["Construção nova", "Ampliação", "Reforma completa", "Reforma de um ambiente"]},
          {"key": "metragem", "label": "Qual a área aproximada da obra?", "type": "number", "unit": "m²", "min": 1, "max": 10000},
          {"key": "tem_projeto", "label": "Existe projeto ou planta?", "type": "boolean"},
          {"key": "fornece_material", "label": "Quem vai fornecer o material?", "type": "choice", "options": ["Eu (cliente)", "O profissional", "A combinar"]},
          {"key": "etapa", "label": "Em que etapa a obra está?", "type": "choice", "options": ["Ainda não começou", "Fundação", "Alvenaria", "Acabamento"]}
        ]}
      ]},
      {"slug": "azulejista", "name": "Azulejista", "types": [
        {"slug": "instalacao-revestimento", "name": "Instalação de revestimento", "questions": [
          {"key": "ambiente", "label": "Qual ambiente receberá o revestimento?", "type": "multi_choice", "options": ["Banheiro", "Cozinha", "Área de serviço", "Sala", "Quarto", "Área externa", "Outro"]},
          {"key": "metragem", "label": "Qual a metragem aproximada?", "type": "number", "unit": "m²", "min": 1, "max": 5000},
          {"key": "local_preparado", "label": "O local está preparado (contrapiso ou reboco pronto)?", "type": "boolean"},
          {"key": "revestimento_comprado", "label": "O revestimento já foi comprado?", "type": "boolean"},
          {"key": "remover_antigo", "label": "Será necessário remover o revestimento antigo?", "type": "boolean"},
          {"key": "tem_projeto", "label": "Existe projeto ou desenho técnico?", "type": "boolean", "required": false}
        ]}
      ]},
      {"slug": "pintor", "name": "Pintor", "types": [
        {"slug": "pintura", "name": "Pintura interna ou externa", "questions": [
          {"key": "local", "label": "Onde será a pintura?", "type": "choice", "options": ["Interna", "Externa", "Interna e externa"]},
          {"key": "comodos", "label": "Quantos cômodos ou fachadas?", "type": "number", "min": 1, "max": 100},
          {"key": "metragem", "label": "Qual a área aproximada de parede?", "type": "number", "unit": "m²", "required": false, "min": 1, "max": 20000},
          {"key": "precisa_massa", "label": "As paredes precisam de massa corrida ou reparos?", "type": "choice", "options": ["Sim", "Não", "Não sei"]},
          {"key": "tinta_comprada", "label": "A tinta já foi comprada?", "type": "boolean"}
        ]}
      ]}
    ]},
    {"slug": "eletrica-hidraulica", "name": "Elétrica e hidráulica", "specialties": [
      {"slug": "eletricista", "name": "Eletricista", "types": [
        {"slug": "instalacao-reparo-eletrico", "name": "Instalação ou reparo elétrico", "questions": [
          {"key": "servico", "label": "O que precisa ser feito?", "type": "multi_choice", "options": ["Tomadas ou interruptores", "Chuveiro", "Disjuntor desarmando", "Iluminação", "Quadro de distribuição", "Fiação nova", "Outro"]},
          {"key": "pontos", "label": "Quantos pontos (tomadas, luzes etc.)?", "type": "number", "required": false, "min": 1, "max": 500},
          {"key": "urgente", "label": "É uma emergência (falta de energia, cheiro de queimado)?", "type": "boolean"},
          {"key": "tipo_imovel", "label": "Tipo de imóvel", "type": "choice", "options": ["Casa", "Apartamento", "Comércio"]}
        ]}
      ]},
      {"slug": "encanador", "name": "Encanador", "types": [
        {"slug": "reparo-hidraulico", "name": "Vazamento ou reparo hidráulico", "questions": [
          {"key": "servico", "label": "Qual o problema?", "type": "multi_choice", "options": ["Vazamento", "Entupimento", "Torneira ou registro", "Caixa d'água", "Instalação nova", "Outro"]},
          {"key": "local", "label": "Onde fica o problema?", "type": "multi_choice", "options": ["Banheiro", "Cozinha", "Área de serviço", "Área externa", "Não sei"]},
          {"key": "urgente", "label": "Está vazando agora?", "type": "boolean"}
        ]}
      ]}
    ]},
    {"slug": "manutencao-montagem", "name": "Manutenção e montagem", "specialties": [
      {"slug": "montador-de-moveis", "name": "Montador de móveis", "types": [
        {"slug": "montagem-moveis", "name": "Montagem ou desmontagem de móveis", "questions": [
          {"key": "operacao", "label": "O que precisa?", "type": "choice", "options": ["Montagem", "Desmontagem", "Desmontagem e montagem"]},
          {"key": "moveis", "label": "Quais móveis?", "type": "text"},
          {"key": "quantidade", "label": "Quantos móveis?", "type": "number", "min": 1, "max": 200},
          {"key": "fixar_parede", "label": "Algum móvel precisa ser fixado na parede?", "type": "boolean"}
        ]}
      ]},
      {"slug": "tecnico-ar-condicionado", "name": "Técnico de ar-condicionado", "types": [
        {"slug": "instalacao-ar", "name": "Instalação de ar-condicionado", "questions": [
          {"key": "potencia", "label": "Qual a potência do aparelho?", "type": "choice", "options": ["9.000 BTUs", "12.000 BTUs", "18.000 BTUs", "24.000 BTUs ou mais", "Não sei"]},
          {"key": "quantidade", "label": "Quantos aparelhos?", "type": "number", "min": 1, "max": 50},
          {"key": "tem_infra", "label": "Já existe tubulação e ponto elétrico?", "type": "choice", "options": ["Sim", "Não", "Não sei"]},
          {"key": "andar", "label": "Em que andar fica a condensadora?", "type": "text", "required": false}
        ]},
        {"slug": "manutencao-ar", "name": "Limpeza ou manutenção de ar-condicionado", "questions": [
          {"key": "servico", "label": "O que precisa?", "type": "choice", "options": ["Limpeza preventiva", "Não gela", "Vazando água", "Barulho", "Outro"]},
          {"key": "quantidade", "label": "Quantos aparelhos?", "type": "number", "min": 1, "max": 50}
        ]}
      ]}
    ]}
  ]
  $json$::jsonb;
  c jsonb; s jsonb; t jsonb; q jsonb;
  v_cat uuid; v_spec uuid; v_type uuid; v_set uuid;
  ci int; si int; ti int; qi int;
begin
  for ci in 0 .. jsonb_array_length(catalog) - 1 loop
    c := catalog -> ci;
    insert into public.categories (slug, name, sort_order)
    values (c ->> 'slug', c ->> 'name', ci) returning id into v_cat;

    for si in 0 .. jsonb_array_length(c -> 'specialties') - 1 loop
      s := c -> 'specialties' -> si;
      insert into public.specialties (category_id, slug, name, sort_order)
      values (v_cat, s ->> 'slug', s ->> 'name', si) returning id into v_spec;

      for ti in 0 .. jsonb_array_length(s -> 'types') - 1 loop
        t := s -> 'types' -> ti;
        insert into public.service_types (specialty_id, slug, name, sort_order)
        values (v_spec, t ->> 'slug', t ->> 'name', ti) returning id into v_type;

        insert into public.question_sets (service_type_id, version, active)
        values (v_type, 1, true) returning id into v_set;

        for qi in 0 .. jsonb_array_length(t -> 'questions') - 1 loop
          q := t -> 'questions' -> qi;
          insert into public.questions
            (question_set_id, key, position, label, type, options, unit, min_value, max_value, required)
          values (
            v_set, q ->> 'key', qi, q ->> 'label', (q ->> 'type')::public.question_type,
            q -> 'options', q ->> 'unit', (q ->> 'min')::numeric, (q ->> 'max')::numeric,
            coalesce((q ->> 'required')::boolean, true)
          );
        end loop;
      end loop;
    end loop;
  end loop;
end
$seed$;
