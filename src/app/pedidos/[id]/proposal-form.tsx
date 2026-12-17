"use client";

import { useState, useTransition } from "react";
import { btnPrimary, input, label } from "@/components/ui";
import { toProposal, type ProposalFormValues } from "@/lib/domain/proposal";
import { sendProposal } from "./actions";

const KINDS = [
  { value: "fixed", title: "Valor fechado", text: "Você já sabe quanto vai cobrar." },
  { value: "estimate", title: "Faixa de preço", text: "Depende de detalhes; informe mínimo e máximo." },
  { value: "after_visit", title: "Só depois de visitar", text: "Precisa ver o local antes de dar preço." },
] as const;

const choiceBox =
  "flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border border-zinc-300 p-3 has-[:checked]:border-teal-700 has-[:checked]:bg-teal-50";

export function ProposalForm({ requestId }: { requestId: string }) {
  const [v, setV] = useState<ProposalFormValues>({
    kind: "fixed",
    amount: "",
    amountMax: "",
    includesMaterial: false,
    estimatedDays: "",
    conditions: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const set = <K extends keyof ProposalFormValues>(k: K, value: ProposalFormValues[K]) => {
    setV((old) => ({ ...old, [k]: value }));
    setErrors((e) => ({ ...e, [k]: "" }));
  };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    const checked = toProposal(v);
    if (!checked.ok) {
      setErrors(checked.errors);
      return;
    }
    startTransition(async () => {
      const result = await sendProposal(requestId, v);
      if (!result.ok) {
        setErrors(result.errors);
        setMessage(result.message ?? "Confira os campos destacados.");
      }
    });
  }

  const err = (k: string) =>
    errors[k] ? (
      <p id={`${k}-erro`} className="mt-1 text-sm text-red-700">
        {errors[k]}
      </p>
    ) : null;

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <fieldset className="flex flex-col gap-2">
        <legend className={label}>Como você quer cobrar?</legend>
        {KINDS.map((k) => (
          <label key={k.value} className={choiceBox}>
            <input
              type="radio"
              name="kind"
              value={k.value}
              checked={v.kind === k.value}
              onChange={() => set("kind", k.value)}
              className="mt-1 size-5 accent-teal-700"
            />
            <span>
              <span className="block font-medium">{k.title}</span>
              <span className="block text-sm text-zinc-600">{k.text}</span>
            </span>
          </label>
        ))}
      </fieldset>

      {v.kind !== "after_visit" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="amount" className={label}>
              {v.kind === "estimate" ? "Valor mínimo (R$)" : "Valor (R$)"}
            </label>
            <input
              id="amount"
              inputMode="decimal"
              placeholder="1.500,00"
              className={`${input} mt-1`}
              value={v.amount}
              onChange={(e) => set("amount", e.target.value)}
              aria-invalid={!!errors.amount}
              aria-describedby={errors.amount ? "amount-erro" : undefined}
            />
            {err("amount")}
          </div>
          {v.kind === "estimate" ? (
            <div>
              <label htmlFor="amountMax" className={label}>
                Valor máximo (R$)
              </label>
              <input
                id="amountMax"
                inputMode="decimal"
                placeholder="2.000,00"
                className={`${input} mt-1`}
                value={v.amountMax}
                onChange={(e) => set("amountMax", e.target.value)}
                aria-invalid={!!errors.amountMax}
                aria-describedby={errors.amountMax ? "amountMax-erro" : undefined}
              />
              {err("amountMax")}
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="days" className={label}>
            Prazo (dias de trabalho)
          </label>
          <input
            id="days"
            inputMode="numeric"
            placeholder="3"
            className={`${input} mt-1`}
            value={v.estimatedDays}
            onChange={(e) => set("estimatedDays", e.target.value.replace(/\D/g, ""))}
            aria-invalid={!!errors.estimatedDays}
            aria-describedby={errors.estimatedDays ? "estimatedDays-erro" : undefined}
          />
          {err("estimatedDays")}
        </div>
        <label className="flex min-h-12 items-center gap-3 self-end">
          <input
            type="checkbox"
            checked={v.includesMaterial}
            onChange={(e) => set("includesMaterial", e.target.checked)}
            className="size-5 accent-teal-700"
          />
          O valor inclui o material
        </label>
      </div>

      <div>
        <label htmlFor="conditions" className={label}>
          Condições e observações <span className="font-normal text-zinc-500">(opcional)</span>
        </label>
        <textarea
          id="conditions"
          rows={4}
          maxLength={4000}
          placeholder="Ex.: 50% no início e 50% no final. Posso começar na segunda."
          className={`${input} mt-1 py-3`}
          value={v.conditions}
          onChange={(e) => set("conditions", e.target.value)}
        />
      </div>

      {message ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-red-800">
          {message}
        </p>
      ) : null}
      <button type="submit" className={btnPrimary} disabled={pending}>
        {pending ? "Enviando…" : "Enviar proposta"}
      </button>
      <p className="text-sm text-zinc-600">
        O cliente vê sua proposta, sua nota e seu perfil. Seu telefone só aparece se ele aceitar.
      </p>
    </form>
  );
}
