import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AvailabilityBadge, formatRating, VerifiedBadge } from "@/components/provider-badges";
import { btnBlock, btnPrimary, btnSecondary, card, cardTitle, meta } from "@/components/ui";
import { Notice } from "@/components/form";
import { Icon } from "@/components/icons";
import { getProviderProfile } from "@/lib/data/providers";
import { PRICING_MODELS } from "@/lib/domain/provider";
import { Loading, Page, PageHeader } from "@/components/page";

export async function generateMetadata({ params }: PageProps<"/profissionais/[id]">): Promise<Metadata> {
  const { id } = await params;
  const p = await getProviderProfile(id);
  return { title: p ? p.businessName || p.name : "Profissional não encontrado" };
}

export default function PerfilProfissionalPage({ params }: PageProps<"/profissionais/[id]">) {
  return (
    <Page narrow>
      <Suspense fallback={<Loading>Carregando perfil…</Loading>}>
        <Perfil params={params} />
      </Suspense>
    </Page>
  );
}

/** Nota de 1 a 5 em estrelas, com o número em texto para leitores de tela. */
function Stars({ value }: { value: number }) {
  return (
    <span role="img" aria-label={`Nota ${value} de 5`} className="inline-flex gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <Icon
          key={n}
          name="star"
          className={`size-5 ${n <= value ? "fill-warning-500 text-warning-500" : "text-line-strong"}`}
        />
      ))}
    </span>
  );
}

const year = (iso: string) => iso.slice(0, 4);
const date = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
};

async function Perfil({ params }: { params: PageProps<"/profissionais/[id]">["params"] }) {
  const { id } = await params;
  const p = await getProviderProfile(id);
  if (!p) notFound();

  const services = p.specialties.flatMap((s) => s.serviceTypes);
  const displayName = p.businessName || p.name;
  const firstName = p.name.split(" ")[0] || displayName;

  return (
    <>
      <PageHeader
        back={{ href: "/profissionais", label: "Voltar para a busca" }}
        eyebrow={p.businessName ? p.name : p.specialties.map((s) => s.name).join(" · ")}
        title={displayName}
        description={`${formatRating(p.ratingAvg, p.ratingCount)} · ${p.jobsCompleted} ${p.jobsCompleted === 1 ? "serviço feito" : "serviços feitos"} pela plataforma · Membro desde ${year(p.memberSince)}`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <AvailabilityBadge availability={p.availability} note={p.availabilityNote} />
          {p.verified ? <VerifiedBadge /> : null}
        </div>
      </PageHeader>
      {p.bio ? <p className="whitespace-pre-line text-ink-soft">{p.bio}</p> : null}

      <section className={`${card} flex flex-col gap-4`} aria-labelledby="pedir">
        <div>
          <h2 id="pedir" className={cardTitle}>
            Pedir orçamento a {firstName}
          </h2>
          <p className="mt-1 text-ink-soft">
            Você responde algumas perguntas e o pedido vai só para este profissional. O telefone aparece depois que
            você aceitar uma proposta.
          </p>
        </div>
        {p.availability === "busy" ? (
          <Notice tone="warning">
            Está com a agenda cheia agora, então a resposta pode demorar. Se tiver pressa, publique para todos.
          </Notice>
        ) : null}
        {services.length > 0 ? (
          <ul className="grid gap-2 sm:flex sm:flex-wrap" aria-label="Escolha o serviço">
            {services.map((s) => (
              <li key={s.slug}>
                <Link href={`/solicitar/${s.slug}?para=${p.id}`} className={`${btnPrimary} w-full`}>
                  {s.name}
                  <Icon name="arrow-right" className="size-5" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-ink-muted">Este profissional ainda não tem serviços disponíveis para pedido.</p>
        )}
        <Link href="/solicitar" className={`${btnSecondary} ${btnBlock}`}>
          Prefiro receber orçamentos de vários profissionais
        </Link>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className={card}>
          <h2 className={cardTitle}>Especialidades</h2>
          <ul className="mt-2 flex flex-col gap-1 text-ink-soft">
            {p.specialties.map((s) => (
              <li key={s.id}>
                {s.name}
                {s.yearsExperience ? ` · ${s.yearsExperience} anos de experiência` : ""}
              </li>
            ))}
          </ul>
        </div>
        <div className={card}>
          <h2 className={cardTitle}>Onde atende</h2>
          <p className="mt-2 text-ink-soft">{p.cities.length ? p.cities.join(", ") : (p.baseCity ?? "Não informado")}</p>
          <h3 className="mt-4 font-semibold">Como cobra</h3>
          <p className="mt-1 text-ink-soft">
            {p.pricingModels.map((m) => PRICING_MODELS.find((x) => x.value === m)?.label).join(", ")}
          </p>
        </div>
      </section>

      {p.portfolio.length > 0 ? (
        <section className={card} aria-labelledby="trabalhos">
          <h2 id="trabalhos" className={cardTitle}>
            Trabalhos realizados
          </h2>
          <ul className="mt-2 flex flex-col gap-3">
            {p.portfolio.map((item) => (
              <li key={item.id}>
                <p className="font-medium">{item.title}</p>
                {item.description ? <p className="text-ink-soft">{item.description}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className={card} aria-labelledby="avaliacoes">
        <h2 id="avaliacoes" className={cardTitle}>
          Avaliações de clientes
        </h2>
        {p.reviews.length === 0 ? (
          <p className="mt-2 text-ink-muted">Ainda sem avaliações. Elas aparecem depois de serviços contratados aqui.</p>
        ) : (
          <ul className="mt-2 flex flex-col divide-y divide-line">
            {p.reviews.map((r, i) => (
              <li key={i} className="py-3">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <Stars value={r.overall} />
                  <span className={meta}>
                    {r.authorFirstName} · {date(r.createdAt)}
                  </span>
                </div>
                {r.comment ? <p className="mt-1 text-ink-soft">{r.comment}</p> : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
