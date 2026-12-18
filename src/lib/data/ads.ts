import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";

export interface Campaign {
  id: string;
  title: string;
  partnerName: string;
  imagePath: string | null;
}

/**
 * Anúncio de parceiro para a página inicial (monetização decidida em 14/12).
 * O RLS só devolve campanhas ativas e dentro do período. Prefere as da cidade
 * escolhida; sem cidade, mostra as que valem para todas.
 */
export async function getHomeCampaign(cityId: string | null): Promise<Campaign | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("ads");

  const { data, error } = await createPublicClient()
    .from("ad_campaigns")
    .select("id, title, image_path, city_id, partners(name)")
    .limit(20);
  if (error) {
    console.error("Falha ao carregar anúncios", error.message);
    return null;
  }
  const eligible = (data ?? []).filter((c) => c.city_id === null || c.city_id === cityId);
  if (eligible.length === 0) return null;
  // Da cidade primeiro; entre iguais, sorteia para dividir a exibição.
  const local = eligible.filter((c) => c.city_id !== null);
  const pool = local.length ? local : eligible;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  const partner = Array.isArray(pick.partners) ? pick.partners[0] : pick.partners;
  return { id: pick.id, title: pick.title, partnerName: partner?.name ?? "Parceiro", imagePath: pick.image_path };
}
