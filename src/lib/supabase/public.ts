import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseEnv } from "./env";

/**
 * Cliente sem sessão (papel "anon"), para dados públicos e cacheáveis como o
 * catálogo. Não lê cookies, então pode ser usado dentro de "use cache".
 */
export function createPublicClient() {
  const { url, anonKey } = supabaseEnv();
  return createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
}
