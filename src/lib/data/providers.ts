import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { PricingModel } from "@/lib/domain/provider";
import { createPublicClient } from "@/lib/supabase/public";

export type Availability = "available" | "busy";

export interface ProviderCard {
  id: string;
  name: string;
  businessName: string | null;
  bio: string | null;
  availability: Availability;
  availabilityNote: string | null;
  verified: boolean;
  ratingAvg: number | null;
  ratingCount: number;
  jobsCompleted: number;
  pricingModels: PricingModel[];
  baseCity: string | null;
  specialties: string[];
}

export interface ProviderSearch {
  specialtyId?: string;
  cityId?: string;
  onlyAvailable?: boolean;
  onlyVerified?: boolean;
  page?: number;
}

export const PAGE_SIZE = 20;

interface SearchRow {
  provider_id: string;
  full_name: string;
  business_name: string | null;
  bio: string | null;
  availability: Availability;
  availability_note: string | null;
  verified: boolean;
  rating_avg: string | number | null;
  rating_count: number;
  jobs_completed: number;
  pricing_models: PricingModel[];
  base_city: string | null;
  specialties: string[];
  total_count: number;
}

/** Busca pública. Cache curto: disponibilidade muda ao longo do dia. */
export async function searchProviders(q: ProviderSearch): Promise<{ items: ProviderCard[]; total: number }> {
  "use cache";
  cacheLife("minutes");
  cacheTag("providers");

  const page = Math.max(1, q.page ?? 1);
  const { data, error } = await createPublicClient().rpc("search_providers", {
    p_specialty_id: q.specialtyId ?? null,
    p_city_id: q.cityId ?? null,
    p_only_available: q.onlyAvailable ?? false,
    p_only_verified: q.onlyVerified ?? false,
    p_limit: PAGE_SIZE,
    p_offset: (page - 1) * PAGE_SIZE,
  });
  if (error) throw new Error(`Falha na busca de profissionais: ${error.message}`);

  const rows = (data ?? []) as SearchRow[];
  return {
    total: rows.length ? Number(rows[0].total_count) : 0,
    items: rows.map((r) => ({
      id: r.provider_id,
      name: r.full_name,
      businessName: r.business_name,
      bio: r.bio,
      availability: r.availability,
      availabilityNote: r.availability_note,
      verified: r.verified,
      ratingAvg: r.rating_avg === null ? null : Number(r.rating_avg),
      ratingCount: r.rating_count,
      jobsCompleted: r.jobs_completed,
      pricingModels: r.pricing_models,
      baseCity: r.base_city,
      specialties: r.specialties,
    })),
  };
}

export interface ProviderProfile extends Omit<ProviderCard, "specialties"> {
  memberSince: string;
  cities: string[];
  specialties: {
    id: string;
    name: string;
    yearsExperience: number | null;
    serviceTypes: { slug: string; name: string }[];
  }[];
  portfolio: { id: string; title: string; description: string | null; media: { path: string; kind: string }[] }[];
  reviews: { overall: number; comment: string | null; createdAt: string; authorFirstName: string }[];
}

interface ProfileJson {
  id: string;
  full_name: string;
  business_name: string | null;
  bio: string | null;
  availability: Availability;
  availability_note: string | null;
  verified: boolean;
  rating_avg: number | null;
  rating_count: number;
  jobs_completed: number;
  pricing_models: PricingModel[];
  member_since: string;
  base_city: string | null;
  cities: string[];
  specialties: {
    id: string;
    name: string;
    years_experience: number | null;
    service_types: { slug: string; name: string }[];
  }[];
  portfolio: ProviderProfile["portfolio"];
  reviews: { overall: number; comment: string | null; created_at: string; author_first_name: string }[];
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Perfil público. Retorna null se não existir ou se a conta estiver inativa. */
export async function getProviderProfile(id: string): Promise<ProviderProfile | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("providers");

  if (!UUID.test(id)) return null;
  const { data, error } = await createPublicClient().rpc("get_provider_public", { p_provider_id: id });
  if (error) throw new Error(`Falha ao carregar o perfil: ${error.message}`);
  if (!data) return null;

  const p = data as ProfileJson;
  return {
    id: p.id,
    name: p.full_name,
    businessName: p.business_name,
    bio: p.bio,
    availability: p.availability,
    availabilityNote: p.availability_note,
    verified: p.verified,
    ratingAvg: p.rating_avg === null ? null : Number(p.rating_avg),
    ratingCount: p.rating_count,
    jobsCompleted: p.jobs_completed,
    pricingModels: p.pricing_models,
    baseCity: p.base_city,
    memberSince: p.member_since,
    cities: p.cities,
    specialties: p.specialties.map((s) => ({
      id: s.id,
      name: s.name,
      yearsExperience: s.years_experience,
      serviceTypes: s.service_types,
    })),
    portfolio: p.portfolio,
    reviews: p.reviews.map((r) => ({
      overall: r.overall,
      comment: r.comment,
      createdAt: r.created_at,
      authorFirstName: r.author_first_name,
    })),
  };
}
