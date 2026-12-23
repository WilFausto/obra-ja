/**
 * Busca por texto livre ("vazamento na pia", "trocar tomada") sobre o
 * catálogo. Sem banco: o catálogo é pequeno e já está em cache.
 */

export function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Palavras do dia a dia que apontam para uma especialidade (slug). */
export const SYNONYMS: Record<string, string[]> = {
  pedreiro: ["parede", "muro", "reboco", "rachadura", "trinca", "alvenaria", "contrapiso", "calcada", "obra", "reforma", "construcao", "tijolo", "laje"],
  azulejista: ["azulejo", "piso", "porcelanato", "ceramica", "revestimento", "rejunte", "pastilha"],
  pintor: ["pintura", "pintar", "tinta", "textura", "grafiato", "massa corrida"],
  eletricista: ["tomada", "luz", "chuveiro", "disjuntor", "fiacao", "fio", "lampada", "interruptor", "eletrica", "curto", "quadro"],
  encanador: ["vazamento", "cano", "torneira", "pia", "descarga", "esgoto", "entupido", "entupimento", "registro", "caixa d agua", "hidraulica", "infiltracao", "agua"],
  "montador-de-moveis": ["montar", "montagem", "movel", "moveis", "guarda roupa", "armario", "cama", "estante", "rack"],
  "tecnico-ar-condicionado": ["ar condicionado", "split", "ar", "climatizacao", "limpeza de ar", "gas do ar"],
};

export interface SearchableService {
  slug: string;
  name: string;
  specialtySlug: string;
  specialtyName: string;
}

export interface SearchResult {
  services: SearchableService[];
  specialtySlugs: string[];
}

function containsWord(haystack: string, needle: string) {
  return ` ${haystack} `.includes(` ${needle} `);
}

/** Serviços e especialidades que combinam com o texto, do mais para o menos relevante. */
export function searchCatalog(query: string, services: SearchableService[]): SearchResult {
  const q = normalize(query);
  if (q.length < 2) return { services: [], specialtySlugs: [] };
  const words = q.split(" ").filter((w) => w.length >= 2);

  const score = new Map<string, number>();
  const bump = (slug: string, n: number) => score.set(slug, (score.get(slug) ?? 0) + n);

  for (const [specialty, terms] of Object.entries(SYNONYMS)) {
    for (const term of terms) if (containsWord(q, term)) bump(specialty, term.includes(" ") ? 3 : 2);
  }
  for (const s of services) {
    const spec = normalize(s.specialtyName);
    const name = normalize(s.name);
    if (q.includes(spec) || spec.includes(q)) bump(s.specialtySlug, 4);
    for (const w of words) {
      if (w.length >= 3 && (containsWord(name, w) || name.includes(w))) bump(s.specialtySlug, 1);
    }
  }

  const specialtySlugs = [...score.entries()].sort((a, b) => b[1] - a[1]).map(([slug]) => slug);
  const rank = (slug: string) => specialtySlugs.indexOf(slug);
  const matched = services
    .filter((s) => rank(s.specialtySlug) >= 0)
    .sort((a, b) => rank(a.specialtySlug) - rank(b.specialtySlug));
  return { services: matched, specialtySlugs };
}
