import { z } from "zod";

export const PRICING_MODELS = [
  { value: "hora", label: "Por hora" },
  { value: "diaria", label: "Por diária" },
  { value: "empreitada", label: "Por empreitada (valor fechado)" },
  { value: "orcamento", label: "Orçamento personalizado" },
] as const;

export type PricingModel = (typeof PRICING_MODELS)[number]["value"];

/** Valida telefone brasileiro com DDD (fixo ou celular). Mesma regra de set_my_phone(). */
export function isValidBrazilPhone(input: string): boolean {
  let digits = input.replace(/\D/g, "");
  if (/^55\d{10,11}$/.test(digits)) digits = digits.slice(2);
  return /^[1-9]{2}9?\d{8}$/.test(digits);
}

export const providerProfileSchema = z.object({
  personType: z.enum(["pf", "pj"]),
  businessName: z.string().trim().max(120).optional(),
  bio: z.string().trim().max(2000, "Use até 2.000 caracteres").optional(),
  phone: z.string().refine(isValidBrazilPhone, "Informe o WhatsApp com DDD, ex.: (47) 99999-1234"),
  pricingModels: z
    .array(z.enum(["hora", "diaria", "empreitada", "orcamento"]))
    .min(1, "Escolha pelo menos uma forma de cobrança"),
  specialtyIds: z.array(z.uuid()).min(1, "Escolha pelo menos uma especialidade"),
  cityIds: z.array(z.uuid()).min(1, "Escolha pelo menos uma cidade"),
});

export type ProviderProfileInput = z.input<typeof providerProfileSchema>;
