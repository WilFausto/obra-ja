"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getServiceType } from "@/lib/data/catalog";
import { validateAnswers, type AnswerErrors } from "@/lib/domain/questionnaire";
import { createClient } from "@/lib/supabase/server";

const payloadSchema = z.object({
  title: z.string().trim().min(5, "Escreva pelo menos 5 caracteres").max(120, "Use até 120 caracteres"),
  description: z.string().trim().max(4000, "Use até 4.000 caracteres").optional(),
  cityId: z.uuid("Escolha a cidade"),
  neighborhood: z.string().trim().max(120).optional(),
  desiredStart: z.union([z.iso.date(), z.literal("")]).optional(),
  answers: z.record(z.string(), z.unknown()),
  invitedProviderId: z.uuid().optional(),
});

export type RequestPayload = z.input<typeof payloadSchema>;

export type CreateRequestResult =
  | { status: "login" }
  | { status: "invalid"; fieldErrors: Record<string, string>; answerErrors: AnswerErrors }
  | { status: "error"; message: string };

/** Publica a solicitação. Em caso de sucesso, redireciona para a página do pedido. */
export async function createRequest(serviceSlug: string, payload: RequestPayload): Promise<CreateRequestResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "login" };

  const service = await getServiceType(serviceSlug);
  if (!service) return { status: "error", message: "Este serviço não está mais disponível." };

  const parsed = payloadSchema.safeParse(payload);
  const answers = validateAnswers(service.questions, payload?.answers ?? {});
  if (!parsed.success || !answers.ok) {
    const fieldErrors: Record<string, string> = {};
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "_");
        if (key !== "answers" && !fieldErrors[key]) fieldErrors[key] = issue.message;
      }
    }
    return { status: "invalid", fieldErrors, answerErrors: answers.ok ? {} : answers.errors };
  }

  const p = parsed.data;
  const { data: requestId, error } = await supabase.rpc("create_service_request", {
    p_service_type_id: service.id,
    p_title: p.title,
    p_city_id: p.cityId,
    p_answers: answers.data,
    p_description: p.description || null,
    p_neighborhood: p.neighborhood || null,
    p_desired_start: p.desiredStart || null,
    p_invited_provider_id: p.invitedProviderId ?? null,
  });
  if (error?.message.includes("não atende este serviço")) {
    return { status: "error", message: "Este profissional não atende este serviço. Volte e escolha outro." };
  }
  if (error || !requestId) {
    console.error("create_service_request falhou", error);
    return { status: "error", message: "Não foi possível publicar agora. Tente de novo em instantes." };
  }

  redirect(`/pedidos/${requestId}`);
}
