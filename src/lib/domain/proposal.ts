/**
 * Proposta comercial do prestador. Espelha as restrições da tabela
 * `proposals` para mostrar erros antes de enviar ao banco.
 */
import { z } from "zod";

const cents = z.number().int().positive("O valor deve ser maior que zero");

const base = {
  includesMaterial: z.boolean().default(false),
  estimatedDays: z.number().int().min(1).max(730).optional(),
  requiresVisit: z.boolean().default(false),
  conditions: z.string().trim().max(4000).optional(),
  validUntil: z.iso.date().optional(),
};

export const proposalSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("fixed"), amountCents: cents, ...base }),
  z
    .object({ kind: z.literal("estimate"), amountCents: cents, amountMaxCents: cents, ...base })
    .refine((p) => p.amountMaxCents >= p.amountCents, {
      message: "O valor máximo deve ser maior ou igual ao mínimo",
      path: ["amountMaxCents"],
    }),
  z.object({ kind: z.literal("after_visit"), ...base, requiresVisit: z.literal(true).default(true) }),
]);

export type ProposalInput = z.input<typeof proposalSchema>;
export type Proposal = z.output<typeof proposalSchema>;

/** Converte texto digitado ("1.250,50" ou "1250") em centavos. */
export function parseBRL(input: string): number | null {
  const cleaned = input.replace(/R\$\s?/i, "").trim().replace(/\./g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  return Math.round(Number(cleaned) * 100);
}

export function formatBRL(cents: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
}

/** Texto curto para a comparação lado a lado. */
export function describePrice(p: Proposal): string {
  switch (p.kind) {
    case "fixed":
      return formatBRL(p.amountCents);
    case "estimate":
      return `${formatBRL(p.amountCents)} a ${formatBRL(p.amountMaxCents)}`;
    case "after_visit":
      return "Preço após visita técnica";
  }
}

export interface ProposalFormValues {
  kind: "fixed" | "estimate" | "after_visit";
  amount: string;
  amountMax: string;
  includesMaterial: boolean;
  estimatedDays: string;
  conditions: string;
}

/** Converte e valida o formulário de proposta (usado no navegador e no servidor). */
export function toProposal(v: ProposalFormValues) {
  const errors: Record<string, string> = {};
  const amountCents = v.kind === "after_visit" ? undefined : parseBRL(v.amount);
  const amountMaxCents = v.kind === "estimate" ? parseBRL(v.amountMax) : undefined;
  if (v.kind !== "after_visit" && amountCents === null) errors.amount = "Informe o valor, ex.: 1.500,00";
  if (v.kind === "estimate" && amountMaxCents === null) errors.amountMax = "Informe o valor máximo";
  const days = v.estimatedDays.trim() ? Number(v.estimatedDays) : undefined;
  if (days !== undefined && (!Number.isInteger(days) || days < 1 || days > 730)) {
    errors.estimatedDays = "Informe um número de dias entre 1 e 730";
  }
  if (Object.keys(errors).length) return { ok: false as const, errors };

  const parsed = proposalSchema.safeParse({
    kind: v.kind,
    amountCents: amountCents ?? undefined,
    amountMaxCents: amountMaxCents ?? undefined,
    includesMaterial: v.includesMaterial,
    estimatedDays: days,
    conditions: v.conditions.trim() || undefined,
  });
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const path = String(issue.path[0]);
      const key = path === "amountCents" ? "amount" : path === "amountMaxCents" ? "amountMax" : path;
      errors[key] ??= issue.message;
    }
    return { ok: false as const, errors };
  }
  return { ok: true as const, data: parsed.data };
}

