/**
 * Avisos por e-mail: fila criada pelos gatilhos, textos e proteção das funções.
 * O envio real (pg_net + Brevo) só existe no Supabase; aqui testamos o resto.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "./harness";

let t: TestDb;
const ids: Record<string, string> = {};

type Row = { user_id: string; kind: string; payload: Record<string, string>; sent_at: string | null };

async function cityId(name: string) {
  const rows = await t.admin<{ id: string }>("select id from public.cities where name = $1", [name]);
  return rows[0].id;
}

async function user(name: string, phone: string, email: string | null) {
  const id = await t.createUser(name, phone);
  await t.admin("update public.profiles set email = $2 where id = $1", [id, email]);
  return id;
}

async function provider(id: string, city: string) {
  await t.as(id, "select public.become_provider('pf', null, 'Reformas do Zé')");
  await t.as(
    id,
    "insert into public.provider_specialties (provider_id, specialty_id) select $1, id from public.specialties where slug = 'azulejista'",
    [id],
  );
  await t.as(id, "insert into public.provider_service_cities (provider_id, city_id) values ($1, $2)", [
    id,
    await cityId(city),
  ]);
}

async function publish(clientId: string, invited: string | null = null) {
  const rows = await t.as<{ id: string }>(
    clientId,
    `insert into public.service_requests
       (client_id, service_type_id, question_set_id, title, city_id, neighborhood, invited_provider_id)
     select $1, st.id, qs.id, 'Trocar piso <da> cozinha', $2, 'Centro', $3
     from public.service_types st
     join public.question_sets qs on qs.service_type_id = st.id and qs.active
     where st.slug = 'instalacao-revestimento'
     returning id`,
    [clientId, await cityId("Navegantes"), invited],
  );
  return rows[0].id;
}

async function queue(userId: string) {
  return t.admin<Row>(
    "select user_id, kind, payload, sent_at from public.notifications where channel = 'email' and user_id = $1 order by created_at",
    [userId],
  );
}

beforeAll(async () => {
  t = await createTestDb();
  ids.client = await user("Maria Souza", "+5547911110001", "maria@exemplo.com");
  ids.pro = await user("José Pereira", "+5547911110002", "jose@exemplo.com");
  ids.noEmail = await user("Sem Email", "+5547911110003", null);
  ids.invited = await user("Ana Lima", "+5547911110004", "ana@exemplo.com");
  await provider(ids.pro, "Navegantes");
  await provider(ids.noEmail, "Navegantes");
  await provider(ids.invited, "Itajaí");
}, 60_000);

describe("fila de avisos por e-mail", () => {
  let req: string;
  let proposal: string;

  it("avisa o profissional compatível quando chega um pedido", async () => {
    req = await publish(ids.client);
    const rows = await queue(ids.pro);
    expect(rows).toHaveLength(1);
    expect(rows[0].kind).toBe("new_request");
    expect(rows[0].payload).toMatchObject({ request_id: req, city: "Navegantes", neighborhood: "Centro" });
    expect(rows[0].sent_at).toBeNull();
  });

  it("não cria aviso para quem não tem e-mail", async () => {
    expect(await queue(ids.noEmail)).toHaveLength(0);
  });

  it("marca o convite direto com um aviso próprio", async () => {
    await publish(ids.client, ids.invited);
    const rows = await queue(ids.invited);
    expect(rows.map((r) => r.kind)).toEqual(["direct_request"]);
  });

  it("avisa o cliente quando chega uma proposta, com o nome do profissional", async () => {
    const rows = await t.as<{ id: string }>(
      ids.pro,
      `insert into public.proposals (request_id, provider_id, kind, amount_cents, estimated_days)
       values ($1, $2, 'fixed', 180000, 2) returning id`,
      [req, ids.pro],
    );
    proposal = rows[0].id;
    const forClient = await queue(ids.client);
    expect(forClient.map((r) => r.kind)).toEqual(["new_proposal"]);
    expect(forClient[0].payload.provider_name).toBe("José Pereira");
  });

  it("avisa o profissional quando a proposta é aceita, só com o primeiro nome do cliente", async () => {
    await t.as(ids.client, "select public.accept_proposal($1)", [proposal]);
    const rows = await queue(ids.pro);
    expect(rows.map((r) => r.kind)).toEqual(["new_request", "proposal_accepted"]);
    expect(rows[1].payload.client_name).toBe("Maria");
    expect(JSON.stringify(rows[1].payload)).not.toContain("+55");
  });

  it("ninguém de fora lê a fila de outra pessoa nem dispara o envio", async () => {
    const seen = await t.as(ids.pro, "select * from public.notifications where user_id = $1", [ids.client]);
    expect(seen).toHaveLength(0);
    await expect(t.as(ids.pro, "select public.send_pending_emails()")).rejects.toThrow(/permission/);
    await expect(t.as(null, "select * from public.render_email('new_request', '{}', '', '')")).rejects.toThrow(
      /permission/,
    );
  });

  it("sem a chave do provedor, nada é enviado e o aviso continua na fila", async () => {
    const sent = await t.admin<{ n: number }>("select public.send_pending_emails() as n");
    expect(sent[0].n).toBe(0);
    const rows = await queue(ids.client);
    expect(rows[0].sent_at).toBeNull();
  });
});

describe("textos dos e-mails", () => {
  const payload = {
    request_id: "11111111-1111-1111-1111-111111111111",
    title: "Trocar piso <da> cozinha",
    service: "Instalação de revestimento",
    city: "Navegantes",
    neighborhood: "Centro",
    provider_name: "Reformas do Zé",
    client_name: "Maria",
  };

  async function render(kind: string, name = "José Pereira") {
    const rows = await t.admin<{ subject: string; html: string; body_text: string }>(
      "select * from public.render_email($1, $2, $3, 'https://obra-ja-blue.vercel.app/')",
      [kind, payload, name],
    );
    return rows[0];
  }

  it("monta pedido novo com saudação, local e link do pedido", async () => {
    const m = await render("new_request");
    expect(m.subject).toBe("Pedido novo: Instalação de revestimento em Navegantes");
    expect(m.body_text).toContain("Olá, José!");
    expect(m.body_text).toContain("Centro, Navegantes");
    expect(m.body_text).toContain("https://obra-ja-blue.vercel.app/pedidos/11111111-1111-1111-1111-111111111111");
  });

  it("escapa o texto digitado pelo cliente no HTML", async () => {
    const m = await render("new_proposal", "Maria Souza");
    expect(m.html).toContain("Trocar piso &lt;da&gt; cozinha");
    expect(m.html).not.toContain("<da>");
    expect(m.subject).toContain("Trocar piso <da> cozinha");
  });

  it("tem texto para cada tipo de aviso", async () => {
    for (const kind of ["new_request", "direct_request", "new_proposal", "proposal_accepted"]) {
      const m = await render(kind);
      expect(m.subject.length).toBeGreaterThan(10);
      expect(m.html).toContain('lang="pt-BR"');
    }
    expect((await render("proposal_accepted")).body_text).toContain("Maria aceitou a sua proposta");
  });

  it("usa saudação neutra quando não sabe o nome", async () => {
    const m = await render("new_request", "");
    expect(m.body_text.startsWith("Olá!")).toBe(true);
  });
});
