import type { Availability } from "@/lib/data/providers";

export function formatRating(avg: number | null, count: number) {
  if (!count || avg === null) return "Novo na plataforma";
  const n = avg.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return `★ ${n} (${count} ${count === 1 ? "avaliação" : "avaliações"})`;
}

export function AvailabilityBadge({ availability, note }: { availability: Availability; note?: string | null }) {
  const busy = availability === "busy";
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <span
        className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-sm font-medium ${
          busy ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-800"
        }`}
      >
        <span aria-hidden className={`size-2 rounded-full ${busy ? "bg-amber-500" : "bg-emerald-500"}`} />
        {busy ? "Agenda cheia" : "Disponível"}
      </span>
      {note ? <span className="text-sm text-zinc-600">{note}</span> : null}
    </span>
  );
}

export function VerifiedBadge() {
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-teal-50 px-2.5 py-1 text-sm font-medium text-teal-800"
      title="Documento conferido pela equipe"
    >
      <span aria-hidden>✓</span> Verificado
    </span>
  );
}
