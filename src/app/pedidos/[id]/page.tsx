import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ClearDrafts } from "@/components/clear-drafts";
import { card } from "@/components/ui";
import { requireUser } from "@/lib/data/session";
import { describePrice, proposalSchema } from "@/lib/domain/proposal";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Seu pedido" };

const STATUS_LABEL: Record<string, string> = {
  open: "Recebendo propostas",
  hired: "Profissional escolhido",
  expired: "Encerrado sem contratação",
  cancelled: "Cancelado",
};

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

async function Pedido({ params }: { params: PageProps<"/pedidos/[id]">["params"] }) {
  const { id } = await params;
  await requireUser(`/pedidos/${id}`);
  const supabase = await createClient();

  const { data: request } = await supabase
    .from("service_requests")
    .select("id, title, description, status, neighborhood, desired_start, created_at, service_types(name), cities(name)")
    .eq("id", id)
    .maybeSingle();
  if (!request) notFound();

  const [{ data: answers }, { count: matched }, { data: proposals }] = await Promise.all([
    supabase.from("request_answers").select("value, questions(label, position, unit)").eq("request_id", id),
    supabase.from("request_matches").select("provider_id", { count: "exact", head: true }).eq("request_id", id),
    supabase
      .from("proposals")
      .select(
        "id, kind, amount_cents, amount_max_cents, includes_material, estimated_days, requires_visit, conditions, status, provider_profiles(rating_avg, rating_count, jobs_completed, profiles(full_name))",
      )
      .eq("request_id", id)
      .in("status", ["sent", "accepted"])
      .order("created_at"),
  ]);

  const one = <T,>(v: T | T[] | null | undefined): T | undefined => (Array.isArray(v) ? v[0] : (v ?? undefined));
  const serviceName = one(request.service_types)?.name ?? "";
  const cityName = one(request.cities)?.name ?? "";
  const sortedAnswers = [...(answers ?? [])]
    .map((a) => ({ value: a.value, q: one(a.questions) }))
    .filter((a) => a.q)
    .sort((a, b) => a.q!.position - b.q!.position);

  return (
    <>
      <ClearDrafts />
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium text-teal-700">{serviceName}</p>
        <h1 className="text-2xl font-bold sm:text-3xl">{request.title}</h1>
        <p className="text-zinc-600">
          {cityName}
          {request.neighborhood ? `, ${request.neighborhood}` : ""} · publicado em {formatDate(request.created_at)}
        </p>
        <p className="mt-2 inline-flex w-fit rounded-full bg-teal-50 px-3 py-1 text-sm font-semibold text-teal-800">
          {STATUS_LABEL[request.status] ?? request.status}
        </p>
      </div>

      <section className={card} aria-labelledby="propostas">
        <h2 id="propostas" className="text-lg font-semibold">
          Propostas
        </h2>
        {proposals && proposals.length > 0 ? (
          <ul className="mt-3 flex flex-col gap-3">
            {proposals.map((p) => {
              const provider = one(p.provider_profiles);
              const parsed = proposalSchema.safeParse({
                kind: p.kind,
                amountCents: p.amount_cents ?? undefined,
                amountMaxCents: p.amount_max_cents ?? undefined,
              });
              return (
                <li key={p.id} className="rounded-xl border border-zinc-200 p-4">
                  <p className="font-semibold">{one(provider?.profiles)?.full_name || "Profissional"}</p>
                  <p className="text-sm text-zinc-600">
                    {provider?.rating_count
                      ? `Nota ${Number(provider.rating_avg).toLocaleString("pt-BR")} (${provider.rating_count} avaliações)`
                      : "Ainda sem avaliações"}
                    {" · "}
                    {provider?.jobs_completed ?? 0} serviços concluídos
                  </p>
                  <p className="mt-2 text-xl font-bold">{parsed.success ? describePrice(parsed.data) : "—"}</p>
                  <p className="text-sm text-zinc-700">
                    {p.includes_material ? "Inclui material" : "Só mão de obra"}
                    {p.estimated_days ? ` · cerca de ${p.estimated_days} dia(s)` : ""}
                    {p.requires_visit ? " · precisa de visita técnica" : ""}
                  </p>
                  {p.conditions ? <p className="mt-2 text-sm text-zinc-600">{p.conditions}</p> : null}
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

      <section className={card} aria-labelledby="detalhes">
        <h2 id="detalhes" className="text-lg font-semibold">
          O que você informou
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

      <Link href="/solicitar" className="text-center text-teal-800 hover:underline">
        Pedir outro serviço
      </Link>
    </>
  );
}
