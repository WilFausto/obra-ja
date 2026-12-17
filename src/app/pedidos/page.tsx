import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { btnPrimary, card } from "@/components/ui";
import { requireUser } from "@/lib/data/session";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Meus pedidos" };

const STATUS_LABEL: Record<string, string> = {
  open: "Recebendo propostas",
  hired: "Profissional escolhido",
  expired: "Encerrado",
  cancelled: "Cancelado",
};

export default function MeusPedidosPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8">
      <h1 className="text-2xl font-bold sm:text-3xl">Meus pedidos</h1>
      <Suspense fallback={<p className="text-zinc-500">Carregando…</p>}>
        <Lista />
      </Suspense>
    </main>
  );
}

const one = <T,>(v: T | T[] | null | undefined): T | undefined => (Array.isArray(v) ? v[0] : (v ?? undefined));

async function Lista() {
  const user = await requireUser("/pedidos");
  const supabase = await createClient();
  const { data: requests } = await supabase
    .from("service_requests")
    .select("id, title, status, created_at, service_types(name), cities(name), proposals(id, status)")
    .eq("client_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);

  if (!requests || requests.length === 0) {
    return (
      <section className={`${card} flex flex-col gap-3`}>
        <p className="text-zinc-600">Você ainda não fez nenhum pedido.</p>
        <Link href="/solicitar" className={`${btnPrimary} self-start`}>
          Pedir um serviço
        </Link>
      </section>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {requests.map((r) => {
        const active = (r.proposals ?? []).filter((p) => p.status === "sent" || p.status === "accepted").length;
        const [y, m, d] = r.created_at.slice(0, 10).split("-");
        return (
          <li key={r.id}>
            <Link href={`/pedidos/${r.id}`} className={`${card} flex flex-col gap-1 transition hover:border-teal-700`}>
              <span className="text-sm font-medium text-teal-700">{one(r.service_types)?.name}</span>
              <span className="text-lg font-semibold">{r.title}</span>
              <span className="text-sm text-zinc-600">
                {one(r.cities)?.name} · {`${d}/${m}/${y}`} · {STATUS_LABEL[r.status] ?? r.status}
                {r.status === "open" ? ` · ${active} ${active === 1 ? "proposta" : "propostas"}` : ""}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
