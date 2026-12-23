import Form from "next/form";
import { Icon } from "./icons";
import { btnPrimary } from "./ui";

/** Campo "O que você precisa?" (página inicial e resultados da busca). */
export function SearchBox({ defaultValue = "", onBrand = false }: { defaultValue?: string; onBrand?: boolean }) {
  return (
    <Form action="/buscar" role="search" className="flex w-full flex-col gap-2 sm:flex-row">
      <label htmlFor="busca" className="sr-only">
        O que você precisa?
      </label>
      <div className="relative flex-1">
        <Icon name="search" className="pointer-events-none absolute left-4 top-1/2 size-6 -translate-y-1/2 text-ink-muted" />
        <input
          id="busca"
          name="q"
          type="search"
          defaultValue={defaultValue}
          placeholder="Ex.: vazamento, trocar tomada, pintar a sala"
          autoComplete="off"
          enterKeyHint="search"
          className={`block min-h-touch-lg w-full rounded-control border bg-surface pl-12 pr-4 text-body text-ink placeholder:text-placeholder ${
            onBrand ? "border-transparent shadow-sm" : "border-line-strong focus:border-brand-700"
          }`}
        />
      </div>
      <button
        type="submit"
        className={onBrand ? `${btnPrimary} bg-brand-950 hover:bg-ink` : btnPrimary}
      >
        Buscar
      </button>
    </Form>
  );
}
