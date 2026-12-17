"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { safeNext } from "@/lib/data/session";
import { createClient } from "@/lib/supabase/server";

export type AuthState = { step: "email" | "code"; email?: string; error?: string; info?: string };

const emailSchema = z.email("Digite um e-mail válido");
const codeSchema = z.string().regex(/^\d{6,10}$/, "Digite o código de números que chegou no e-mail");

/** Passo 1: envia um código de acesso por e-mail (cria a conta se não existir). */
export async function sendCode(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = emailSchema.safeParse(String(formData.get("email") ?? "").trim().toLowerCase());
  if (!email.success) return { step: "email", error: email.error.issues[0].message };
  const fullName = String(formData.get("fullName") ?? "").trim().slice(0, 120);

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: email.data,
    options: { shouldCreateUser: true, data: fullName ? { full_name: fullName } : undefined },
  });
  if (error) {
    console.error("signInWithOtp falhou", error.message);
    return {
      step: "email",
      error:
        error.status === 429
          ? "Muitas tentativas. Aguarde um minuto e tente de novo."
          : "Não foi possível enviar o código. Tente de novo.",
    };
  }
  return { step: "code", email: email.data, info: `Enviamos um código para ${email.data}.` };
}

/** Passo 2: confere o código e volta para onde a pessoa estava. */
export async function verifyCode(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "");
  const code = codeSchema.safeParse(String(formData.get("code") ?? "").replace(/\s/g, ""));
  if (!code.success) return { step: "code", email, error: code.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token: code.data, type: "email" });
  if (error) return { step: "code", email, error: "Código inválido ou vencido. Confira ou peça outro." };

  redirect(safeNext(String(formData.get("next") ?? ""), "/"));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
