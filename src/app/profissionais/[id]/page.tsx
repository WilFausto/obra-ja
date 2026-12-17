import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AvailabilityBadge, formatRating, VerifiedBadge } from "@/components/provider-badges";
import { btnPrimary, btnSecondary, card } from "@/components/ui";
import { getProviderProfile } from "@/lib/data/providers";
import { PRICING_MODELS } from "@/lib/domain/provider";

export async function generateMetadata({ params }: PageProps<"/profissionais/[id]">): Promise<Metadata> {
  const { id } = await params;
  const p = await getProviderProfile(id);
  return { title: p ? p.businessName || p.name : "Profissional não encontrado" };
}

export default function PerfilProfissionalPage({ params }: PageProps<"/profissionais/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <Link href="/profissionais" className="text-sm text-teal-800 hover:underline">
        ← Voltar para a busca
      </Link>
      <Suspense fallback={<p className="text-zinc-500">Carregando perfil…</p>}>
        <Perfil params={params} />
      </Suspense>
    </main>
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
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <AvailabilityBadge availability={p.availability} note={p.availabilityNote} />
          {p.verified ? <VerifiedBadge /> : null}
        </div>
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">{displayName}</h1>
          {p.businessName ? <p className="text-zinc-600">{p.name}</p> : null}
        </div>
        <p className="text-zinc-700">
          {formatRating(p.ratingAvg, p.ratingCount)}
          {" · "}
          {p.jobsCompleted} {p.jobsCompleted === 1 ? "serviço feito" : "serviços feitos"} pela plataforma
          {" · "}
          Membro desde {year(p.memberSince)}
        </p>
        {p.bio ? <p className="whitespace-pre-line text-zinc-700">{p.bio}</p> : null}
      </section>

      <section className={`${card} flex flex-col gap-4`} aria-labelledby="pedir">
        <div>
          <h2 id="pedir" className="text-lg font-semibold">
            Pedir orçamento a {firstName}
          </h2>
          <p className="text-zinc-600">
            Você responde algumas perguntas e o pedido vai só para este profissional. O telefone aparece depois que
            você aceitar uma proposta.
          </p>
          {p.availability === "busy" ? (
            <p className="mt-2 text-amber-800">
              Está com a agenda cheia agora, então a resposta pode demorar. Se tiver pressa, publique para todos.
            </p>
          ) : null}
        </div>
        {services.length > 0 ? (
          <ul className="flex flex-wrap gap-2">
            {services.map((s) => (
              <li key={s.slug}>
                <Link href={`/solicitar/${s.slug}?para=${p.id}`} className={btnPrimary}>
                  {s.name}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-zinc-600">Este profissional ainda não tem serviços disponíveis para pedido.</p>
        )}
        <Link href="/solicitar" className={`${btnSecondary} self-start`}>
          Prefiro receber orçamentos de vários profissionais
        </Link>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className={card}>
          <h2 className="text-lg font-semibold">Especialidades</h2>
          <ul className="mt-2 flex flex-col gap-1 text-zinc-700">
            {p.specialties.map((s) => (
              <li key={s.id}>
                {s.name}
                {s.yearsExperience ? ` · ${s.yearsExperience} anos de experiência` : ""}
              </li>
            ))}
          </ul>
        </div>
        <div className={card}>
          <h2 className="text-lg font-semibold">Onde atende</h2>
          <p className="mt-2 text-zinc-700">{p.cities.length ? p.cities.join(", ") : (p.baseCity ?? "Não informado")}</p>
          <h3 className="mt-4 font-semibold">Como cobra</h3>
          <p className="mt-1 text-zinc-700">
            {p.pricingModels.map((m) => PRICING_MODELS.find((x) => x.value === m)?.label).join(", ")}
          </p>
        </div>
      </section>

      {p.portfolio.length > 0 ? (
        <section className={card} aria-labelledby="trabalhos">
          <h2 id="trabalhos" className="text-lg font-semibold">
            Trabalhos realizados
          </h2>
          <ul className="mt-2 flex flex-col gap-3">
            {p.portfolio.map((item) => (
              <li key={item.id}>
                <p className="font-medium">{item.title}</p>
                {item.description ? <p className="text-zinc-600">{item.description}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className={card} aria-labelledby="avaliacoes">
        <h2 id="avaliacoes" className="text-lg font-semibold">
          Avaliações de clientes
        </h2>
        {p.reviews.length === 0 ? (
          <p className="mt-2 text-zinc-600">Ainda sem avaliações. Elas aparecem depois de serviços contratados aqui.</p>
        ) : (
          <ul className="mt-2 flex flex-col divide-y divide-zinc-100">
            {p.reviews.map((r, i) => (
              <li key={i} className="py-3">
                <p className="font-medium">
                  <span aria-label={`${r.overall} de 5 estrelas`}>
                    {"★".repeat(r.overall)}
                    <span className="text-zinc-300">{"★".repeat(5 - r.overall)}</span>
                  </span>{" "}
                  <span className="text-sm font-normal text-zinc-500">
                    {r.authorFirstName} · {date(r.createdAt)}
                  </span>
                </p>
                {r.comment ? <p className="mt-1 text-zinc-700">{r.comment}</p> : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
