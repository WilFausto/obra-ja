import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { btnPrimary, btnSecondary, card } from "@/components/ui";
import { requireUser } from "@/lib/data/session";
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

  const [{ data: profile }, { data: matches }] = await Promise.all([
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
  ]);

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
              <li key={r.id} className={card}>
                <p className="text-sm font-medium text-teal-700">{one(r.service_types)?.name}</p>
                <p className="text-lg font-semibold">{r.title}</p>
                <p className="text-sm text-zinc-600">
                  {one(r.cities)?.name}
                  {r.neighborhood ? `, ${r.neighborhood}` : ""} · aberto até {formatDate(r.expires_at)}
                </p>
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
