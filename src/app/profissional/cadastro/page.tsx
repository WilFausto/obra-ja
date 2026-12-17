import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { getCatalog, getCities } from "@/lib/data/catalog";
import { requireUser } from "@/lib/data/session";
import { createClient } from "@/lib/supabase/server";
import { ProviderForm, type ProviderFormInitial } from "./provider-form";

export const metadata: Metadata = { title: "Perfil de profissional" };

export default function CadastroProfissionalPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">Seu perfil de profissional</h1>
        <p className="mt-1 text-zinc-600">Leva uns 3 minutos. Você pode mudar tudo depois.</p>
      </div>
      <Suspense fallback={<p className="text-zinc-500">Carregando…</p>}>
        <Loader />
      </Suspense>
    </main>
  );
}

async function Loader() {
  const user = await requireUser("/profissional/cadastro", "profissional");
  await connection();
  const supabase = await createClient();
  const [catalog, cities, existing] = await Promise.all([
    getCatalog(),
    getCities(),
    user.isProvider ? loadExisting(supabase, user.id) : Promise.resolve(null),
  ]);
  return <ProviderForm catalog={catalog} cities={cities} initial={existing} />;
}

async function loadExisting(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
): Promise<ProviderFormInitial | null> {
  const [{ data: profile }, { data: specs }, { data: cities }, { data: me }] = await Promise.all([
    supabase.from("provider_profiles").select("person_type, business_name, bio, pricing_models").eq("user_id", userId).maybeSingle(),
    supabase.from("provider_specialties").select("specialty_id").eq("provider_id", userId),
    supabase.from("provider_service_cities").select("city_id").eq("provider_id", userId),
    supabase.rpc("get_my_profile").maybeSingle<{ phone: string | null }>(),
  ]);
  if (!profile) return null;
  return {
    personType: profile.person_type,
    businessName: profile.business_name ?? "",
    bio: profile.bio ?? "",
    pricingModels: profile.pricing_models ?? [],
    specialtyIds: (specs ?? []).map((s) => s.specialty_id),
    cityIds: (cities ?? []).map((c) => c.city_id),
    phone: me?.phone ?? "",
  };
}
