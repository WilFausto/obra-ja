import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { AvailabilityBadge, formatRating, VerifiedBadge } from "@/components/provider-badges";
import { btnPrimary, btnSecondary, card, input, label } from "@/components/ui";
import { getCatalog, getCities } from "@/lib/data/catalog";
import { PAGE_SIZE, searchProviders } from "@/lib/data/providers";
import { PRICING_MODELS } from "@/lib/domain/provider";

export const metadata: Metadata = { title: "Encontre um profissional" };

type SearchParams = PageProps<"/profissionais">["searchParams"];

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default function ProfissionaisPage({ searchParams }: PageProps<"/profissionais">) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">Encontre um profissional</h1>
        <p className="mt-1 text-zinc-600">
          Escolha o serviço e a cidade. Veja avaliações e peça um orçamento direto para quem você preferir.
        </p>
      </div>
      <Suspense fallback={<p className="text-zinc-500">Carregando profissionais…</p>}>
        <Search searchParams={searchParams} />
      </Suspense>
    </main>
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
        <div>
          <label htmlFor="servico" className={label}>
            Serviço
          </label>
          <select id="servico" name="servico" defaultValue={specialty?.slug ?? ""} className={`${input} mt-1`}>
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
        </div>
        <div>
          <label htmlFor="cidade" className={label}>
            Cidade
          </label>
          <select id="cidade" name="cidade" defaultValue={city?.id ?? ""} className={`${input} mt-1`}>
            <option value="">Todas</option>
            {cities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className={btnPrimary}>
          Buscar
        </button>
        <div className="flex flex-wrap gap-x-6 gap-y-2 sm:col-span-3">
          <label className="inline-flex min-h-10 items-center gap-2 text-base">
            <input type="checkbox" name="disponivel" value="1" defaultChecked={onlyAvailable} className="size-5 accent-teal-700" />
            Só quem está disponível
          </label>
          <label className="inline-flex min-h-10 items-center gap-2 text-base">
            <input type="checkbox" name="verificado" value="1" defaultChecked={onlyVerified} className="size-5 accent-teal-700" />
            Só verificados
          </label>
        </div>
      </Form>

      <p className="text-zinc-600" aria-live="polite">
        {total === 0
          ? "Nenhum profissional encontrado com esses filtros."
          : `${total} ${total === 1 ? "profissional encontrado" : "profissionais encontrados"}`}
        {specialty ? ` · ${specialty.name}` : ""}
        {city ? ` · ${city.name}` : ""}
      </p>

      {items.length > 0 ? (
        <ul className="grid gap-4 sm:grid-cols-2">
          {items.map((p) => (
            <li key={p.id}>
              <Link
                href={`/profissionais/${p.id}`}
                className={`${card} flex h-full flex-col gap-3 transition hover:border-teal-700 focus-visible:outline-2 focus-visible:outline-teal-700`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold">{p.businessName || p.name}</h2>
                    {p.businessName ? <p className="text-sm text-zinc-600">{p.name}</p> : null}
                  </div>
                  {p.verified ? <VerifiedBadge /> : null}
                </div>
                <p className="text-sm font-medium text-teal-800">{p.specialties.join(" · ")}</p>
                <div className="flex flex-wrap items-center gap-2 text-sm text-zinc-700">
                  <AvailabilityBadge availability={p.availability} note={p.availabilityNote} />
                  <span>{formatRating(p.ratingAvg, p.ratingCount)}</span>
                  {p.jobsCompleted > 0 ? <span>· {p.jobsCompleted} serviços feitos</span> : null}
                </div>
                {p.bio ? <p className="line-clamp-3 text-zinc-600">{p.bio}</p> : null}
                <p className="mt-auto text-sm text-zinc-500">
                  {[p.baseCity, p.pricingModels.map((m) => PRICING_MODELS.find((x) => x.value === m)?.label).join(", ")]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <section className={`${card} flex flex-col gap-3`}>
          <h2 className="text-lg font-semibold">Ainda não temos profissionais aqui</h2>
          <p className="text-zinc-600">
            Estamos começando na região. Descreva o serviço e avisamos os profissionais assim que eles entrarem.
          </p>
          <Link href="/solicitar" className={`${btnPrimary} self-start`}>
            Descrever o serviço e receber orçamentos
          </Link>
        </section>
      )}

      {pages > 1 ? (
        <nav className="flex items-center justify-between" aria-label="Páginas">
          {page > 1 ? (
            <Link href={pageHref(page - 1)} className={btnSecondary}>
              ← Anterior
            </Link>
          ) : (
            <span />
          )}
          <span className="text-zinc-600">
            Página {page} de {pages}
          </span>
          {page < pages ? (
            <Link href={pageHref(page + 1)} className={btnSecondary}>
              Próxima →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </>
  );
}
