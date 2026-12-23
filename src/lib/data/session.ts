import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export interface CurrentUser {
  id: string;
  fullName: string;
  isProvider: boolean;
}

/**
 * Usuário logado (validado no servidor do Supabase) ou null.
 * `cache`: o cabeçalho, a barra do celular e a página pedem o usuário na mesma
 * requisição; assim o Supabase é consultado uma vez só.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: profile }, { data: roles }] = await Promise.all([
    supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", user.id),
  ]);
  return {
    id: user.id,
    fullName: profile?.full_name ?? "",
    isProvider: (roles ?? []).some((r) => r.role === "provider"),
  };
});

/** Exige login; caso contrário manda para /entrar e volta depois. */
export async function requireUser(next: string, motivo?: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/entrar?next=${encodeURIComponent(next)}${motivo ? `&motivo=${motivo}` : ""}`);
  return user;
}

/** Aceita só caminhos internos no parâmetro "next" (evita redirecionamento aberto). */
export function safeNext(next: string | null | undefined, fallback = "/"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  return next;
}
