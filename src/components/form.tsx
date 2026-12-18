import type { ReactNode } from "react";
import { Icon } from "./icons";
import { hint as hintClass, label as labelClass, notice } from "./ui";

/** Mensagem de erro de um campo: texto vermelho com ícone (não depende só da cor). */
export function FieldError({ id, children }: { id?: string; children: ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="flex items-start gap-2 text-caption font-semibold text-danger-700">
      <Icon name="circle-alert" className="mt-0.5 size-5" />
      <span>{children}</span>
    </p>
  );
}

/** Rótulo + explicação + campo + erro, sempre na mesma ordem e com o mesmo espaçamento. */
export function Field({
  id,
  label,
  optional = false,
  hint,
  error,
  children,
}: {
  id: string;
  label: ReactNode;
  /** Mostra "(opcional)" depois do rótulo. */
  optional?: boolean;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className={labelClass}>
        {label}
        {optional ? <span className="font-normal text-ink-muted"> (opcional)</span> : null}
      </label>
      {hint ? <p className={hintClass}>{hint}</p> : null}
      {children}
      <FieldError id={`${id}-erro`}>{error}</FieldError>
    </div>
  );
}

/** Aviso em destaque (informação ou erro geral do formulário). */
export function Notice({ tone = "info", children }: { tone?: keyof typeof notice; children: ReactNode }) {
  return (
    <div role={tone === "error" ? "alert" : "status"} className={notice[tone]}>
      <Icon name={tone === "info" ? "info" : "circle-alert"} className="mt-0.5 size-6" />
      <div>{children}</div>
    </div>
  );
}
