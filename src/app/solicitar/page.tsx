import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { card } from "@/components/ui";
import { getCatalog } from "@/lib/data/catalog";

export const metadata: Metadata = { title: "Qual serviço você precisa?" };

export default function SolicitarPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">Qual serviço você precisa?</h1>
        <p className="mt-1 text-zinc-600">Escolha o mais próximo. Na próxima tela você explica os detalhes.</p>
        <p className="mt-1 text-zinc-600">
          Prefere escolher quem vai fazer?{" "}
          <Link href="/profissionais" className="font-medium text-teal-800 underline">
            Veja os profissionais da região
          </Link>
          .
        </p>
      </div>
      <Suspense fallback={<p className="text-zinc-500">Carregando serviços…</p>}>
        <ServiceList />
      </Suspense>
    </main>
  );
}

async function ServiceList() {
  await connection(); // o catálogo vem do banco na hora do acesso (com cache), não no build
  const catalog = await getCatalog();

  if (catalog.length === 0) {
    return <p className="text-zinc-600">Nenhum serviço disponível no momento.</p>;
  }

  return (
    <div className="flex flex-col gap-8">
      {catalog.map((category) => (
        <section key={category.id} aria-labelledby={`cat-${category.slug}`} className="flex flex-col gap-3">
          <h2 id={`cat-${category.slug}`} className="text-lg font-semibold text-zinc-800">
            {category.name}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {category.specialties.map((specialty) => (
              <div key={specialty.id} className={card}>
                <h3 className="font-semibold">{specialty.name}</h3>
                <ul className="mt-2 flex flex-col">
                  {specialty.serviceTypes.map((t) => (
                    <li key={t.id}>
                      <Link
                        href={`/solicitar/${t.slug}`}
                        className="flex min-h-12 items-center justify-between rounded-lg px-2 text-teal-800 hover:bg-teal-50"
                      >
                        {t.name}
                        <span aria-hidden>→</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
