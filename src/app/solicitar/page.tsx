import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { HireModeTabs, Page, PageHeader, SectionTitle } from "@/components/page";
import { cardGrid, cardLink } from "@/components/ui";
import { getCatalog } from "@/lib/data/catalog";

export const metadata: Metadata = { title: "Qual serviço você precisa?" };

export default function SolicitarPage() {
  return (
    <Page>
      <PageHeader
        title="Qual serviço você precisa?"
        description="Escolha o serviço, responda algumas perguntas e receba orçamentos dos profissionais disponíveis da região."
      >
        <div className="mt-2">
          <HireModeTabs current="orcamentos" />
        </div>
      </PageHeader>
      <Suspense fallback={<p className="text-zinc-500">Carregando serviços…</p>}>
        <ServiceList />
      </Suspense>
    </Page>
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
          <SectionTitle id={`cat-${category.slug}`}>{category.name}</SectionTitle>
          <ul className={cardGrid}>
            {category.specialties.flatMap((specialty) =>
              specialty.serviceTypes.map((t) => (
                <li key={t.id}>
                  <Link href={`/solicitar/${t.slug}`} className={cardLink}>
                    <span className="text-sm font-medium text-teal-700">{specialty.name}</span>
                    <span className="text-lg font-semibold">{t.name}</span>
                    <span className="mt-auto pt-2 font-semibold text-teal-800">Pedir orçamentos →</span>
                  </Link>
                </li>
              )),
            )}
          </ul>
        </section>
      ))}
    </div>
  );
}
