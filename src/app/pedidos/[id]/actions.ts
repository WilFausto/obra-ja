"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { isValidBrazilPhone } from "@/lib/domain/provider";
import { toProposal, type ProposalFormValues } from "@/lib/domain/proposal";
import { createClient } from "@/lib/supabase/server";

async function authed(next: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/entrar?next=${encodeURIComponent(next)}`);
  return { supabase, user };
}

export type ActionResult = { ok: true } | { ok: false; errors: Record<string, string>; message?: string };

const DB_MESSAGES: [RegExp, string][] = [
  [/Limite de propostas/, "Este pedido já recebeu o número máximo de propostas."],
  [/não está aberta/, "Este pedido não está mais recebendo propostas."],
  [/proposals_one_active|duplicate key/, "Você já enviou uma proposta para este pedido."],
  [/não recebeu/, "Este pedido não foi enviado para você."],
];

export async function sendProposal(requestId: string, values: ProposalFormValues): Promise<ActionResult> {
  const { supabase, user } = await authed(`/pedidos/${requestId}`);
  const checked = toProposal(values);
  if (!checked.ok) return checked;
  const p = checked.data;

  const { error } = await supabase.from("proposals").insert({
    request_id: requestId,
    provider_id: user.id,
    kind: p.kind,
    amount_cents: p.kind === "after_visit" ? null : p.amountCents,
    amount_max_cents: p.kind === "estimate" ? p.amountMaxCents : null,
    includes_material: p.includesMaterial,
    estimated_days: p.estimatedDays ?? null,
    requires_visit: p.kind === "after_visit" ? true : p.requiresVisit,
    conditions: p.conditions ?? null,
  });
  if (error) {
    const known = DB_MESSAGES.find(([re]) => re.test(error.message));
    if (!known) console.error("Falha ao enviar proposta", error);
    return { ok: false, errors: {}, message: known?.[1] ?? "Não foi possível enviar agora. Tente de novo." };
  }
  revalidatePath(`/pedidos/${requestId}`);
  return { ok: true };
}

export async function withdrawProposal(formData: FormData) {
  const requestId = String(formData.get("requestId") ?? "");
  const proposalId = String(formData.get("proposalId") ?? "");
  const { supabase } = await authed(`/pedidos/${requestId}`);
  const { error } = await supabase.from("proposals").update({ status: "withdrawn" }).eq("id", proposalId);
  if (error) console.error("Falha ao retirar proposta", error);
  revalidatePath(`/pedidos/${requestId}`);
}

export async function declineRequest(formData: FormData) {
  const requestId = String(formData.get("requestId") ?? "");
  const { supabase, user } = await authed(`/pedidos/${requestId}`);
  const { error } = await supabase
    .from("request_matches")
    .update({ declined_at: new Date().toISOString() })
    .eq("request_id", requestId)
    .eq("provider_id", user.id);
  if (error) console.error("Falha ao recusar pedido", error);
  revalidatePath("/profissional/painel");
  redirect("/profissional/painel");
}

const acceptSchema = z.object({
  fullName: z.string().trim().max(120, "Use até 120 caracteres").optional(),
  phone: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || isValidBrazilPhone(v), "Informe o WhatsApp com DDD, ex.: (47) 99999-1234"),
});

export async function acceptProposal(
  requestId: string,
  proposalId: string,
  contact: { fullName?: string; phone?: string },
): Promise<ActionResult> {
  const { supabase } = await authed(`/pedidos/${requestId}`);
  const parsed = acceptSchema.safeParse(contact);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) errors[String(issue.path[0])] ??= issue.message;
    return { ok: false, errors };
  }
  const { error } = await supabase.rpc("accept_proposal_with_contact", {
    p_proposal_id: proposalId,
    p_full_name: parsed.data.fullName || null,
    p_phone: parsed.data.phone || null,
  });
  if (error) {
    if (/WhatsApp/.test(error.message)) {
      return { ok: false, errors: { phone: "Informe seu WhatsApp para o profissional entrar em contato" } };
    }
    if (/Telefone inválido/.test(error.message)) {
      return { ok: false, errors: { phone: "Informe o WhatsApp com DDD, ex.: (47) 99999-1234" } };
    }
    if (/não está disponível/.test(error.message)) {
      return { ok: false, errors: {}, message: "Esta proposta não está mais disponível. Atualize a página." };
    }
    console.error("Falha ao aceitar proposta", error);
    return { ok: false, errors: {}, message: "Não foi possível aceitar agora. Tente de novo." };
  }
  revalidatePath(`/pedidos/${requestId}`);
  return { ok: true };
}
