import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { Field } from "@/components/form";
import { Icon } from "@/components/icons";
import { ProviderCard } from "@/components/provider-card";
import { HireModeTabs, Loading, Page, PageHeader } from "@/components/page";
import {
  btnBlock,
  btnPrimary,
  btnSecondary,
  card,
  cardGrid,
  cardTitle,
  checkbox,
  checkRow,
  input,
} from "@/components/ui";
import { getCatalog, getCities } from "@/lib/data/catalog";
import { PAGE_SIZE, searchProviders } from "@/lib/data/providers";

export const metadata: Metadata = { title: "Encontre um profissional" };

type SearchParams = PageProps<"/profissionais">["searchParams"];

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default function ProfissionaisPage({ searchParams }: PageProps<"/profissionais">) {
  return (
    <Page>
      <PageHeader
        title="Encontre um profissional"
        description="Filtre por serviço e cidade, veja avaliações e peça orçamento direto para quem você preferir."
      >
        <HireModeTabs current="profissionais" />
      </PageHeader>
      <Suspense fallback={<Loading>Carregando profissionais…</Loading>}>
        <Search searchParams={searchParams} />
      </Suspense>
    </Page>
  );
}

async function Search({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const [catalog, cities] = await Promise.all([getCatalog(), getCities()]);
  const specialties = catalog.flatMap((c) => c.specialties);

  const servico = first(sp.servico);
  const cidade = first(sp.cidade);
  const onlyAvailable = first(sp.disponivel) === "1";
  const onlyVerified = first(sp.verificado) === "1";
  const page = Math.max(1, Number.parseInt(first(sp.pagina), 10) || 1);

  const specialty = specialties.find((s) => s.slug === servico);
  const city = cities.find((c) => c.id === cidade);

  const { items, total } = await searchProviders({
    specialtyId: specialty?.id,
    cityId: city?.id,
    onlyAvailable,
    onlyVerified,
    page,
  });
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const pageHref = (n: number) => {
    const q = new URLSearchParams();
    if (specialty) q.set("servico", specialty.slug);
    if (city) q.set("cidade", city.id);
    if (onlyAvailable) q.set("disponivel", "1");
    if (onlyVerified) q.set("verificado", "1");
    if (n > 1) q.set("pagina", String(n));
    const s = q.toString();
    return s ? `/profissionais?${s}` : "/profissionais";
  };

  return (
    <>
      <Form action="/profissionais" className={`${card} grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end`}>
        <Field id="servico" label="Serviço">
          <select id="servico" name="servico" defaultValue={specialty?.slug ?? ""} className={input}>
            <option value="">Todos</option>
            {catalog.map((c) => (
              <optgroup key={c.id} label={c.name}>
                {c.specialties.map((s) => (
                  <option key={s.id} value={s.slug}>
                    {s.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </Field>
        <Field id="cidade" label="Cidade">
          <select id="cidade" name="cidade" defaultValue={city?.id ?? ""} className={input}>
            <option value="">Todas</option>
            {cities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <div className="flex flex-wrap gap-x-8 sm:order-last sm:col-span-3">
          <label className={checkRow}>
            <input type="checkbox" name="disponivel" value="1" defaultChecked={onlyAvailable} className={checkbox} />
            Só quem está disponível
          </label>
          <label className={checkRow}>
            <input type="checkbox" name="verificado" value="1" defaultChecked={onlyVerified} className={checkbox} />
            Só verificados
          </label>
        </div>
        <button type="submit" className={btnPrimary}>
          <Icon name="search" className="size-5" />
          Buscar
        </button>
      </Form>

      <p className="font-semibold text-ink-soft" aria-live="polite">
        {total === 0
          ? "Nenhum profissional encontrado com esses filtros."
          : `${total} ${total === 1 ? "profissional encontrado" : "profissionais encontrados"}`}
        {specialty ? ` · ${specialty.name}` : ""}
        {city ? ` · ${city.name}` : ""}
      </p>

      {items.length > 0 ? (
        <ul className={cardGrid}>
          {items.map((p) => (
            <li key={p.id}>
              <ProviderCard p={p} />
            </li>
          ))}
        </ul>
      ) : (
        <section className={`${card} flex flex-col gap-3`}>
          <h2 className={cardTitle}>Ainda não temos profissionais aqui</h2>
          <p className="text-ink-soft">
            Estamos começando na região. Descreva o serviço e avisamos os profissionais assim que eles entrarem.
          </p>
          <Link href="/solicitar" className={`${btnPrimary} ${btnBlock}`}>
            Descrever o serviço e receber orçamentos
          </Link>
        </section>
      )}

      {pages > 1 ? (
        <nav className="grid grid-cols-2 items-center gap-3 sm:flex sm:justify-between" aria-label="Páginas">
          <span className="col-span-2 text-center text-ink-soft sm:order-2">
            Página {page} de {pages}
          </span>
          {page > 1 ? (
            <Link href={pageHref(page - 1)} className={`${btnSecondary} sm:order-1`}>
              <Icon name="arrow-left" className="size-5" />
              Anterior
            </Link>
          ) : (
            <span className="sm:order-1" />
          )}
          {page < pages ? (
            <Link href={pageHref(page + 1)} className={`${btnSecondary} sm:order-3`}>
              Próxima
              <Icon name="arrow-right" className="size-5" />
            </Link>
          ) : (
            <span className="sm:order-3" />
          )}
        </nav>
      ) : null}
    </>
  );
}
