import Link from "next/link";
import { Icon } from "@/components/icons";
import { btnPrimary } from "@/components/ui";

export default function NotFound() {
  return (
    <main id="conteudo" className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <h1 className="text-headline font-bold tracking-tight">Página não encontrada</h1>
      <p className="text-ink-soft">O endereço pode estar errado, ou você não tem acesso a este conteúdo.</p>
      <Link href="/" className={btnPrimary}>
        <Icon name="house" className="size-5" />
        Voltar para o início
      </Link>
    </main>
  );
}
