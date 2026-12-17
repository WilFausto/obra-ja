import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import type { Question, QuestionType } from "@/lib/domain/questionnaire";

export interface ServiceTypeSummary {
  id: string;
  slug: string;
  name: string;
}
export interface SpecialtySummary {
  id: string;
  slug: string;
  name: string;
  serviceTypes: ServiceTypeSummary[];
}
export interface CategorySummary {
  id: string;
  slug: string;
  name: string;
  specialties: SpecialtySummary[];
}

const bySort = <T extends { sort_order: number }>(a: T, b: T) => a.sort_order - b.sort_order;

/** Catálogo ativo: categorias > especialidades > tipos de serviço. */
export async function getCatalog(): Promise<CategorySummary[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog");

  const { data, error } = await createPublicClient()
    .from("categories")
    .select(
      "id, slug, name, sort_order, specialties(id, slug, name, sort_order, active, service_types(id, slug, name, sort_order, active))",
    )
    .eq("active", true)
    .order("sort_order");
  if (error) throw new Error(`Falha ao carregar o catálogo: ${error.message}`);

  return data.map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    specialties: c.specialties
      .filter((s) => s.active)
      .sort(bySort)
      .map((s) => ({
        id: s.id,
        slug: s.slug,
        name: s.name,
        serviceTypes: s.service_types
          .filter((t) => t.active)
          .sort(bySort)
          .map((t) => ({ id: t.id, slug: t.slug, name: t.name })),
      })),
  }));
}

export interface ServiceTypeDetail {
  id: string;
  slug: string;
  name: string;
  specialtyId: string;
  specialtyName: string;
  questionSetId: string;
  questions: (Question & { id: string; helpText: string | null })[];
}

/** Tipo de serviço com o questionário ativo. Retorna null se não existir. */
export async function getServiceType(slug: string): Promise<ServiceTypeDetail | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog");

  const db = createPublicClient();
  const { data: st, error } = await db
    .from("service_types")
    .select("id, slug, name, specialty_id, specialties(name)")
    .eq("slug", slug)
    .eq("active", true)
    .maybeSingle();
  if (error) throw new Error(`Falha ao carregar o serviço: ${error.message}`);
  if (!st) return null;

  const { data: set, error: setError } = await db
    .from("question_sets")
    .select(
      "id, questions(id, key, position, label, help_text, type, options, unit, min_value, max_value, required)",
    )
    .eq("service_type_id", st.id)
    .eq("active", true)
    .maybeSingle();
  if (setError) throw new Error(`Falha ao carregar as perguntas: ${setError.message}`);
  if (!set) return null;

  const specialty = Array.isArray(st.specialties) ? st.specialties[0] : st.specialties;
  return {
    id: st.id,
    slug: st.slug,
    name: st.name,
    specialtyId: st.specialty_id,
    specialtyName: specialty?.name ?? "",
    questionSetId: set.id,
    questions: [...set.questions]
      .sort((a, b) => a.position - b.position)
      .map((q) => ({
        id: q.id,
        key: q.key,
        label: q.label,
        helpText: q.help_text,
        type: q.type as QuestionType,
        required: q.required,
        options: q.options as string[] | null,
        unit: q.unit,
        minValue: q.min_value === null ? null : Number(q.min_value),
        maxValue: q.max_value === null ? null : Number(q.max_value),
      })),
  };
}

export interface City {
  id: string;
  name: string;
}

export async function getCities(): Promise<City[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog");

  const { data, error } = await createPublicClient()
    .from("cities")
    .select("id, name")
    .eq("active", true)
    .order("name");
  if (error) throw new Error(`Falha ao carregar as cidades: ${error.message}`);
  return data;
}
