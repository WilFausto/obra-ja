import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { chooseCity } from "@/app/actions";
import { Icon, type IconName } from "@/components/icons";
import { container, Loading, SectionTitle } from "@/components/page";
import { ProviderCard } from "@/components/provider-card";
import { SearchBox } from "@/components/search-box";
import { ServiceIcon } from "@/components/service-icon";
import { btnBlock, btnPrimary, btnSecondary, card, cardTitle, eyebrow, meta, textLink } from "@/components/ui";
import { getHomeCampaign } from "@/lib/data/ads";
import { getCatalog, getCities, type City } from "@/lib/data/catalog";
import { getSelectedCity } from "@/lib/data/city";
import { searchProviders, type ProviderCard as ProviderCardData } from "@/lib/data/providers";

const STEPS: { title: string; text: string; icon: IconName }[] = [
  {
    title: "Descreva o serviço",
    text: "Responda perguntas simples sobre o que precisa ser feito: ambiente, medidas, material. Mande para todos da região ou para um profissional que você escolheu.",
    icon: "clipboard-list",
  },
  {
    title: "Receba propostas",
    text: "Profissionais da sua região que estão com agenda livre enviam preço, prazo e condições.",
    icon: "message-circle",
  },
  {
    title: "Compare e contrate",
    text: "Veja avaliações de clientes reais, converse e escolha. Sem obrigação de contratar.",
    icon: "check",
  },
];

