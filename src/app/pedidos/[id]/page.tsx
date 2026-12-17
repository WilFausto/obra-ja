import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ClearDrafts } from "@/components/clear-drafts";
import { btnPrimary, btnSecondary, card } from "@/components/ui";
import { requireUser, type CurrentUser } from "@/lib/data/session";
import { JOB_STATUS_LABEL } from "@/lib/domain/job-status";
import { describePrice, proposalSchema } from "@/lib/domain/proposal";
import { createClient } from "@/lib/supabase/server";
import { AcceptButton } from "./accept-form";
import { declineRequest, withdrawProposal } from "./actions";
import { ProposalForm } from "./proposal-form";

export const metadata: Metadata = { title: "Pedido" };

const STATUS_LABEL: Record<string, string> = {
  open: "Recebendo propostas",
  hired: "Profissional escolhido",
  expired: "Encerrado sem contratação",
  cancelled: "Cancelado",
};

type Supabase = Awaited<ReturnType<typeof createClient>>;
const one = <T,>(v: T | T[] | null | undefined): T | undefined => (Array.isArray(v) ? v[0] : (v ?? undefined));

export default function PedidoPage({ params }: PageProps<"/pedidos/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8">
      <Suspense fallback={<p className="text-zinc-500">Carregando pedido…</p>}>
        <Pedido params={params} />
      </Suspense>
    </main>
  );
}

function formatAnswer(value: unknown, unit: string | null): string {
  if (typeof value === "boolean") return value ? "Sim" : "Não";
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "number") return unit ? `${value.toLocaleString("pt-BR")} ${unit}` : value.toLocaleString("pt-BR");
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return formatDate(value);
  return String(value);
}

function formatDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

function formatPhone(e164: string): string {
  const d = e164.replace(/^\+55/, "");
  return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
}

