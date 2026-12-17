import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Molde comum das páginas (pedido do Wil em 17/12/2026: mesmo padrão em todas).
 * - Toda página usa o mesmo container (largura, margens e espaçamento).
 * - Formulários e detalhes ficam numa coluna de leitura (`narrow`), alinhada à
 *   esquerda com o cabeçalho; listas e buscas usam a largura toda.
 */
export const container = "mx-auto w-full max-w-5xl px-4 sm:px-6";

export function Page({ children, narrow = false }: { children: ReactNode; narrow?: boolean }) {
  return (
    <main className={`${container} flex flex-1 flex-col gap-6 py-8 sm:py-10`}>
      {narrow ? <div className="flex w-full max-w-3xl flex-col gap-6">{children}</div> : children}
    </main>
  );
}

export function PageHeader({
  title,
  description,
  eyebrow,
  back,
  children,
}: {
  title: ReactNode;
  description?: ReactNode;
  eyebrow?: ReactNode;
  back?: { href: string; label: string };
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      {back ? (
        <Link href={back.href} className="w-fit text-sm font-medium text-teal-800 hover:underline">
          ← {back.label}
        </Link>
      ) : null}
      {eyebrow ? <p className="text-sm font-medium text-teal-700">{eyebrow}</p> : null}
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
      {description ? <p className="max-w-3xl text-base text-zinc-600 sm:text-lg">{description}</p> : null}
      {children}
    </div>
  );
}

/** Alterna entre os dois jeitos de contratar (decisão de 17/12/2026). */
export function HireModeTabs({ current }: { current: "orcamentos" | "profissionais" }) {
  const tabs = [
    { key: "orcamentos", href: "/solicitar", label: "Receber orçamentos" },
    { key: "profissionais", href: "/profissionais", label: "Escolher profissional" },
  ] as const;
  return (
    <nav aria-label="Como você quer contratar" className="grid w-full grid-cols-2 gap-1 rounded-xl bg-zinc-200/70 p-1 sm:w-fit">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          aria-current={current === t.key ? "page" : undefined}
          className={`flex min-h-11 items-center justify-center rounded-lg px-4 text-center text-sm font-semibold transition sm:text-base ${
            current === t.key ? "bg-white text-teal-900 shadow-sm" : "text-zinc-700 hover:text-zinc-900"
          }`}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

export function SectionTitle({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h2 id={id} className="text-xl font-semibold">
      {children}
    </h2>
  );
}
