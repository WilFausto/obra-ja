"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { providerProfileSchema, type ProviderProfileInput } from "@/lib/domain/provider";
import { createClient } from "@/lib/supabase/server";

export type SaveProfileResult = { ok: false; errors: Record<string, string>; message?: string };

export async function saveProviderProfile(input: ProviderProfileInput): Promise<SaveProfileResult> {
  const parsed = providerProfileSchema.safeParse(input);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "_");
      errors[key] ??= issue.message;
    }
    return { ok: false, errors };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/entrar?next=/profissional/cadastro&motivo=profissional");

  const p = parsed.data;
  const { error } = await supabase.rpc("save_provider_profile", {
    p_person_type: p.personType,
    p_business_name: p.businessName ?? null,
    p_bio: p.bio ?? null,
    p_pricing_models: p.pricingModels,
    p_specialty_ids: p.specialtyIds,
    p_city_ids: p.cityIds,
    p_phone: p.phone,
  });
  if (error) {
    console.error("save_provider_profile falhou", error);
    return { ok: false, errors: {}, message: "Não foi possível salvar agora. Tente de novo." };
  }

  updateTag("providers");
  revalidatePath("/profissional/painel");
  redirect("/profissional/painel");
}

/** Liga/desliga o recebimento de pedidos (decisão de 14/12/2026). */
export async function setAvailability(formData: FormData) {
  const value = formData.get("availability") === "busy" ? "busy" : "available";
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/entrar?next=/profissional/painel");

  const { error } = await supabase
    .from("provider_profiles")
    .update({ availability: value })
    .eq("user_id", user.id);
  if (error) console.error("Falha ao mudar disponibilidade", error);
  updateTag("providers");
  revalidatePath("/profissional/painel");
}
