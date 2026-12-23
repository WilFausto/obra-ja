import type { SVGProps } from "react";

/**
 * Ícones das especialidades, desenhados para o projeto (traço simples, 24x24).
 * Seguem a regra do design system: sempre acompanhados de texto visível.
 */
const PATHS: Record<string, string> = {
  pedreiro: "M3 6h18v4H3zM3 10h18v4H3zM3 14h18v4H3zM9 6v4M15 10v4M9 14v4", // tijolos
  azulejista: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z", // azulejos
  pintor: "M4 4h13v5H4zM17 6.5h3v5h-8v3M11 14.5h2v6h-2z", // rolo
  eletricista: "M13 2 5 14h6l-1 8 8-12h-6l1-8z", // raio
  encanador: "M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z", // gota
  "montador-de-moveis": "M14 4l6 6-3 3-6-6zM11 7 3 15l3 3 8-8", // martelo
  "tecnico-ar-condicionado": "M12 2v20M4.5 6.5l15 11M19.5 6.5l-15 11M9 4l3 2 3-2M9 20l3-2 3 2", // floco
};
// Chave inglesa, para especialidades novas sem ícone próprio.
const FALLBACK = "M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z";

export function ServiceIcon({ slug, className = "size-7", ...rest }: { slug: string } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
      {...rest}
    >
      <path d={PATHS[slug] ?? FALLBACK} />
    </svg>
  );
}
