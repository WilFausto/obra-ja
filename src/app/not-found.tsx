import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <h1 className="text-2xl font-bold">Página não encontrada</h1>
      <p className="text-zinc-600">O endereço pode estar errado, ou você não tem acesso a este conteúdo.</p>
      <Link href="/" className="font-semibold text-teal-800 hover:underline">
        Voltar para o início
      </Link>
    </main>
  );
}
