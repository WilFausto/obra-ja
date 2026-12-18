import type { Metadata } from "next";
import Link from "next/link";
import { btnPrimary, card } from "@/components/ui";
import { Page, PageHeader } from "@/components/page";

export const metadata: Metadata = { title: "Para profissionais" };

const BENEFITS = [
  ["Pedidos da sua região", "Você só recebe pedidos da sua especialidade e das cidades que atende."],
  ["Pedidos bem explicados", "O cliente responde perguntas sobre medidas, material e local antes de pedir orçamento."],
  ["Você decide a agenda", "Está ocupado? Marque “ocupado” e pare de receber pedidos até ficar livre."],
  ["Reputação de verdade", "Avaliações só de clientes que realmente contrataram você."],
];

export default function ProfissionalPage() {
  return (
    <Page>
      <PageHeader
        title="Receba clientes da sua região"
        description="Cadastro gratuito. Você não paga para receber pedidos nem para enviar propostas."
      />
      <ul className="grid gap-4 sm:grid-cols-2">
        {BENEFITS.map(([title, text]) => (
          <li key={title} className={card}>
            <h2 className="font-semibold">{title}</h2>
            <p className="mt-1 text-zinc-600">{text}</p>
          </li>
        ))}
      </ul>
      <Link href="/profissional/cadastro" className={`${btnPrimary} self-start`}>
        Criar meu perfil de profissional
      </Link>
    </Page>
  );
}
