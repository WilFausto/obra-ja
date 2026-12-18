import Link from "next/link";
import { btnSecondary, card } from "@/components/ui";
import { container } from "@/components/page";

const STEPS = [
  {
    title: "Descreva o serviço",
    text: "Responda perguntas simples sobre o que precisa ser feito: ambiente, medidas, material. Mande para todos da região ou para um profissional que você escolheu.",
  },
  {
    title: "Receba propostas",
    text: "Profissionais da sua região que estão com agenda livre enviam preço, prazo e condições.",
  },
  {
    title: "Compare e contrate",
    text: "Veja avaliações de clientes reais, converse e escolha. Sem obrigação de contratar.",
  },
];

export default function Home() {
  return (
    <main className={`${container} flex flex-1 flex-col gap-12 py-10 sm:py-16`}>
      <section className="flex flex-col gap-4">
        <h1 className="max-w-2xl text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
          Profissionais de obra e manutenção perto de você, no Vale do Itajaí.
        </h1>
        <p className="max-w-2xl text-lg text-zinc-600">
          Pedreiros, eletricistas, encanadores, pintores e mais. Você descreve o serviço uma vez e recebe
          propostas para comparar.
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-2" aria-label="O que você quer fazer?">
        <Link
          href="/solicitar"
          className="group flex flex-col gap-2 rounded-2xl bg-teal-700 p-6 text-white shadow-sm transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
        >
          <span className="text-sm font-semibold uppercase tracking-wide text-teal-100">Mais rápido</span>
          <span className="text-xl font-semibold">Descreva o serviço e receba orçamentos</span>
          <span className="text-teal-50">
            Responda algumas perguntas e os profissionais disponíveis da sua região mandam propostas.
          </span>
          <span className="mt-2 font-semibold underline-offset-4 group-hover:underline">Pedir orçamentos →</span>
        </Link>
        <Link
          href="/profissionais"
          className="group flex flex-col gap-2 rounded-2xl border-2 border-teal-700 bg-white p-6 text-teal-900 shadow-sm transition hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
        >
          <span className="text-sm font-semibold uppercase tracking-wide text-teal-700">Você escolhe</span>
          <span className="text-xl font-semibold">Encontre um profissional</span>
          <span className="text-zinc-700">
            Busque por serviço e cidade, veja avaliações e quem está disponível, e peça orçamento direto.
          </span>
          <span className="mt-2 font-semibold underline-offset-4 group-hover:underline">Ver profissionais →</span>
        </Link>
      </section>

      <section className="flex flex-col gap-3 rounded-2xl bg-zinc-100 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">É profissional de obra ou manutenção?</h2>
          <p className="text-zinc-700">Cadastre-se de graça, divulgue seu trabalho e receba pedidos da sua região.</p>
        </div>
        <Link href="/profissional" className={`${btnSecondary} shrink-0`}>
          Sou profissional
        </Link>
      </section>

      <section className="flex flex-col gap-4" aria-labelledby="como-funciona">
        <h2 id="como-funciona" className="text-2xl font-semibold">
          Como funciona
        </h2>
        <ol className="grid gap-4 sm:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className={card}>
              <span className="text-sm font-semibold text-teal-700">Passo {i + 1}</span>
              <h3 className="mt-1 text-lg font-semibold">{s.title}</h3>
              <p className="mt-1 text-zinc-600">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
