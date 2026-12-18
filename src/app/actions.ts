"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getCities } from "@/lib/data/catalog";
import { CITY_COOKIE } from "@/lib/data/city";
import { safeNext } from "@/lib/data/session";

/** Guarda a cidade escolhida por 1 ano. Valor vazio volta para "todas". */
export async function chooseCity(formData: FormData) {
  const id = String(formData.get("cidade") ?? "");
  const jar = await cookies();
  if (id && (await getCities()).some((c) => c.id === id)) {
    jar.set(CITY_COOKIE, id, { maxAge: 60 * 60 * 24 * 365, sameSite: "lax", path: "/" });
  } else {
    jar.delete(CITY_COOKIE);
  }
  redirect(safeNext(String(formData.get("voltar") ?? "/"), "/"));
}
