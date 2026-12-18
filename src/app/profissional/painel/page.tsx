import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Loading, Page, PageHeader, SectionTitle } from "@/components/page";
import { Icon } from "@/components/icons";
import {
  badge,
  btnPrimary,
  btnSecondary,
  card,
  cardAction,
  cardGrid,
  cardLink,
  cardTitle,
  eyebrow,
  meta,
  textLink,
} from "@/components/ui";
import { requireUser } from "@/lib/data/session";
import { JOB_STATUS_LABEL, type JobStatus } from "@/lib/domain/job-status";
import { createClient } from "@/lib/supabase/server";
import { setAvailability } from "../actions";

export const metadata: Metadata = { title: "Painel do profissional" };

export default function PainelPage() {
  return (
    <Page>
      <Suspense fallback={<Loading>Carregando painel…</Loading>}>
        <Painel />
      </Suspense>
    </Page>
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
      <PageHeader
        eyebrow="Painel do profissional"
        title={`Olá${user.fullName ? `, ${user.fullName.split(" ")[0]}` : ""}!`}
        description={`${
          profile?.rating_count
            ? `Nota ${Number(profile.rating_avg).toLocaleString("pt-BR")} em ${profile.rating_count} avaliações`
            : "Ainda sem avaliações"
        } · ${profile?.jobs_completed ?? 0} serviços concluídos${profile?.document_status === "verified" ? " · Documento verificado" : ""}`}
      >
        <Link href="/profissional/cadastro" className={textLink}>
          <Icon name="user" className="size-5" />
          Editar meu perfil
        </Link>
      </PageHeader>

      <section
        className={`${card} flex flex-col gap-4 border-2 sm:flex-row sm:items-center sm:justify-between ${busy ? "border-warning-500" : "border-success-600"}`}
      >
        <div className="flex flex-col gap-2">
          <span className={busy ? badge.warning : badge.success}>
            <span aria-hidden className={`size-2.5 rounded-full ${busy ? "bg-warning-500" : "bg-success-600"}`} />
            {busy ? "Agenda cheia" : "Disponível"}
          </span>
          <h2 className={cardTitle}>{busy ? "Você está ocupado" : "Você está recebendo pedidos"}</h2>
          <p className="text-ink-soft">
            {busy
              ? "Novos pedidos não são enviados para você até você ficar disponível."
              : "Novos pedidos da sua especialidade e região chegam para você."}
          </p>
        </div>
        <form action={setAvailability}>
          <input type="hidden" name="availability" value={busy ? "available" : "busy"} />
          <button type="submit" className={`${busy ? btnPrimary : btnSecondary} w-full sm:w-auto`}>
            {busy ? "Voltar a receber pedidos" : "Estou ocupado"}
          </button>
        </form>
      </section>

      {jobs && jobs.length > 0 ? (
        <section className="flex flex-col gap-3" aria-labelledby="contratados">
          <SectionTitle id="contratados">Serviços contratados</SectionTitle>
          <ul className={cardGrid}>
            {jobs.map((j) => {
              const r = one(j.service_requests);
              return (
                <li key={j.id}>
                  <Link
                    href={`/pedidos/${j.request_id}`}
                    className={`${cardLink} border-2 border-brand-700`}
                  >
                    <span className={badge.brand}>{JOB_STATUS_LABEL[j.status as JobStatus] ?? j.status}</span>
                    <span className={cardTitle}>{r?.title}</span>
                    <span className={meta}>{one(r?.cities)?.name}</span>
                    <span className={cardAction}>
                      Ver contato do cliente <Icon name="arrow-right" className="size-5" />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <section className="flex flex-col gap-3" aria-labelledby="oportunidades">
        <SectionTitle id="oportunidades">Pedidos para você</SectionTitle>
        {open.length === 0 ? (
          <p className={`${card} text-ink-soft`}>
            Nenhum pedido aberto no momento. Quando um cliente da sua região pedir um serviço que você faz, ele aparece
            aqui.
          </p>
        ) : (
          <ul className={cardGrid}>
            {open.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/pedidos/${r.id}`}
                  className={cardLink}
                >
                  <span className="flex flex-wrap items-center justify-between gap-2">
                    <span className={eyebrow}>{one(r.service_types)?.name}</span>
                    {proposed.has(r.id) ? (
                      <span className={badge.neutral}>Proposta enviada</span>
                    ) : (
                      <span className={badge.brand}>Novo</span>
                    )}
                  </span>
                  <span className={cardTitle}>{r.title}</span>
                  <span className={`${meta} flex items-start gap-1.5`}>
                    <Icon name="map-pin" className="mt-0.5 size-5" />
                    {one(r.cities)?.name}
                    {r.neighborhood ? `, ${r.neighborhood}` : ""}
                  </span>
                  <span className={`${meta} flex items-start gap-1.5`}>
                    <Icon name="calendar" className="mt-0.5 size-5" />
                    Aberto até {formatDate(r.expires_at)}
                  </span>
                  <span className={cardAction}>
                    {proposed.has(r.id) ? "Ver minha proposta" : "Ver detalhes e enviar proposta"}
                    <Icon name="arrow-right" className="size-5" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

    </>
  );
}
