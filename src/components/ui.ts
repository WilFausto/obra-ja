/**
 * Classes compartilhadas do design system (tokens em src/app/globals.css,
 * regras em docs/DESIGN_SYSTEM.md). Use estas constantes em vez de montar
 * estilos soltos nas páginas.
 *
 * Pensado para quem tem pouca familiaridade com tecnologia: botões e campos
 * de 56px, texto de 18px, contraste AA e um único estilo de foco (global).
 */

// ---------- Botões ----------
const btnBase =
  "inline-flex min-h-touch-lg items-center justify-center gap-2 rounded-control px-6 py-2 text-center text-body font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60";
/** Ação principal da tela. Use só um por tela ou por cartão. */
export const btnPrimary = `${btnBase} bg-brand-700 text-white shadow-sm hover:bg-brand-800`;
/** Ação alternativa (voltar, outra opção). */
export const btnSecondary = `${btnBase} border-2 border-brand-700 bg-surface text-brand-800 hover:bg-brand-50`;
/** Ação discreta, em forma de link sublinhado (ex.: "Não tenho interesse"). Mantém a área de toque. */
export const btnLink =
  "inline-flex min-h-touch items-center gap-2 text-body font-semibold text-ink-soft underline hover:text-ink";

// ---------- Links ----------
/** Link dentro do texto ou isolado ("Editar meu perfil"). */
export const textLink =
  "inline-flex min-h-touch w-fit items-center gap-1.5 font-semibold text-brand-800 underline hover:text-brand-900";
/** Chamada de ação no rodapé de um cartão clicável ("Pedir orçamentos →"). */
export const cardAction = "mt-auto inline-flex items-center gap-1.5 pt-2 font-semibold text-brand-800";

// ---------- Formulários ----------
export const input =
  "block w-full min-h-touch-lg rounded-control border border-line-strong bg-surface px-4 text-body text-ink placeholder:text-placeholder focus:border-brand-700 aria-[invalid=true]:border-2 aria-[invalid=true]:border-danger-700";
export const textarea = `${input} py-3`;
export const label = "block text-body font-semibold text-ink";
/** Explicação curta abaixo do rótulo. */
export const hint = "text-caption text-ink-muted";
/** Caixa de opção (rádio ou caixa de seleção) com área de toque grande. */
export const choiceBox =
  "flex min-h-touch-lg cursor-pointer items-center gap-3 rounded-control border border-line-strong bg-surface px-4 py-2 text-body has-[:checked]:border-brand-700 has-[:checked]:bg-brand-50 has-[:checked]:ring-2 has-[:checked]:ring-brand-700";
/** Rádio e caixa de seleção (24px). */
export const checkbox = "size-6 shrink-0 accent-brand-700";
/** Linha de caixa de seleção simples, sem moldura (filtros). */
export const checkRow = "inline-flex min-h-touch cursor-pointer items-center gap-3 text-body";

// ---------- Cartões e listas ----------
export const card = "rounded-card border border-line bg-surface p-5 shadow-sm sm:p-6";
/** Cartão clicável de listas (serviços, profissionais, pedidos). */
export const cardLink =
  "flex h-full flex-col gap-2 rounded-card border border-line bg-surface p-5 shadow-sm transition hover:border-brand-700 hover:shadow-md sm:p-6";
/** Grade padrão de cartões: 1 coluna no celular, 2 no tablet, 3 no computador. */
export const cardGrid = "grid gap-4 sm:grid-cols-2 lg:grid-cols-3";
/** Título dentro de um cartão. */
export const cardTitle = "text-lead font-semibold text-ink";
/** Título de seção dentro de um cartão-formulário (legend que fica dentro do cartão). */
export const cardLegend = "float-left mb-1 w-full text-lead font-semibold [&+*]:clear-both";

// ---------- Textos ----------
/** Categoria acima de um título ("Pedreiro", "Passo 1"). */
export const eyebrow = "text-caption font-semibold text-brand-700";
/** Informação secundária (cidade, data, contagem). */
export const meta = "text-caption text-ink-muted";
/** Preço em destaque. */
export const price = "text-title font-bold text-ink";

// ---------- Etiquetas ----------
const badgeBase =
  "inline-flex w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-caption font-semibold";
export const badge = {
  brand: `${badgeBase} bg-brand-50 text-brand-800`,
  neutral: `${badgeBase} bg-surface-muted text-ink-soft`,
  success: `${badgeBase} bg-success-50 text-success-800`,
  warning: `${badgeBase} bg-warning-50 text-warning-800`,
} as const;

// ---------- Avisos ----------
const noticeBase = "flex items-start gap-3 rounded-control px-4 py-3 text-body";
export const notice = {
  info: `${noticeBase} bg-brand-50 text-brand-900`,
  warning: `${noticeBase} bg-warning-50 text-warning-900`,
  error: `${noticeBase} border border-danger-200 bg-danger-50 text-danger-800`,
} as const;

// ---------- Layout ----------
/** Botão que ocupa a largura toda no celular e volta ao tamanho natural no computador. */
export const btnBlock = "w-full sm:w-auto sm:self-start";
