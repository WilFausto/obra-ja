/**
 * Busca pública de profissionais e perfil público.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "./harness";

let t: TestDb;
const ids: Record<string, string> = {};

async function one<T>(sql: string, params: unknown[] = []) {
  return (await t.admin<T>(sql, params))[0];
}

async function setupProvider(
  userId: string,
  opts: { specialty: string; cities: string[]; availability?: "available" | "busy"; verified?: boolean },
) {
  await t.as(userId, "select public.become_provider('pf', null, 'Faço revestimento há 10 anos')");
  await t.admin(
    "insert into public.provider_specialties (provider_id, specialty_id) select $1, id from public.specialties where slug = $2",
    [userId, opts.specialty],
  );
  for (const c of opts.cities) {
    await t.admin(
      "insert into public.provider_service_cities (provider_id, city_id) select $1, id from public.cities where name = $2",
      [userId, c],
    );
  }
  await t.admin("update public.provider_profiles set availability = $2 where user_id = $1", [
    userId,
    opts.availability ?? "available",
  ]);
  if (opts.verified) {
    // O selo só muda pela equipe: simula um administrador logado.
    await t.db.exec("reset role;");
    await t.db.query("select set_config('request.jwt.claim.sub', $1, false)", [ids.staff]);
    await t.db.query("update public.provider_profiles set document_status = 'verified' where user_id = $1", [userId]);
  }
}

interface Row {
  provider_id: string;
  full_name: string;
  verified: boolean;
  availability: string;
  specialties: string[];
  total_count: string | number;
}

async function search(
  userId: string | null,
  opts: { specialty?: string; city?: string; onlyAvailable?: boolean; onlyVerified?: boolean } = {},
) {
  return t.as<Row>(
    userId,
    `select * from public.search_providers(
       (select id from public.specialties where slug = $1),
       (select id from public.cities where name = $2),
       $3, $4)`,
    [opts.specialty ?? null, opts.city ?? null, opts.onlyAvailable ?? false, opts.onlyVerified ?? false],
  );
}

beforeAll(async () => {
  t = await createTestDb();
  ids.client = await t.createUser("Cliente Teste", "+5547900000001");
  ids.staff = await t.createUser("Equipe", "+5547900000009");
  await t.admin("insert into public.user_roles (user_id, role) values ($1, 'admin')", [ids.staff]);
  ids.ana = await t.createUser("Ana Azulejos", "+5547900000002");
  ids.bruno = await t.createUser("Bruno Ocupado", "+5547900000003");
  ids.carla = await t.createUser("Carla Blumenau", "+5547900000004");
  ids.dario = await t.createUser("Dario Verificado", "+5547900000005");
  ids.edu = await t.createUser("Edu Pintor", "+5547900000006");
  ids.raio = await t.createUser("Raio Itajaí", "+5547900000007");

  await setupProvider(ids.ana, { specialty: "azulejista", cities: ["Navegantes", "Itajaí"] });
  await setupProvider(ids.bruno, { specialty: "azulejista", cities: ["Navegantes"], availability: "busy" });
  await setupProvider(ids.carla, { specialty: "azulejista", cities: ["Blumenau"] });
  await setupProvider(ids.dario, { specialty: "azulejista", cities: ["Navegantes"], verified: true });
  await setupProvider(ids.edu, { specialty: "pintor", cities: ["Navegantes"] });

  // Sem cidade cadastrada, mas atende um raio de 20 km a partir de Itajaí.
  await setupProvider(ids.raio, { specialty: "azulejista", cities: [] });
  await t.admin(
    "update public.provider_profiles set base_location = (select center from public.cities where name = 'Itajaí'), service_radius_km = 20 where user_id = $1",
    [ids.raio],
  );
}, 60_000);

describe("busca de profissionais", () => {
  it("visitante sem login filtra por especialidade e cidade", async () => {
    const rows = await search(null, { specialty: "azulejista", city: "Navegantes" });
    const names = rows.map((r) => r.full_name);
    expect(names).toEqual(expect.arrayContaining(["Ana Azulejos", "Bruno Ocupado", "Dario Verificado"]));
    expect(names).not.toContain("Carla Blumenau");
    expect(names).not.toContain("Edu Pintor");
    expect(Number(rows[0].total_count)).toBe(rows.length);
  });

  it("considera o raio de atendimento quando o profissional não lista cidades", async () => {
    const navegantes = await search(null, { specialty: "azulejista", city: "Navegantes" });
    expect(navegantes.map((r) => r.full_name)).toContain("Raio Itajaí");
    const blumenau = await search(null, { specialty: "azulejista", city: "Blumenau" });
    expect(blumenau.map((r) => r.full_name)).toEqual(["Carla Blumenau"]);
  });

  it("mostra disponíveis e verificados primeiro, e ocupados por último", async () => {
    const rows = await search(null, { specialty: "azulejista", city: "Navegantes" });
    expect(rows[0].full_name).toBe("Dario Verificado");
    expect(rows.at(-1)?.full_name).toBe("Bruno Ocupado");
  });

  it("filtra só disponíveis e só verificados", async () => {
    const available = await search(null, { specialty: "azulejista", city: "Navegantes", onlyAvailable: true });
    expect(available.map((r) => r.full_name)).not.toContain("Bruno Ocupado");
    const verified = await search(null, { city: "Navegantes", onlyVerified: true });
    expect(verified.map((r) => r.full_name)).toEqual(["Dario Verificado"]);
    expect(verified[0].verified).toBe(true);
  });

  it("não devolve telefone, e-mail nem documento", async () => {
    const rows = await t.as<Record<string, unknown>>(null, "select * from public.search_providers()");
    const columns = Object.keys(rows[0]);
    for (const secret of ["phone", "email", "document_number", "base_location"]) {
      expect(columns).not.toContain(secret);
    }
    expect(JSON.stringify(rows)).not.toContain("+55479");
  });

  it("esconde contas suspensas", async () => {
    await t.admin("update public.profiles set status = 'suspended' where id = $1", [ids.carla]);
    const rows = await search(null, { city: "Blumenau" });
    expect(rows).toHaveLength(0);
    const profile = await t.as<{ p: unknown }>(null, "select public.get_provider_public($1) as p", [ids.carla]);
    expect(profile[0].p).toBeNull();
    await t.admin("update public.profiles set status = 'active' where id = $1", [ids.carla]);
  });

  it("a função auxiliar de cidade não fica exposta", async () => {
    await expect(
      t.as(null, "select public.provider_serves_city($1, (select id from public.cities limit 1))", [ids.ana]),
    ).rejects.toThrow(/permission denied/);
  });
});

describe("perfil público", () => {
  interface Profile {
    full_name: string;
    verified: boolean;
    cities: string[];
    specialties: { name: string; service_types: { slug: string }[] }[];
    reviews: unknown[];
  }

  it("traz cidades, especialidades e os serviços que dá para pedir", async () => {
    const [{ p }] = await t.as<{ p: Profile }>(null, "select public.get_provider_public($1) as p", [ids.ana]);
    expect(p.full_name).toBe("Ana Azulejos");
    expect(p.cities).toEqual(["Itajaí", "Navegantes"]);
    expect(p.specialties[0].service_types.map((s) => s.slug)).toContain("instalacao-revestimento");
    expect(JSON.stringify(p)).not.toContain("+55479");
  });

  it("pedido de orçamento pelo perfil vai só para aquele profissional, mesmo ocupado", async () => {
    const [{ id }] = await t.as<{ id: string }>(
      ids.client,
      `select public.create_service_request(
         (select id from public.service_types where slug = 'instalacao-revestimento'),
         'Revestir banheiro', (select id from public.cities where name = 'Navegantes'),
         $2::jsonb, null, null, null, $1) as id`,
      [
        ids.bruno,
        JSON.stringify({
          ambiente: ["Banheiro"],
          metragem: 8,
          local_preparado: true,
          revestimento_comprado: false,
          remover_antigo: true,
        }),
      ],
    );
    const matches = await t.admin<{ provider_id: string }>(
      "select provider_id from public.request_matches where request_id = $1",
      [id],
    );
    expect(matches.map((m) => m.provider_id)).toEqual([ids.bruno]);
  });

  it("recusa convite para profissional de outra especialidade", async () => {
    await expect(
      t.as(
        ids.client,
        `insert into public.service_requests (client_id, service_type_id, question_set_id, title, city_id, invited_provider_id)
         select $1, st.id, qs.id, 'Revestir cozinha', (select id from public.cities where name = 'Navegantes'), $2
         from public.service_types st join public.question_sets qs on qs.service_type_id = st.id and qs.active
         where st.slug = 'instalacao-revestimento'`,
        [ids.client, ids.edu],
      ),
    ).rejects.toThrow(/não atende este serviço/);
  });

  it("só mostra avaliações já publicadas", async () => {
    const before = await one<{ n: number }>("select count(*)::int as n from public.reviews");
    expect(before.n).toBe(0);
    const [{ p }] = await t.as<{ p: Profile }>(null, "select public.get_provider_public($1) as p", [ids.dario]);
    expect(p.reviews).toEqual([]);
    expect(p.verified).toBe(true);
  });
});
