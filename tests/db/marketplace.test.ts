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

describe("criação de solicitação com respostas", () => {
  async function typeId() {
    const rows = await t.admin<{ id: string }>(
      "select id from public.service_types where slug = 'instalacao-revestimento'",
    );
    return rows[0].id;
  }
  const answers = {
    ambiente: ["Banheiro"],
    metragem: 8,
    local_preparado: true,
    revestimento_comprado: false,
    remover_antigo: true,
  };

  it("cria a solicitação e as respostas numa transação", async () => {
    const rows = await t.as<{ id: string }>(
      ids.client,
      "select public.create_service_request($1, 'Banheiro novo', $2, $3::jsonb, 'Detalhes', 'Centro') as id",
      [await typeId(), await cityId("Itajaí"), JSON.stringify(answers)],
    );
    const saved = await t.admin<{ n: number }>(
      "select count(*)::int as n from public.request_answers where request_id = $1",
      [rows[0].id],
    );
    expect(saved[0].n).toBe(5);
  });

  it("recusa pergunta obrigatória sem resposta e não deixa nada pela metade", async () => {
    const before = await t.admin<{ n: number }>("select count(*)::int as n from public.service_requests");
    const partial: Partial<typeof answers> = { ...answers };
    delete partial.metragem;
    await expect(
      t.as(ids.client, "select public.create_service_request($1, 'Banheiro novo', $2, $3::jsonb)", [
        await typeId(),
        await cityId("Itajaí"),
        JSON.stringify(partial),
      ]),
    ).rejects.toThrow(/obrigatória sem resposta: metragem/);
    const after = await t.admin<{ n: number }>("select count(*)::int as n from public.service_requests");
    expect(after[0].n).toBe(before[0].n);
  });

  it("recusa pergunta que não existe no questionário", async () => {
    await expect(
      t.as(ids.client, "select public.create_service_request($1, 'Banheiro novo', $2, $3::jsonb)", [
        await typeId(),
        await cityId("Itajaí"),
        JSON.stringify({ ...answers, inventada: 1 }),
      ]),
    ).rejects.toThrow(/desconhecida: inventada/);
  });

  it("visitante sem login não consegue publicar", async () => {
    await expect(
      t.as(null, "select public.create_service_request($1, 'Banheiro novo', $2, $3::jsonb)", [
        await typeId(),
        await cityId("Itajaí"),
        JSON.stringify(answers),
      ]),
    ).rejects.toThrow(/permission denied|entrar/);
  });
});

describe("cadastro do prestador", () => {
  it("salva perfil, especialidades, cidades e telefone de uma vez", async () => {
    const u = await t.createUser("Novo Profissional", "");
    const spec = await t.admin<{ id: string }>("select id from public.specialties where slug in ('pintor', 'eletricista')");
    await t.as(
      u,
      "select public.save_provider_profile('pj', 'Pinturas Silva', 'Bio', '{empreitada,diaria}', $1::uuid[], $2::uuid[], '(47) 99999-1234')",
      [spec.map((s) => s.id), [await cityId("Itajaí")]],
    );
    const p = await t.admin<{ person_type: string; pricing_models: string; phone: string }>(
      "select pp.person_type, pp.pricing_models::text, pr.phone from public.provider_profiles pp join public.profiles pr on pr.id = pp.user_id where pp.user_id = $1",
      [u],
    );
    expect(p[0]).toEqual({ person_type: "pj", pricing_models: "{empreitada,diaria}", phone: "+5547999991234" });

    // Editar removendo uma especialidade
    await t.as(
      u,
      "select public.save_provider_profile('pj', 'Pinturas Silva', 'Bio', '{empreitada}', $1::uuid[], $2::uuid[], '47999991234')",
      [[spec[0].id], [await cityId("Itajaí")]],
    );
    const specs = await t.admin<{ n: number }>(
      "select count(*)::int as n from public.provider_specialties where provider_id = $1",
      [u],
    );
    expect(specs[0].n).toBe(1);
    const roles = await t.admin<{ role: string }>("select role from public.user_roles where user_id = $1 order by role", [u]);
    expect(roles.map((r) => r.role)).toEqual(["client", "provider"]);
  });

  it("recusa telefone inválido sem salvar nada", async () => {
    const u = await t.createUser("Outro", "");
    const spec = await t.admin<{ id: string }>("select id from public.specialties where slug = 'pintor'");
    await expect(
      t.as(u, "select public.save_provider_profile('pf', null, null, '{orcamento}', $1::uuid[], $2::uuid[], '123')", [
        [spec[0].id],
        [await cityId("Itajaí")],
      ]),
    ).rejects.toThrow(/Telefone inválido/);
    const pp = await t.admin("select 1 from public.provider_profiles where user_id = $1", [u]);
    expect(pp).toHaveLength(0);
  });
});

describe("aceite com contato do cliente", () => {
  it("exige o WhatsApp de quem entrou só com e-mail e não aceita sem ele", async () => {
    const client = await t.createUser("", "");
    const req = await publishRequest(client, { city: "Navegantes" });
    const proposal = await sendProposal(ids.second, req);

    await expect(
      t.as(client, "select public.accept_proposal_with_contact($1)", [proposal]),
    ).rejects.toThrow(/WhatsApp/);
    await expect(
      t.as(client, "select public.accept_proposal_with_contact($1, 'Maria', '123')", [proposal]),
    ).rejects.toThrow(/Telefone inválido/);
    const still = await t.admin<{ status: string; name: string }>(
      `select p.status, pr.full_name as name from public.proposals p, public.profiles pr
       where p.id = $1 and pr.id = $2`,
      [proposal, client],
    );
    expect(still[0]).toEqual({ status: "sent", name: "" });

    const [{ job }] = await t.as<{ job: string }>(
      client,
      "select public.accept_proposal_with_contact($1, 'Maria Souza', '(47) 98888-7777') as job",
      [proposal],
    );
    const contact = await t.as<{ full_name: string; phone: string }>(
      ids.second,
      "select full_name, phone from public.get_counterpart_contact($1)",
      [job],
    );
    expect(contact[0]).toEqual({ full_name: "Maria Souza", phone: "+5547988887777" });
    const forClient = await t.as<{ phone: string }>(client, "select phone from public.get_counterpart_contact($1)", [job]);
    expect(forClient[0].phone).toBe("+5547900000005");
  });

  it("outra pessoa não consegue aceitar pela função nova", async () => {
    const req = await publishRequest(ids.client, { city: "Navegantes" });
    const proposal = await sendProposal(ids.available, req);
    await expect(
      t.as(ids.second, "select public.accept_proposal_with_contact($1, null, '47999990000')", [proposal]),
    ).rejects.toThrow(/cliente/);
  });
});
