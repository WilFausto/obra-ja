import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { btnPrimary, btnSecondary, card } from "@/components/ui";
import { requireUser } from "@/lib/data/session";
import { JOB_STATUS_LABEL, type JobStatus } from "@/lib/domain/job-status";
import { createClient } from "@/lib/supabase/server";
import { setAvailability } from "../actions";

export const metadata: Metadata = { title: "Painel do profissional" };

export default function PainelPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <Suspense fallback={<p className="text-zinc-500">Carregando painel…</p>}>
        <Painel />
      </Suspense>
    </main>
  );
}

function formatDate(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

async function Painel() {
  const user = await requireUser("/profissional/painel", "profissional");
  if (!user.isProvider) redirect("/profissional/cadastro");
  const supabase = await createClient();

  const [{ data: profile }, { data: matches }, { data: myProposals }, { data: jobs }] = await Promise.all([
    supabase
      .from("provider_profiles")
      .select("availability, rating_avg, rating_count, jobs_completed, document_status")
      .eq("user_id", user.id)
      .single(),
    supabase
      .from("request_matches")
      .select(
        "notified_at, service_requests(id, title, status, neighborhood, expires_at, service_types(name), cities(name))",
      )
      .eq("provider_id", user.id)
      .is("declined_at", null)
      .order("notified_at", { ascending: false })
      .limit(50),
    supabase.from("proposals").select("request_id, status").eq("provider_id", user.id).in("status", ["sent", "accepted"]),
    supabase
      .from("jobs")
      .select("id, status, request_id, service_requests(title, cities(name))")
      .eq("provider_id", user.id)
      .not("status", "in", "(completed,cancelled)")
      .order("created_at", { ascending: false }),
  ]);
  const proposed = new Set((myProposals ?? []).map((p) => p.request_id));

  const one = <T,>(v: T | T[] | null | undefined): T | undefined => (Array.isArray(v) ? v[0] : (v ?? undefined));
  const busy = profile?.availability === "busy";
  const open = (matches ?? [])
    .map((m) => one(m.service_requests))
    .filter((r): r is NonNullable<typeof r> => !!r && r.status === "open");

  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold sm:text-3xl">Olá{user.fullName ? `, ${user.fullName.split(" ")[0]}` : ""}!</h1>
        <p className="text-zinc-600">
          {profile?.rating_count
            ? `Nota ${Number(profile.rating_avg).toLocaleString("pt-BR")} em ${profile.rating_count} avaliações`
            : "Ainda sem avaliações"}
          {" · "}
          {profile?.jobs_completed ?? 0} serviços concluídos
          {profile?.document_status === "verified" ? " · Documento verificado" : ""}
        </p>
      </div>

      <section className={`${card} flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`}>
        <div>
          <h2 className="text-lg font-semibold">
            {busy ? "Você está ocupado" : "Você está recebendo pedidos"}
          </h2>
          <p className="text-zinc-600">
            {busy
              ? "Novos pedidos não são enviados para você até você ficar disponível."
              : "Novos pedidos da sua especialidade e região chegam para você."}
          </p>
        </div>
        <form action={setAvailability}>
          <input type="hidden" name="availability" value={busy ? "available" : "busy"} />
          <button type="submit" className={busy ? btnPrimary : btnSecondary}>
            {busy ? "Voltar a receber pedidos" : "Estou ocupado"}
          </button>
        </form>
      </section>

      {jobs && jobs.length > 0 ? (
        <section className="flex flex-col gap-3" aria-labelledby="contratados">
          <h2 id="contratados" className="text-xl font-semibold">
            Serviços contratados
          </h2>
          <ul className="flex flex-col gap-3">
            {jobs.map((j) => {
              const r = one(j.service_requests);
              return (
                <li key={j.id}>
                  <Link
                    href={`/pedidos/${j.request_id}`}
                    className={`${card} flex flex-col gap-1 border-teal-700 transition hover:bg-teal-50`}
                  >
                    <span className="text-lg font-semibold">{r?.title}</span>
                    <span className="text-sm text-zinc-600">
                      {one(r?.cities)?.name} · {JOB_STATUS_LABEL[j.status as JobStatus] ?? j.status}
                    </span>
                    <span className="mt-1 font-semibold text-teal-800">Ver contato do cliente →</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <section className="flex flex-col gap-3" aria-labelledby="oportunidades">
        <h2 id="oportunidades" className="text-xl font-semibold">
          Pedidos para você
        </h2>
        {open.length === 0 ? (
          <p className={`${card} text-zinc-600`}>
            Nenhum pedido aberto no momento. Quando um cliente da sua região pedir um serviço que você faz, ele aparece
            aqui.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {open.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/pedidos/${r.id}`}
                  className={`${card} flex flex-col gap-1 transition hover:border-teal-700 focus-visible:outline-2 focus-visible:outline-teal-700`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-teal-700">{one(r.service_types)?.name}</span>
                    {proposed.has(r.id) ? (
                      <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-sm text-zinc-700">Proposta enviada</span>
                    ) : (
                      <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-sm font-medium text-teal-800">Novo</span>
                    )}
                  </span>
                  <span className="text-lg font-semibold">{r.title}</span>
                  <span className="text-sm text-zinc-600">
                    {one(r.cities)?.name}
                    {r.neighborhood ? `, ${r.neighborhood}` : ""} · aberto até {formatDate(r.expires_at)}
                  </span>
                  <span className="mt-1 font-semibold text-teal-800">
                    {proposed.has(r.id) ? "Ver minha proposta →" : "Ver detalhes e enviar proposta →"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Link href="/profissional/cadastro" className="text-center text-teal-800 hover:underline">
        Editar meu perfil
      </Link>
    </>
  );
}
