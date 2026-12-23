import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Icon } from "@/components/icons";
import { Loading, Page, PageHeader, SectionTitle } from "@/components/page";
import { SearchBox } from "@/components/search-box";
import { ServiceIcon } from "@/components/service-icon";
import { btnPrimary, btnSecondary, card, cardAction, cardGrid, cardLink, cardTitle, eyebrow } from "@/components/ui";
import { getCatalog } from "@/lib/data/catalog";
import { getSelectedCity } from "@/lib/data/city";
import { searchCatalog } from "@/lib/domain/search";

export const metadata: Metadata = { title: "Buscar serviço" };

export default function BuscarPage({ searchParams }: PageProps<"/buscar">) {
  return (
    <Page>
      <Suspense fallback={<Loading />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </Page>
  );
}

async function Results({ searchParams }: { searchParams: PageProps<"/buscar">["searchParams"] }) {
  const sp = await searchParams;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q)?.trim().slice(0, 100) ?? "";
  const [catalog, city] = await Promise.all([getCatalog(), getSelectedCity()]);

  const all = catalog.flatMap((c) =>
    c.specialties.flatMap((s) =>
      s.serviceTypes.map((t) => ({ slug: t.slug, name: t.name, specialtySlug: s.slug, specialtyName: s.name })),
    ),
  );
  const { services, specialtySlugs } = searchCatalog(q, all);
  const specialties = specialtySlugs
    .map((slug) => catalog.flatMap((c) => c.specialties).find((s) => s.slug === slug))
    .filter((s) => !!s);
  const cityParam = city ? `&cidade=${city.id}` : "";

  return (
    <>
      <PageHeader
        title={q ? `Resultados para “${q}”` : "O que você precisa?"}
        description={q ? undefined : "Escreva com suas palavras: “vazamento na pia”, “trocar tomada”, “pintar a sala”."}
      >
        <div className="mt-2 max-w-reading">
          <SearchBox defaultValue={q} />
        </div>
      </PageHeader>

      {q && services.length === 0 ? (
        <section className={`${card} flex flex-col gap-3`}>
          <h2 className={cardTitle}>Não encontramos esse serviço</h2>
          <p className="text-ink-soft">Tente outra palavra ou veja a lista completa de serviços.</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Link href="/solicitar" className={btnPrimary}>
              Ver todos os serviços
            </Link>
            <Link href="/profissionais" className={btnSecondary}>
              Ver profissionais
            </Link>
          </div>
        </section>
      ) : null}

      {services.length > 0 ? (
        <section className="flex flex-col gap-4" aria-labelledby="servicos">
          <SectionTitle id="servicos">Peça orçamento</SectionTitle>
          <ul className={cardGrid}>
            {services.map((s) => (
              <li key={s.slug}>
                <Link href={`/solicitar/${s.slug}`} className={cardLink}>
                  <span className="flex size-12 items-center justify-center rounded-full bg-brand-50 text-brand-800">
                    <ServiceIcon slug={s.specialtySlug} />
                  </span>
                  <span className={eyebrow}>{s.specialtyName}</span>
                  <span className={cardTitle}>{s.name}</span>
                  <span className={cardAction}>
                    Pedir orçamentos <Icon name="arrow-right" className="size-5" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {specialties.length > 0 ? (
        <section className="flex flex-col gap-4" aria-labelledby="profissionais">
          <SectionTitle id="profissionais">Ou escolha um profissional</SectionTitle>
          <ul className="flex flex-wrap gap-2">
            {specialties.map((s) => (
              <li key={s.slug}>
                <Link href={`/profissionais?servico=${s.slug}${cityParam}`} className={btnSecondary}>
                  <ServiceIcon slug={s.slug} className="size-6" />
                  {s.name}
                  {city ? ` em ${city.name}` : ""}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
