"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./icons";

export interface NavUser {
  isProvider: boolean;
}

interface NavItem {
  href: string;
  label: string;
  icon: IconName;
}

/**
 * Itens de navegação. No celular a barra tem no máximo 4 itens, para cada um
 * ter espaço e rótulo legível.
 * - Visitante: Início, Pedir orçamento, Profissionais, Entrar.
 * - Cliente: Início, Pedir orçamento, Profissionais, Meus pedidos.
 * - Profissional: Início, Painel, Pedir orçamento, Meus pedidos (a busca de
 *   profissionais continua no início e no cabeçalho do computador).
 */
export function navItems(user: NavUser | null, target: "top" | "bottom"): NavItem[] {
  // "Início" só na barra do celular: no computador, o logo leva ao início.
  const home: NavItem = { href: "/", label: "Início", icon: "house" };
  const request: NavItem = { href: "/solicitar", label: "Pedir orçamento", icon: "circle-plus" };
  const search: NavItem = { href: "/profissionais", label: "Profissionais", icon: "users" };
  const orders: NavItem = { href: "/pedidos", label: "Meus pedidos", icon: "clipboard-list" };
  const panel: NavItem = { href: "/profissional/painel", label: "Painel", icon: "briefcase" };
  const login: NavItem = { href: "/entrar", label: "Entrar", icon: "log-in" };

  if (target === "top") {
    if (!user) return [request, search];
    return user.isProvider ? [panel, request, search, orders] : [request, search, orders];
  }
  if (!user) return [home, request, search, login];
  return user.isProvider ? [home, panel, request, orders] : [home, request, search, orders];
}

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  // "Profissionais" não deve ficar ativo em /profissional/painel e vice-versa.
  return pathname === href || pathname.startsWith(`${href}/`);
}

/*
 * Cada barra tem duas versões: a normal (marca a página atual com usePathname)
 * e a "Static", sem página marcada, usada como fallback do <Suspense> enquanto
 * o usuário carrega. O fallback não pode ler a URL: em rotas dinâmicas isso
 * bloquearia a pré-renderização (regra do Next 16 com cacheComponents).
 */

/** Links do cabeçalho no computador e tablet. */
export function TopNav({ user }: { user: NavUser | null }) {
  return <TopNavList user={user} pathname={usePathname()} />;
}
export function TopNavStatic() {
  return <TopNavList user={null} pathname="" />;
}

function TopNavList({ user, pathname }: { user: NavUser | null; pathname: string }) {
  return (
    <ul className="hidden items-center gap-1 lg:flex">
      {navItems(user, "top").map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`inline-flex min-h-touch items-center gap-2 rounded-control px-3 font-semibold transition-colors ${
                active ? "bg-brand-50 text-brand-800" : "text-ink-soft hover:bg-surface-muted hover:text-ink"
              }`}
            >
              <Icon name={item.icon} className="size-5" />
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Barra fixa no rodapé do celular, como num aplicativo: ícone grande com rótulo. */
export function BottomNav({ user }: { user: NavUser | null }) {
  return <BottomNavList user={user} pathname={usePathname()} />;
}
export function BottomNavStatic() {
  return <BottomNavList user={null} pathname="" />;
}

function BottomNavList({ user, pathname }: { user: NavUser | null; pathname: string }) {
  const items = navItems(user, "bottom");
  return (
    <nav
      aria-label="Menu principal"
      className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface shadow-[0_-2px_12px_rgb(0_0_0/0.06)] lg:hidden"
    >
      <ul className="mx-auto grid h-nav max-w-page" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <li key={item.href} className="flex">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-1 flex-col items-center justify-start gap-1 px-1 pt-2 text-center text-nav font-semibold ${
                  active ? "text-brand-800" : "text-ink-soft"
                }`}
              >
                <span
                  className={`flex h-7 w-14 items-center justify-center rounded-full transition-colors ${
                    active ? "bg-brand-100" : ""
                  }`}
                >
                  <Icon name={item.icon} className="size-6" />
                </span>
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
