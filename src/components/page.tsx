import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "./icons";
import { eyebrow as eyebrowClass } from "./ui";

/**
 * Molde comum das páginas (pedido do Wil em 17/12/2026: mesmo padrão em todas).
 * - Toda página usa o mesmo container (largura, margens e espaçamento).
 * - Formulários e detalhes ficam numa coluna de leitura (`narrow`), alinhada à
 *   esquerda com o cabeçalho; listas e buscas usam a largura toda.
 */
export const container = "mx-auto w-full max-w-page px-4 sm:px-6";

export function Page({ children, narrow = false }: { children: ReactNode; narrow?: boolean }) {
  return (
    <main id="conteudo" className={`${container} flex flex-1 flex-col gap-6 py-6 sm:gap-8 sm:py-10`}>
      {narrow ? <div className="flex w-full max-w-reading flex-col gap-6 sm:gap-8">{children}</div> : children}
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
        <Link
          href={back.href}
          className="-ml-1 inline-flex min-h-touch w-fit items-center gap-2 pl-1 pr-2 font-semibold text-brand-800 hover:underline"
        >
          <Icon name="arrow-left" className="size-5" />
          {back.label}
        </Link>
      ) : null}
      {eyebrow ? <p className={eyebrowClass}>{eyebrow}</p> : null}
      <h1 className="text-headline font-bold tracking-tight text-balance">{title}</h1>
      {description ? <p className="max-w-reading text-lead text-ink-soft">{description}</p> : null}
      {children}
    </div>
  );
}

/** Alterna entre os dois jeitos de contratar (decisão de 17/12/2026). */
export function HireModeTabs({ current }: { current: "orcamentos" | "profissionais" }) {
  const tabs: { key: typeof current; href: string; label: string; icon: IconName }[] = [
    { key: "orcamentos", href: "/solicitar", label: "Receber orçamentos", icon: "clipboard-list" },
    { key: "profissionais", href: "/profissionais", label: "Escolher profissional", icon: "users" },
  ];
  return (
    <nav
      aria-label="Como você quer contratar"
      className="mt-2 grid w-full grid-cols-2 gap-1 rounded-control bg-surface-sunken p-1 sm:w-fit"
    >
      {tabs.map((t) => {
        const active = current === t.key;
        return (
          <Link
            key={t.key}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-touch items-center justify-center gap-2 rounded-[0.625rem] px-3 py-2 text-center text-caption font-semibold leading-tight transition-colors sm:px-5 sm:text-body ${
              active ? "bg-surface text-brand-800 shadow-sm" : "text-ink-soft hover:bg-surface/60 hover:text-ink"
            }`}
          >
            <Icon name={t.icon} className="hidden size-5 min-[400px]:block" />
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function SectionTitle({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h2 id={id} className="text-title font-bold tracking-tight">
      {children}
    </h2>
  );
}

/** Texto exibido enquanto uma parte da página carrega. */
export function Loading({ children = "Carregando…" }: { children?: ReactNode }) {
  return (
    <p role="status" className="text-ink-muted">
      {children}
    </p>
  );
}
