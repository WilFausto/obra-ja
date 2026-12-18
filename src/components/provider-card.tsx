import Link from "next/link";
import { Icon } from "@/components/icons";
import { AvailabilityBadge, Rating, VerifiedBadge } from "@/components/provider-badges";
import { cardAction, cardLink, cardTitle, meta } from "@/components/ui";
import type { ProviderCard as Provider } from "@/lib/data/providers";
import { PRICING_MODELS } from "@/lib/domain/provider";

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts.at(-1)![0] : "")).toUpperCase() || "?";
}

/** Iniciais no lugar da foto (fotos de perfil entram junto com o Storage). */
export function Avatar({ name }: { name: string }) {
  return (
    <span
      aria-hidden
      className="flex size-14 shrink-0 items-center justify-center rounded-full bg-brand-100 text-lead font-bold text-brand-900"
    >
      {initials(name)}
    </span>
  );
}

/**
 * Cartão de profissional (busca e listas da página inicial).
 * `compact`: versão das fileiras deslizantes da página inicial, sem a descrição.
 */
export function ProviderCard({ p, compact = false, headingLevel = "h2" }: { p: Provider; compact?: boolean; headingLevel?: "h2" | "h3" }) {
  const title = p.businessName || p.name;
  const Heading = headingLevel;
  return (
    <Link href={`/profissionais/${p.id}`} className={cardLink}>
      <div className="flex items-start gap-3">
        <Avatar name={title} />
        <div className="min-w-0 flex-1">
          <Heading className={`${cardTitle} line-clamp-2`}>{title}</Heading>
          <p className="truncate font-semibold text-brand-800">{p.specialties.join(" · ")}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <AvailabilityBadge availability={p.availability} note={compact ? null : p.availabilityNote} />
        {p.verified ? <VerifiedBadge /> : null}
      </div>
      <Rating avg={p.ratingAvg} count={p.ratingCount} jobs={p.jobsCompleted} />
      {!compact && p.bio ? <p className="line-clamp-3 text-ink-soft">{p.bio}</p> : null}
      <p className={`${meta} flex items-start gap-1.5`}>
        <Icon name="map-pin" className="mt-0.5 size-5 shrink-0" />
        <span className={compact ? "truncate" : undefined}>
          {[p.baseCity, compact ? null : p.pricingModels.map((m) => PRICING_MODELS.find((x) => x.value === m)?.label).join(", ")]
            .filter(Boolean)
            .join(" · ") || "Vale do Itajaí"}
        </span>
      </p>
      <span className={cardAction}>
        Ver perfil <Icon name="arrow-right" className="size-5" />
      </span>
    </Link>
  );
}
