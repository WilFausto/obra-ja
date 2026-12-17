import type { Metadata } from "next";
import { Suspense } from "react";
import { card } from "@/components/ui";
import { safeNext } from "@/lib/data/session";
import { LoginForm } from "./login-form";
import { Page, PageHeader } from "@/components/page";

export const metadata: Metadata = { title: "Entrar" };

const REASONS: Record<string, string> = {
  publicar: "Entre para publicar seu pedido. O que você preencheu fica guardado.",
  profissional: "Entre para criar seu perfil de profissional.",
};

export default function EntrarPage({ searchParams }: PageProps<"/entrar">) {
  return (
    <Page>
      <PageHeader title="Entrar ou criar conta" description="Enviamos um código para o seu e-mail. Não precisa de senha." />
      <div className={`${card} w-full max-w-md`}>
        <Suspense fallback={null}>
          <Form searchParams={searchParams} />
        </Suspense>
      </div>
    </Page>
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
