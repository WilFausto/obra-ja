/**
 * Página provisória enquanto o MVP é construído. Não tem botões de propósito:
 * nenhuma ação é exibida antes de existir o fluxo correspondente.
 */
export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-6 px-6 py-24">
      <p className="text-sm font-medium uppercase tracking-wide text-zinc-500">Em construção</p>
      <h1 className="text-4xl font-semibold leading-tight tracking-tight text-zinc-900 dark:text-zinc-50">
        Profissionais de obra e manutenção perto de você, no Vale do Itajaí.
      </h1>
      <p className="text-lg leading-8 text-zinc-600 dark:text-zinc-400">
        Em breve você poderá descrever o serviço que precisa, receber propostas de profissionais
        avaliados por clientes reais e comparar preço, prazo e condições antes de contratar.
      </p>
    </main>
  );
}