async function Pedido({ params }: { params: PageProps<"/pedidos/[id]">["params"] }) {
  const { id } = await params;
  const user = await requireUser(`/pedidos/${id}`);
  const supabase = await createClient();

  const { data: request } = await supabase
    .from("service_requests")
    .select(
      "id, client_id, title, description, status, neighborhood, desired_start, created_at, expires_at, service_types(name), cities(name)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!request) notFound();

  const isClient = request.client_id === user.id;
  const { data: answers } = await supabase
    .from("request_answers")
    .select("value, questions(label, position, unit)")
    .eq("request_id", id);

  const sortedAnswers = [...(answers ?? [])]
    .map((a) => ({ value: a.value, q: one(a.questions) }))
    .filter((a) => a.q)
    .sort((a, b) => a.q!.position - b.q!.position);

  return (
    <>
      {isClient ? <ClearDrafts /> : null}
      <div className="flex flex-col gap-1">
        {!isClient ? (
          <Link href="/profissional/painel" className="mb-2 text-sm text-teal-800 hover:underline">
            ← Voltar ao painel
          </Link>
        ) : null}
        <p className="text-sm font-medium text-teal-700">{one(request.service_types)?.name}</p>
        <h1 className="text-2xl font-bold sm:text-3xl">{request.title}</h1>
        <p className="text-zinc-600">
          {one(request.cities)?.name}
          {request.neighborhood ? `, ${request.neighborhood}` : ""} · publicado em {formatDate(request.created_at)}
        </p>
        <p className="mt-2 inline-flex w-fit rounded-full bg-teal-50 px-3 py-1 text-sm font-semibold text-teal-800">
          {STATUS_LABEL[request.status] ?? request.status}
        </p>
      </div>

      {isClient ? (
        <ClientSide supabase={supabase} requestId={id} status={request.status} />
      ) : (
        <ProviderSide supabase={supabase} user={user} requestId={id} status={request.status} />
      )}

      <section className={card} aria-labelledby="detalhes">
        <h2 id="detalhes" className="text-lg font-semibold">
          {isClient ? "O que você informou" : "O que o cliente precisa"}
        </h2>
        <dl className="mt-3 flex flex-col gap-3">
          {sortedAnswers.map((a) => (
            <div key={a.q!.label}>
              <dt className="text-sm text-zinc-500">{a.q!.label}</dt>
              <dd className="font-medium">{formatAnswer(a.value, a.q!.unit)}</dd>
            </div>
          ))}
          {request.desired_start ? (
            <div>
              <dt className="text-sm text-zinc-500">Início desejado</dt>
              <dd className="font-medium">{formatDate(request.desired_start)}</dd>
            </div>
          ) : null}
          {request.description ? (
            <div>
              <dt className="text-sm text-zinc-500">Mais informações</dt>
              <dd className="whitespace-pre-line">{request.description}</dd>
            </div>
          ) : null}
        </dl>
      </section>

      {isClient ? (
        <Link href="/pedidos" className="text-center text-teal-800 hover:underline">
          Ver todos os meus pedidos
        </Link>
      ) : null}
    </>
  );
}

/** Contato liberado depois do aceite (decisão de 14/12/2026). */
async function ContactCard({ supabase, jobId, status, who }: { supabase: Supabase; jobId: string; status: string; who: string }) {
  const { data } = await supabase.rpc("get_counterpart_contact", { p_job_id: jobId });
  const contact = one(data as { full_name: string; phone: string | null }[] | null);
  return (
    <section className={`${card} flex flex-col gap-3 border-teal-700`} aria-labelledby="contato">
      <h2 id="contato" className="text-lg font-semibold">
        Contratado! Agora é só combinar
      </h2>
      <p className="text-zinc-700">
        Situação: <strong>{JOB_STATUS_LABEL[status as keyof typeof JOB_STATUS_LABEL] ?? status}</strong>
      </p>
      {contact ? (
        <>
          <p className="text-zinc-700">
            {who}: <strong>{contact.full_name || "—"}</strong>
            {contact.phone ? ` · ${formatPhone(contact.phone)}` : ""}
          </p>
          {contact.phone ? (
            <a
              href={`https://wa.me/${contact.phone.replace(/\D/g, "")}`}
              target="_blank"
              rel="noopener noreferrer"
              className={`${btnPrimary} self-start`}
            >
              Chamar no WhatsApp
            </a>
          ) : null}
        </>
      ) : (
        <p className="text-zinc-600">O contato não está disponível.</p>
      )}
    </section>
  );
}

async function ClientSide({ supabase, requestId, status }: { supabase: Supabase; requestId: string; status: string }) {
  const [{ count: matched }, { data: proposals }, { data: job }, { data: me }] = await Promise.all([
    supabase.from("request_matches").select("provider_id", { count: "exact", head: true }).eq("request_id", requestId),
    supabase
      .from("proposals")
      .select(
        "id, provider_id, kind, amount_cents, amount_max_cents, includes_material, estimated_days, requires_visit, conditions, status, provider_profiles(business_name, rating_avg, rating_count, jobs_completed, document_status, profiles(full_name))",
      )
      .eq("request_id", requestId)
      .in("status", ["sent", "accepted"])
      .order("created_at"),
    supabase.from("jobs").select("id, status, proposal_id").eq("request_id", requestId).maybeSingle(),
    supabase.rpc("get_my_profile"),
  ]);
  const profile = one(me as { full_name: string; phone: string | null }[] | null);

  return (
    <>
      {job ? <ContactCard supabase={supabase} jobId={job.id} status={job.status} who="Profissional" /> : null}
      <section className={card} aria-labelledby="propostas">
        <h2 id="propostas" className="text-lg font-semibold">
          {job ? "Proposta escolhida" : `Propostas${proposals?.length ? ` (${proposals.length})` : ""}`}
        </h2>
        {proposals && proposals.length > 0 ? (
          <ul className="mt-3 flex flex-col gap-3">
            {proposals.map((p) => {
              const provider = one(p.provider_profiles);
              const name = provider?.business_name || one(provider?.profiles)?.full_name || "Profissional";
              const parsed = proposalSchema.safeParse({
                kind: p.kind,
                amountCents: p.amount_cents ?? undefined,
                amountMaxCents: p.amount_max_cents ?? undefined,
              });
              return (
                <li
                  key={p.id}
                  className={`flex flex-col gap-2 rounded-xl border p-4 ${p.status === "accepted" ? "border-teal-700 bg-teal-50/40" : "border-zinc-200"}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <Link href={`/profissionais/${p.provider_id}`} className="font-semibold text-teal-900 hover:underline">
                      {name}
                    </Link>
                    {provider?.document_status === "verified" ? (
                      <span className="text-sm font-medium text-teal-800">✓ Verificado</span>
                    ) : null}
                  </div>
                  <p className="text-sm text-zinc-600">
                    {provider?.rating_count
                      ? `★ ${Number(provider.rating_avg).toLocaleString("pt-BR")} (${provider.rating_count} avaliações)`
                      : "Novo na plataforma"}
                    {" · "}
                    {provider?.jobs_completed ?? 0} serviços feitos
                  </p>
                  <p className="text-xl font-bold">{parsed.success ? describePrice(parsed.data) : "—"}</p>
                  <p className="text-sm text-zinc-700">
                    {p.includes_material ? "Inclui material" : "Só mão de obra"}
                    {p.estimated_days ? ` · cerca de ${p.estimated_days} dia(s)` : ""}
                    {p.requires_visit ? " · precisa de visita técnica" : ""}
                  </p>
                  {p.conditions ? <p className="whitespace-pre-line text-sm text-zinc-600">{p.conditions}</p> : null}
                  {status === "open" && p.status === "sent" ? (
                    <AcceptButton
                      requestId={requestId}
                      proposalId={p.id}
                      providerName={name}
                      needsName={!profile?.full_name}
                      needsPhone={!profile?.phone}
                    />
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-2 text-zinc-600">
            {matched
              ? `Seu pedido foi enviado para ${matched} profissional(is) da região. As propostas aparecem aqui assim que chegarem.`
              : "Ainda não há profissionais disponíveis para este serviço na sua cidade. Seu pedido fica aberto e novos profissionais podem recebê-lo."}
          </p>
        )}
      </section>
    </>
  );
}

async function ProviderSide({
  supabase,
  user,
  requestId,
  status,
}: {
  supabase: Supabase;
  user: CurrentUser;
  requestId: string;
  status: string;
}) {
  const [{ data: match }, { data: mine }, { data: job }] = await Promise.all([
    supabase
      .from("request_matches")
      .select("declined_at, viewed_at")
      .eq("request_id", requestId)
      .eq("provider_id", user.id)
      .maybeSingle(),
    supabase
      .from("proposals")
      .select("id, kind, amount_cents, amount_max_cents, includes_material, estimated_days, conditions, status")
      .eq("request_id", requestId)
      .eq("provider_id", user.id)
      .in("status", ["sent", "accepted", "declined"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase.from("jobs").select("id, status").eq("request_id", requestId).eq("provider_id", user.id).maybeSingle(),
  ]);

  // Marca como visto (para métricas e para o cliente saber que alguém olhou).
  if (match && !match.viewed_at) {
    await supabase
      .from("request_matches")
      .update({ viewed_at: new Date().toISOString() })
      .eq("request_id", requestId)
      .eq("provider_id", user.id);
  }

  if (job) return <ContactCard supabase={supabase} jobId={job.id} status={job.status} who="Cliente" />;

  if (mine) {
    const parsed = proposalSchema.safeParse({
      kind: mine.kind,
      amountCents: mine.amount_cents ?? undefined,
      amountMaxCents: mine.amount_max_cents ?? undefined,
    });
    return (
      <section className={`${card} flex flex-col gap-2`} aria-labelledby="minha-proposta">
        <h2 id="minha-proposta" className="text-lg font-semibold">
          {mine.status === "declined" ? "O cliente escolheu outra proposta" : "Sua proposta foi enviada"}
        </h2>
        <p className="text-xl font-bold">{parsed.success ? describePrice(parsed.data) : "—"}</p>
        <p className="text-sm text-zinc-700">
          {mine.includes_material ? "Inclui material" : "Só mão de obra"}
          {mine.estimated_days ? ` · cerca de ${mine.estimated_days} dia(s)` : ""}
        </p>
        {mine.conditions ? <p className="whitespace-pre-line text-sm text-zinc-600">{mine.conditions}</p> : null}
        {mine.status === "sent" ? (
          <>
            <p className="text-zinc-600">Quando o cliente escolher, o contato dele aparece aqui.</p>
            <form action={withdrawProposal}>
              <input type="hidden" name="requestId" value={requestId} />
              <input type="hidden" name="proposalId" value={mine.id} />
              <button type="submit" className={btnSecondary}>
                Retirar proposta
              </button>
            </form>
          </>
        ) : null}
      </section>
    );
  }

  if (status !== "open" || match?.declined_at) {
    return (
      <p className={`${card} text-zinc-600`}>
        {match?.declined_at ? "Você marcou que não tem interesse neste pedido." : "Este pedido não está mais recebendo propostas."}
      </p>
    );
  }

  return (
    <section className={`${card} flex flex-col gap-4`} aria-labelledby="enviar">
      <div>
        <h2 id="enviar" className="text-lg font-semibold">
          Enviar proposta
        </h2>
        <p className="text-zinc-600">Leia os detalhes abaixo antes de definir o preço.</p>
      </div>
      <ProposalForm requestId={requestId} />
      <form action={declineRequest} className="border-t border-zinc-100 pt-4">
        <input type="hidden" name="requestId" value={requestId} />
        <button type="submit" className="text-zinc-600 underline hover:text-zinc-900">
          Não tenho interesse neste pedido
        </button>
      </form>
    </section>
  );
}
