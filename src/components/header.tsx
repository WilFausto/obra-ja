import Link from "next/link";
import { Suspense } from "react";
import { signOut } from "@/app/entrar/actions";
import { getCurrentUser } from "@/lib/data/session";
import { Icon } from "./icons";
import { BottomNav, BottomNavStatic, TopNav, TopNavStatic } from "./nav";
import { container } from "./page";

const accountLink =
  "inline-flex min-h-touch items-center gap-2 rounded-control px-3 font-semibold transition-colors";

export function Header() {
  return (
    <header className="border-b border-line bg-surface">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded-control focus:bg-surface focus:px-4 focus:py-3 focus:font-semibold"
      >
        Pular para o conteúdo
      </a>
      <div className={`${container} flex h-16 items-center justify-between gap-4`}>
        <Link
          href="/"
          className="inline-flex min-h-touch items-center text-title font-bold tracking-tight text-brand-800"
        >
          Obra Já
        </Link>
        <Suspense fallback={<TopNavStatic />}>
          <TopArea />
        </Suspense>
      </div>
    </header>
  );
}

async function TopArea() {
  const user = await getCurrentUser();
  return (
    <div className="flex items-center gap-1">
      <TopNav user={user ? { isProvider: user.isProvider } : null} />
      {user ? (
        <>
          <span className="hidden max-w-40 truncate px-3 text-ink-muted xl:inline">{user.fullName || "Minha conta"}</span>
          <form action={signOut}>
            <button type="submit" className={`${accountLink} text-ink-soft hover:bg-surface-muted hover:text-ink`}>
              <Icon name="log-out" className="size-5" />
              Sair
            </button>
          </form>
        </>
      ) : (
        <Link href="/entrar" className={`${accountLink} text-brand-800 hover:bg-brand-50`}>
          <Icon name="log-in" className="size-5" />
          Entrar
        </Link>
      )}
    </div>
  );
}

/** Barra de navegação fixa do celular (fica no fim do <body>). */
export function MobileNav() {
  return (
    <Suspense fallback={<BottomNavStatic />}>
      <MobileNavWithUser />
    </Suspense>
  );
}

async function MobileNavWithUser() {
  const user = await getCurrentUser();
  return <BottomNav user={user ? { isProvider: user.isProvider } : null} />;
}
