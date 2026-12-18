/** Classes compartilhadas. Botões grandes (mín. 48px) pensando em quem usa pouco o celular. */
export const btnPrimary =
  "inline-flex min-h-12 items-center justify-center rounded-xl bg-teal-700 px-5 text-base font-semibold text-white shadow-sm transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60";
export const btnSecondary =
  "inline-flex min-h-12 items-center justify-center rounded-xl border border-zinc-300 bg-white px-5 text-base font-semibold text-zinc-800 transition hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-60";
export const input =
  "block w-full min-h-12 rounded-xl border border-zinc-300 bg-white px-4 text-base text-zinc-900 placeholder:text-zinc-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20 aria-[invalid=true]:border-red-600";
export const label = "block text-base font-medium text-zinc-900";
export const card = "rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm";
/** Cartão clicável de listas (serviços, profissionais, pedidos). */
export const cardLink =
  "flex h-full flex-col gap-2 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5 transition hover:border-teal-700 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700";
/** Grade padrão de cartões: 1 coluna no celular, 2 no tablet, 3 no computador. */
export const cardGrid = "grid gap-4 sm:grid-cols-2 lg:grid-cols-3";
/** Etiqueta pequena (status, categoria). */
export const pill = "inline-flex w-fit items-center rounded-full px-2.5 py-0.5 text-sm font-medium";
/** Título de seção dentro de um cartão-formulário (legend que fica dentro do cartão). */
export const cardLegend = "float-left mb-1 w-full text-lg font-semibold [&+*]:clear-both";