export default function Home() {
  return (
    <main id="conteudo" className="flex flex-1 flex-col gap-10 pb-10 sm:gap-14 sm:pb-14">
      <section className="bg-brand-700 text-white" aria-labelledby="titulo-inicio">
        <div className={`${container} flex flex-col gap-5 py-8 sm:py-12`}>
          <Suspense fallback={<CityLine city={null} />}>
            <SelectedCityLine />
          </Suspense>
          <h1 id="titulo-inicio" className="max-w-3xl text-display font-bold tracking-tight text-balance">
            Do que sua casa precisa hoje?
          </h1>
          <div className="max-w-reading">
            <SearchBox onBrand />
          </div>
          <ul className="flex flex-wrap gap-2" aria-label="Buscas comuns">
            {SUGGESTIONS.map((s) => (
              <li key={s}>
                <Link
                  href={`/buscar?q=${encodeURIComponent(s)}`}
                  className="inline-flex min-h-touch items-center rounded-full bg-brand-800 px-4 font-semibold text-white hover:bg-brand-900"
                >
                  {s}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div className={`${container} flex flex-col gap-10 sm:gap-14`}>
        <Suspense fallback={<Loading>Carregando categorias…</Loading>}>
          <Categories />
        </Suspense>

        <Suspense fallback={null}>
          <PartnerBanner />
        </Suspense>

        <Suspense fallback={<Loading>Carregando profissionais…</Loading>}>
          <ProviderRows />
        </Suspense>

      <section className="flex flex-col gap-4" aria-labelledby="dois-jeitos">
        <SectionTitle id="dois-jeitos">Dois jeitos de contratar</SectionTitle>
        <div className="grid gap-4 sm:grid-cols-2">
        <Link
          href="/solicitar"
          className="group flex flex-col gap-3 rounded-card bg-brand-700 p-6 text-white shadow-sm transition-colors hover:bg-brand-800 sm:p-8"
        >
          <span className="flex size-14 items-center justify-center rounded-full bg-white/15">
            <Icon name="clipboard-list" className="size-8" />
          </span>
          <span className="text-caption font-semibold uppercase tracking-wide text-brand-100">Mais rápido</span>
          <span className="text-title font-bold">Descreva o serviço e receba orçamentos</span>
          <span className="text-brand-50">
            Responda algumas perguntas e os profissionais disponíveis da sua região mandam propostas.
          </span>
          <span className="mt-auto inline-flex min-h-touch items-center gap-2 font-semibold group-hover:underline">
            Pedir orçamentos <Icon name="arrow-right" className="size-5" />
          </span>
        </Link>
        <Link
          href="/profissionais"
          className="group flex flex-col gap-3 rounded-card border-2 border-brand-700 bg-surface p-6 text-ink shadow-sm transition-colors hover:bg-brand-50 sm:p-8"
        >
          <span className="flex size-14 items-center justify-center rounded-full bg-brand-50 text-brand-800">
            <Icon name="users" className="size-8" />
          </span>
          <span className="text-caption font-semibold uppercase tracking-wide text-brand-700">Você escolhe</span>
          <span className="text-title font-bold">Encontre um profissional</span>
          <span className="text-ink-soft">
            Busque por serviço e cidade, veja avaliações e quem está disponível, e peça orçamento direto.
          </span>
          <span className="mt-auto inline-flex min-h-touch items-center gap-2 font-semibold text-brand-800 group-hover:underline">
            Ver profissionais <Icon name="arrow-right" className="size-5" />
          </span>
        </Link>
        </div>
      </section>

      <section className="flex flex-col gap-4" aria-labelledby="como-funciona">
        <SectionTitle id="como-funciona">Como funciona</SectionTitle>
        <ol className="grid gap-4 sm:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className={`${card} flex flex-col gap-2`}>
              <span className="flex items-center gap-3">
                <span className="flex size-11 items-center justify-center rounded-full bg-brand-50 text-brand-800">
                  <Icon name={s.icon} className="size-6" />
                </span>
                <span className={eyebrow}>Passo {i + 1}</span>
              </span>
              <h3 className="text-lead font-semibold">{s.title}</h3>
              <p className="text-ink-soft">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>


      <section className="flex flex-col gap-4 rounded-card bg-surface-muted p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div className="flex items-start gap-4">
          <span className="hidden size-12 shrink-0 items-center justify-center rounded-full bg-surface text-brand-800 sm:flex">
            <Icon name="briefcase" className="size-6" />
          </span>
          <div>
            <h2 className="text-lead font-semibold">É profissional de obra ou manutenção?</h2>
            <p className="text-ink-soft">Cadastre-se de graça, divulgue seu trabalho e receba pedidos da sua região.</p>
          </div>
        </div>
        <Link href="/profissional" className={`${btnSecondary} shrink-0`}>
          Sou profissional
        </Link>
      </section>
      </div>
    </main>
  );
}

const SUGGESTIONS = ["Vazamento", "Trocar tomada", "Pintura", "Montar móveis", "Porcelanato"];

/** "Você está em: Navegantes [trocar]". Funciona sem JavaScript (formulário). */
function CityLine({ city, cities = [] }: { city: City | null; cities?: City[] }) {
  return (
    <details className="group w-fit">
      <summary className="inline-flex min-h-touch cursor-pointer list-none items-center gap-2 rounded-full bg-brand-800 px-4 font-semibold hover:bg-brand-900 [&::-webkit-details-marker]:hidden">
        <Icon name="map-pin" className="size-5" />
        {city ? city.name : "Vale do Itajaí"}
        <span className="text-brand-100 underline">trocar</span>
      </summary>
      {cities.length > 0 ? (
        <form action={chooseCity} className="mt-2 flex max-w-reading flex-wrap gap-2 rounded-card bg-surface p-3 text-ink shadow-md">
          <input type="hidden" name="voltar" value="/" />
          <p className="w-full px-1 font-semibold">Onde é o serviço?</p>
          {cities.map((c) => (
            <button
              key={c.id}
              type="submit"
              name="cidade"
              value={c.id}
              aria-pressed={city?.id === c.id}
              className="min-h-touch rounded-full border border-line-strong px-4 font-semibold text-ink-soft hover:border-brand-700 hover:text-brand-800 aria-pressed:border-brand-700 aria-pressed:bg-brand-50 aria-pressed:text-brand-800"
            >
              {c.name}
            </button>
          ))}
          <button type="submit" name="cidade" value="" className="min-h-touch px-3 font-semibold text-brand-800 underline">
            Todas as cidades
          </button>
        </form>
      ) : null}
    </details>
  );
}

async function SelectedCityLine() {
  await connection(); // dados do banco só na hora do acesso, não no build
  const [city, cities] = await Promise.all([getSelectedCity(), getCities()]);
  return <CityLine city={city} cities={cities} />;
}

async function Categories() {
  await connection(); // dados do banco só na hora do acesso, não no build
  const [catalog, city] = await Promise.all([getCatalog(), getSelectedCity()]);
  const specialties = catalog.flatMap((c) => c.specialties);
  if (specialties.length === 0) return null;
  return (
    <section className="flex flex-col gap-4" aria-labelledby="categorias">
      <SectionTitle id="categorias">Categorias</SectionTitle>
      <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0 lg:grid-cols-7">
        {specialties.map((s) => (
          <li key={s.id} className="snap-start">
            <Link
              href={`/profissionais?servico=${s.slug}${city ? `&cidade=${city.id}` : ""}`}
              className="flex h-full w-28 flex-col items-center gap-2 rounded-card border border-line bg-surface p-3 text-center font-semibold shadow-sm transition hover:border-brand-700 sm:w-auto"
            >
              <span className="flex size-14 items-center justify-center rounded-full bg-brand-50 text-brand-800">
                <ServiceIcon slug={s.slug} className="size-8" />
              </span>
              <span className="leading-tight">{s.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

async function PartnerBanner() {
  await connection(); // dados do banco só na hora do acesso, não no build
  const city = await getSelectedCity();
  const ad = await getHomeCampaign(city?.id ?? null);
  if (!ad) return null;
  return (
    <aside aria-label="Anúncio de parceiro">
      <a
        href={`/anuncio/${ad.id}`}
        rel="sponsored noopener"
        className="flex flex-col gap-1 rounded-card border border-line bg-surface-muted p-5 transition hover:border-brand-700 sm:flex-row sm:items-center sm:justify-between sm:p-6"
      >
        <span className="flex flex-col">
          <span className={meta}>Patrocinado · {ad.partnerName}</span>
          <span className="text-lead font-semibold">{ad.title}</span>
        </span>
        <span className="inline-flex min-h-touch items-center gap-2 font-semibold text-brand-800">
          Conhecer <Icon name="arrow-right" className="size-5" />
        </span>
      </a>
    </aside>
  );
}

/** Fileira deslizante de profissionais (no computador vira grade de 3). */
function ProviderRow({ id, title, href, items }: { id: string; title: string; href: string; items: ProviderCardData[] }) {
  return (
    <section className="flex flex-col gap-4" aria-labelledby={id}>
      <div className="flex items-end justify-between gap-4">
        <SectionTitle id={id}>{title}</SectionTitle>
        <Link href={href} className={`${textLink} shrink-0 whitespace-nowrap`}>
          Ver todos <Icon name="arrow-right" className="size-5" />
        </Link>
      </div>
      <ul className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-3">
        {items.map((p) => (
          <li key={p.id} className="w-[85%] shrink-0 snap-start sm:w-auto">
            <ProviderCard p={p} compact headingLevel="h3" />
          </li>
        ))}
      </ul>
    </section>
  );
}

async function ProviderRows() {
  await connection(); // dados do banco só na hora do acesso, não no build
  const city = await getSelectedCity();
  const where = city ? `em ${city.name}` : "no Vale do Itajaí";
  const cityParam = city ? `&cidade=${city.id}` : "";
  const [available, verified] = await Promise.all([
    searchProviders({ cityId: city?.id, onlyAvailable: true }),
    searchProviders({ cityId: city?.id, onlyVerified: true }),
  ]);

  if (available.items.length === 0 && verified.items.length === 0) {
    return (
      <section className={`${card} flex flex-col gap-3`} aria-labelledby="sem-profissionais">
        <h2 id="sem-profissionais" className={cardTitle}>
          Estamos chegando {where}
        </h2>
        <p className="text-ink-soft">
          Ainda há poucos profissionais cadastrados aqui. Descreva o serviço e avisamos quem entrar na sua região.
        </p>
        <Link href="/solicitar" className={`${btnPrimary} ${btnBlock}`}>
          Pedir orçamentos
        </Link>
      </section>
    );
  }

  return (
    <>
      {available.items.length > 0 ? (
        <ProviderRow
          id="disponiveis"
          title={`Disponíveis agora ${where}`}
          href={`/profissionais?disponivel=1${cityParam}`}
          items={available.items.slice(0, 6)}
        />
      ) : null}
      {verified.items.length > 0 ? (
        <ProviderRow
          id="verificados"
          title="Verificados pela equipe"
          href={`/profissionais?verificado=1${cityParam}`}
          items={verified.items.slice(0, 6)}
        />
      ) : null}
    </>
  );
}
