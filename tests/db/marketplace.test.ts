/**
 * Testes das regras críticas do banco: distribuição de pedidos, privacidade
 * de contatos, propostas, andamento e avaliações.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "./harness";

let t: TestDb;
const ids: Record<string, string> = {};

async function cityId(name: string) {
  const rows = await t.admin<{ id: string }>("select id from public.cities where name = $1", [name]);
  return rows[0].id;
}

async function setupProvider(
  userId: string,
  opts: { specialty: string; cities: string[]; availability?: "available" | "busy" },
) {
  await t.as(userId, "select public.become_provider('pf', null, 'Prestador de teste')");
  await t.as(
    userId,
    "insert into public.provider_specialties (provider_id, specialty_id) select $1, id from public.specialties where slug = $2",
    [userId, opts.specialty],
  );
  for (const c of opts.cities) {
    await t.as(userId, "insert into public.provider_service_cities (provider_id, city_id) values ($1, $2)", [
      userId,
      await cityId(c),
    ]);
  }
  if (opts.availability) {
    await t.as(userId, "update public.provider_profiles set availability = $2 where user_id = $1", [
      userId,
      opts.availability,
    ]);
  }
}

async function publishRequest(clientId: string, opts: { city: string; invited?: string; maxProposals?: number }) {
  const rows = await t.as<{ id: string }>(
    clientId,
    `insert into public.service_requests
       (client_id, service_type_id, question_set_id, title, city_id, invited_provider_id, max_proposals)
     select $1, st.id, qs.id, 'Revestimento do banheiro', $2, $3, $4
     from public.service_types st
     join public.question_sets qs on qs.service_type_id = st.id and qs.active
     where st.slug = 'instalacao-revestimento'
     returning id`,
    [clientId, await cityId(opts.city), opts.invited ?? null, opts.maxProposals ?? 5],
  );
  return rows[0].id;
}

async function sendProposal(providerId: string, requestId: string) {
  const rows = await t.as<{ id: string }>(
    providerId,
    `insert into public.proposals (request_id, provider_id, kind, amount_cents, estimated_days)
     values ($1, $2, 'fixed', 250000, 3) returning id`,
    [requestId, providerId],
  );
  return rows[0].id;
}

beforeAll(async () => {
  t = await createTestDb();
  ids.client = await t.createUser("Cliente Teste", "+5547900000001");
  ids.available = await t.createUser("Prestador Disponível", "+5547900000002");
  ids.busy = await t.createUser("Prestador Ocupado", "+5547900000003");
  ids.otherCity = await t.createUser("Prestador Outra Cidade", "+5547900000004");
  ids.second = await t.createUser("Segundo Prestador", "+5547900000005");

  await setupProvider(ids.available, { specialty: "azulejista", cities: ["Navegantes", "Itajaí"] });
  await setupProvider(ids.busy, { specialty: "azulejista", cities: ["Navegantes"], availability: "busy" });
  await setupProvider(ids.otherCity, { specialty: "azulejista", cities: ["Blumenau"] });
  await setupProvider(ids.second, { specialty: "azulejista", cities: ["Navegantes"] });
}, 60_000);

describe("contas e privacidade", () => {
  it("cria perfil e papel de cliente ao criar a conta", async () => {
    const roles = await t.admin<{ role: string }>("select role from public.user_roles where user_id = $1", [ids.client]);
    expect(roles.map((r) => r.role)).toEqual(["client"]);
  });

  it("não deixa ninguém ler telefone de outro usuário diretamente", async () => {
    await expect(t.as(ids.available, "select phone from public.profiles")).rejects.toThrow(/permission denied/);
    const names = await t.as<{ full_name: string }>(ids.available, "select full_name from public.profiles where id = $1", [
      ids.client,
    ]);
    expect(names[0].full_name).toBe("Cliente Teste");
  });

  it("permite ao usuário ler o próprio telefone pela função dedicada", async () => {
    const me = await t.as<{ phone: string }>(ids.client, "select phone from public.get_my_profile()");
    expect(me[0].phone).toBe("+5547900000001");
  });

  it("visitante anônimo vê o catálogo, mas não o documento do prestador", async () => {
    const cats = await t.as(null, "select slug from public.categories");
    expect(cats.length).toBeGreaterThan(0);
    await expect(t.as(null, "select document_number from public.provider_profiles")).rejects.toThrow(
      /permission denied/,
    );
  });

  it("prestador não consegue se dar selo de verificado", async () => {
    await expect(
      t.as(ids.available, "update public.provider_profiles set document_status = 'verified' where user_id = $1", [
        ids.available,
      ]),
    ).rejects.toThrow(/permission denied|equipe/);
    await t.as(ids.available, "insert into public.credentials (provider_id, kind, title, status) values ($1, 'certificate', 'NR-10', 'verified')", [
      ids.available,
    ]);
    const cred = await t.admin<{ status: string }>("select status from public.credentials where provider_id = $1", [
      ids.available,
    ]);
    expect(cred[0].status).toBe("pending");
  });
});

describe("distribuição de solicitações", () => {
  it("envia só para prestadores compatíveis, da cidade e disponíveis", async () => {
    const req = await publishRequest(ids.client, { city: "Navegantes" });
    const matches = await t.admin<{ provider_id: string }>(
      "select provider_id from public.request_matches where request_id = $1",
      [req],
    );
    const got = matches.map((m) => m.provider_id).sort();
    expect(got).toEqual([ids.available, ids.second].sort());
  });

  it("prestador que não recebeu o pedido não consegue vê-lo nem propor", async () => {
    const req = await publishRequest(ids.client, { city: "Navegantes" });
    const seen = await t.as(ids.otherCity, "select id from public.service_requests where id = $1", [req]);
    expect(seen).toHaveLength(0);
    await expect(sendProposal(ids.otherCity, req)).rejects.toThrow(/não recebeu/);
    const seenByMatched = await t.as(ids.available, "select id from public.service_requests where id = $1", [req]);
    expect(seenByMatched).toHaveLength(1);
  });

  it("convite direto vai somente ao prestador convidado", async () => {
    const req = await publishRequest(ids.client, { city: "Navegantes", invited: ids.second });
    const matches = await t.admin<{ provider_id: string }>(
      "select provider_id from public.request_matches where request_id = $1",
      [req],
    );
    expect(matches.map((m) => m.provider_id)).toEqual([ids.second]);
  });

  it("respeita o limite de propostas por solicitação", async () => {
    const req = await publishRequest(ids.client, { city: "Navegantes", maxProposals: 1 });
    await sendProposal(ids.available, req);
    await expect(sendProposal(ids.second, req)).rejects.toThrow(/Limite/);
  });

  it("rejeita proposta incoerente (estimativa sem valor máximo)", async () => {
    const req = await publishRequest(ids.client, { city: "Navegantes" });
    await expect(
      t.as(
        ids.available,
        "insert into public.proposals (request_id, provider_id, kind, amount_cents) values ($1, $2, 'estimate', 1000)",
        [req, ids.available],
      ),
    ).rejects.toThrow(/check constraint/);
  });
});

describe("contratação, andamento e avaliações", () => {
  let req: string;
  let job: string;

  it("só o cliente aceita, e as outras propostas são recusadas", async () => {
    req = await publishRequest(ids.client, { city: "Navegantes" });
    const p1 = await sendProposal(ids.available, req);
    const p2 = await sendProposal(ids.second, req);

    await expect(t.as(ids.available, "select public.accept_proposal($1)", [p1])).rejects.toThrow(/cliente/);

    const rows = await t.as<{ job: string }>(ids.client, "select public.accept_proposal($1) as job", [p1]);
    job = rows[0].job;

    const statuses = await t.admin<{ id: string; status: string }>(
      "select id, status from public.proposals where id in ($1, $2)",
      [p1, p2],
    );
    expect(Object.fromEntries(statuses.map((s) => [s.id, s.status]))).toEqual({ [p1]: "accepted", [p2]: "declined" });
    const r = await t.admin<{ status: string }>("select status from public.service_requests where id = $1", [req]);
    expect(r[0].status).toBe("hired");
  });

  it("libera o contato só para quem participa da contratação", async () => {
    const forProvider = await t.as<{ phone: string }>(ids.available, "select phone from public.get_counterpart_contact($1)", [
      job,
    ]);
    expect(forProvider[0].phone).toBe("+5547900000001");
    const forOutsider = await t.as(ids.second, "select phone from public.get_counterpart_contact($1)", [job]);
    expect(forOutsider).toHaveLength(0);
  });

  it("bloqueia avaliação antes da conclusão", async () => {
    await expect(
      t.as(ids.client, "insert into public.reviews (job_id, author_id, subject_id, direction, overall) values ($1, $2, $2, 'client_to_provider', 5)", [
        job,
        ids.client,
      ]),
    ).rejects.toThrow(/conclusão/);
  });

  it("segue a máquina de estados e recusa transições inválidas", async () => {
    await expect(t.as(ids.client, "select public.advance_job($1, 'mark_done')", [job])).rejects.toThrow(/não permitida/);
    await t.as(ids.available, "select public.advance_job($1, 'schedule')", [job]);
    await t.as(ids.available, "select public.advance_job($1, 'start')", [job]);
    await t.as(ids.available, "select public.advance_job($1, 'mark_done')", [job]);
    const done = await t.as<{ s: string }>(ids.client, "select public.advance_job($1, 'confirm_done') as s", [job]);
    expect(done[0].s).toBe("completed");
    const p = await t.admin<{ jobs_completed: number }>(
      "select jobs_completed from public.provider_profiles where user_id = $1",
      [ids.available],
    );
    expect(p[0].jobs_completed).toBe(1);
  });

  it("publica as duas avaliações juntas e atualiza a nota do prestador", async () => {
    await t.as(
      ids.client,
      "insert into public.reviews (job_id, author_id, subject_id, direction, overall) values ($1, $2, $2, 'client_to_provider', 4)",
      [job, ids.client],
    );
    const hidden = await t.as(ids.available, "select id from public.reviews where job_id = $1 and direction = 'client_to_provider'", [
      job,
    ]);
    expect(hidden).toHaveLength(0);

    await t.as(
      ids.available,
      "insert into public.reviews (job_id, author_id, subject_id, direction, overall) values ($1, $2, $2, 'provider_to_client', 5)",
      [job, ids.available],
    );
    const visible = await t.as(ids.available, "select id from public.reviews where job_id = $1", [job]);
    expect(visible).toHaveLength(2);

    const p = await t.admin<{ rating_avg: string; rating_count: number }>(
      "select rating_avg, rating_count from public.provider_profiles where user_id = $1",
      [ids.available],
    );
    expect(Number(p[0].rating_avg)).toBe(4);
    expect(p[0].rating_count).toBe(1);
  });

  it("não permite avaliar duas vezes a mesma contratação", async () => {
    await expect(
      t.as(ids.client, "insert into public.reviews (job_id, author_id, subject_id, direction, overall) values ($1, $2, $2, 'client_to_provider', 1)", [
        job,
        ids.client,
      ]),
    ).rejects.toThrow(/duplicate key/);
  });
});
