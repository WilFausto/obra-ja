import "server-only";
import { cookies } from "next/headers";
import { getCities, type City } from "./catalog";

export const CITY_COOKIE = "cidade";

/** Cidade escolhida pelo visitante (guardada num cookie), ou null. */
export async function getSelectedCity(): Promise<City | null> {
  const id = (await cookies()).get(CITY_COOKIE)?.value;
  if (!id) return null;
  return (await getCities()).find((c) => c.id === id) ?? null;
}
