import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { supabaseEnv } from "./env";

/**
 * Cliente do Supabase para Server Components, Server Actions e rotas.
 * Usa a sessão do usuário (cookies) e continua sujeito ao RLS.
 */
export async function createClient() {
  // cookies() primeiro: no prerender ele interrompe aqui, antes de exigir as variáveis.
  const cookieStore = await cookies();
  const { url, anonKey } = supabaseEnv();
  return createServerClient(url, anonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        try {
          for (const { name, value, options } of toSet) cookieStore.set(name, value, options);
        } catch {
          // Chamado de um Server Component: a renovação da sessão fica com o proxy.
        }
      },
    },
  });
}
