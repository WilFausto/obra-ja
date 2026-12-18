import type { Availability } from "@/lib/data/providers";
import { Icon } from "./icons";
import { badge, meta } from "./ui";

export function formatRating(avg: number | null, count: number) {
  if (!count || avg === null) return "Novo na plataforma";
  const n = avg.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return `Nota ${n} (${count} ${count === 1 ? "avaliação" : "avaliações"})`;
}

/** Nota com estrela (ou "Novo na plataforma"), sempre em texto. */
export function Rating({ avg, count, jobs }: { avg: number | null; count: number; jobs?: number }) {
  const rated = count > 0 && avg !== null;
  return (
    <p className={`${meta} flex items-start gap-1.5 text-ink-soft`}>
      {rated ? <Icon name="star" className="mt-1 size-4 fill-warning-500 text-warning-500" /> : null}
      <span>
        {formatRating(avg, count)}
        {jobs ? ` · ${jobs} ${jobs === 1 ? "serviço feito" : "serviços feitos"}` : ""}
      </span>
    </p>
  );
}

export function AvailabilityBadge({ availability, note }: { availability: Availability; note?: string | null }) {
  const busy = availability === "busy";
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className={busy ? badge.warning : badge.success}>
        <span aria-hidden className={`size-2.5 rounded-full ${busy ? "bg-warning-500" : "bg-success-600"}`} />
        {busy ? "Agenda cheia" : "Disponível"}
      </span>
      {note ? <span className={meta}>{note}</span> : null}
    </span>
  );
}

export function VerifiedBadge() {
  return (
    <span className={badge.brand} title="Documento conferido pela equipe">
      <Icon name="badge-check" className="size-5" />
      Verificado
    </span>
  );
}
