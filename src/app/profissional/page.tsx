import type { Metadata } from "next";
import Link from "next/link";
import { btnPrimary, card } from "@/components/ui";

export const metadata: Metadata = { title: "Para profissionais" };

const BENEFITS = [
  ["Pedidos da sua região", "Você só recebe pedidos da sua especialidade e das cidades que atende."],
  ["Pedidos bem explicados", "O cliente responde perguntas sobre medidas, material e local antes de pedir orçamento."],
  ["Você decide a agenda", "Está ocupado? Marque “ocupado” e pare de receber pedidos até ficar livre."],
  ["Reputação de verdade", "Avaliações só de clientes que realmente contrataram você."],
];

export default function ProfissionalPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 py-10">
      <div className="flex flex-col gap-3">
        <h1 className="text-3xl font-bold">Receba clientes da sua região</h1>
        <p className="text-lg text-zinc-600">
          Cadastro gratuito. Você não paga para receber pedidos nem para enviar propostas.
        </p>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2">
        {BENEFITS.map(([title, text]) => (
          <li key={title} className={card}>
            <h2 className="font-semibold">{title}</h2>
            <p className="mt-1 text-zinc-600">{text}</p>
          </li>
        ))}
      </ul>
      <Link href="/profissional/cadastro" className={btnPrimary}>
        Criar meu perfil de profissional
      </Link>
    </main>
  );
}
