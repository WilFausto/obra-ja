import Link from "next/link";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/data/session";
import { signOut } from "@/app/entrar/actions";
import { container } from "./page";

export function Header() {
  return (
    <header className="border-b border-zinc-200 bg-white">
      <div className={`${container} flex h-14 items-center justify-between`}>
        <div className="flex items-center gap-5">
          <Link href="/" className="text-lg font-bold tracking-tight text-teal-800">
            Obra Já
          </Link>
          <Link href="/profissionais" className="text-sm font-medium text-zinc-700 hover:text-teal-800 hover:underline">
            Profissionais
          </Link>
        </div>
        <Suspense fallback={<span className="h-5 w-16" aria-hidden />}>
          <UserArea />
        </Suspense>
      </div>
    </header>
  );
}

async function UserArea() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <Link href="/entrar" className="text-sm font-medium text-teal-800 hover:underline">
        Entrar
      </Link>
    );
  }
  return (
    <nav className="flex items-center gap-4 text-sm">
      <Link href="/pedidos" className="font-medium text-teal-800 hover:underline">
        Meus pedidos
      </Link>
      {user.isProvider ? (
        <Link href="/profissional/painel" className="font-medium text-teal-800 hover:underline">
          Painel
        </Link>
      ) : null}
      <span className="hidden text-zinc-600 sm:inline">{user.fullName || "Minha conta"}</span>
      <form action={signOut}>
        <button type="submit" className="text-zinc-600 hover:text-zinc-900 hover:underline">
          Sair
        </button>
      </form>
    </nav>
  );
}
