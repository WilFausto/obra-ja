"use client";

import { btnPrimary } from "@/components/ui";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="conteudo" className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <h1 className="text-headline font-bold tracking-tight">Algo deu errado</h1>
      <p className="text-ink-soft">Não conseguimos carregar esta página agora. Tente de novo em instantes.</p>
      {error.digest ? <p className="text-caption text-ink-muted">Código: {error.digest}</p> : null}
      <button type="button" onClick={reset} className={btnPrimary}>
        Tentar de novo
      </button>
    </main>
  );
}
