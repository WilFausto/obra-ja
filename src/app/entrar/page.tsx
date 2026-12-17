import type { Metadata } from "next";
import { Suspense } from "react";
import { card } from "@/components/ui";
import { safeNext } from "@/lib/data/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar" };

const REASONS: Record<string, string> = {
  publicar: "Entre para publicar seu pedido. O que você preencheu fica guardado.",
  profissional: "Entre para criar seu perfil de profissional.",
};

export default function EntrarPage({ searchParams }: PageProps<"/entrar">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-10">
      <h1 className="text-2xl font-bold">Entrar ou criar conta</h1>
      <div className={card}>
        <Suspense fallback={null}>
          <Form searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<"/entrar">["searchParams"] }) {
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === "string" ? sp.next : null, "/");
  const reason = typeof sp.motivo === "string" ? REASONS[sp.motivo] : undefined;
  return (
    <div className="flex flex-col gap-4">
      {reason ? <p className="text-zinc-700">{reason}</p> : null}
      <LoginForm next={next} />
    </div>
  );
}
