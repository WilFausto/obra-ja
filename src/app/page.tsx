import Link from "next/link";
import { Icon, type IconName } from "@/components/icons";
import { container, SectionTitle } from "@/components/page";
import { btnSecondary, card, eyebrow } from "@/components/ui";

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
    <main id="conteudo" className={`${container} flex flex-1 flex-col gap-10 py-8 sm:gap-14 sm:py-14`}>
      <section className="flex flex-col gap-4">
        <h1 className="max-w-3xl text-display font-bold tracking-tight text-balance">
          Profissionais de obra e manutenção perto de você
        </h1>
        <p className="max-w-reading text-lead text-ink-soft">
          Pedreiros, eletricistas, encanadores, pintores e mais, no Vale do Itajaí. Você descreve o serviço uma vez e
          recebe propostas para comparar.
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-2" aria-label="O que você quer fazer?">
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
    </main>
  );
}
