"use client";

import { useState, useTransition } from "react";
import { Field, Notice } from "@/components/form";
import { btnPrimary, checkbox, choiceBox, hint, input, label, textarea } from "@/components/ui";
import { toProposal, type ProposalFormValues } from "@/lib/domain/proposal";
import { sendProposal } from "./actions";

const KINDS = [
  { value: "fixed", title: "Valor fechado", text: "Você já sabe quanto vai cobrar." },
  { value: "estimate", title: "Faixa de preço", text: "Depende de detalhes; informe mínimo e máximo." },
  { value: "after_visit", title: "Só depois de visitar", text: "Precisa ver o local antes de dar preço." },
] as const;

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

  const described = (k: string) => (errors[k] ? `${k}-erro` : undefined);

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <fieldset className="flex flex-col gap-2">
        <legend className={`${label} mb-2`}>Como você quer cobrar?</legend>
        {KINDS.map((k) => (
          <label key={k.value} className={`${choiceBox} items-start py-3`}>
            <input
              type="radio"
              name="kind"
              value={k.value}
              checked={v.kind === k.value}
              onChange={() => set("kind", k.value)}
              className={`${checkbox} mt-0.5`}
            />
            <span>
              <span className="block font-semibold">{k.title}</span>
              <span className={`block ${hint}`}>{k.text}</span>
            </span>
          </label>
        ))}
      </fieldset>

      {v.kind !== "after_visit" ? (
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="amount" label={v.kind === "estimate" ? "Valor mínimo (R$)" : "Valor (R$)"} error={errors.amount}>
            <input
              id="amount"
              inputMode="decimal"
              placeholder="1.500,00"
              className={input}
              value={v.amount}
              onChange={(e) => set("amount", e.target.value)}
              aria-invalid={!!errors.amount}
              aria-describedby={described("amount")}
            />
          </Field>
          {v.kind === "estimate" ? (
            <Field id="amountMax" label="Valor máximo (R$)" error={errors.amountMax}>
              <input
                id="amountMax"
                inputMode="decimal"
                placeholder="2.000,00"
                className={input}
                value={v.amountMax}
                onChange={(e) => set("amountMax", e.target.value)}
                aria-invalid={!!errors.amountMax}
                aria-describedby={described("amountMax")}
              />
            </Field>
          ) : null}
        </div>
      ) : null}

      <Field id="days" label="Prazo (dias de trabalho)" error={errors.estimatedDays}>
        <input
          id="days"
          inputMode="numeric"
          placeholder="3"
          className={`${input} sm:max-w-60`}
          value={v.estimatedDays}
          onChange={(e) => set("estimatedDays", e.target.value.replace(/\D/g, ""))}
          aria-invalid={!!errors.estimatedDays}
          aria-describedby={described("estimatedDays")}
        />
      </Field>
      <label className={choiceBox}>
        <input
          type="checkbox"
          checked={v.includesMaterial}
          onChange={(e) => set("includesMaterial", e.target.checked)}
          className={checkbox}
        />
        O valor inclui o material
      </label>

      <Field id="conditions" label="Condições e observações" optional>
        <textarea
          id="conditions"
          rows={4}
          maxLength={4000}
          placeholder="Ex.: 50% no início e 50% no final. Posso começar na segunda."
          className={textarea}
          value={v.conditions}
          onChange={(e) => set("conditions", e.target.value)}
        />
      </Field>

      {message ? <Notice tone="error">{message}</Notice> : null}
      <button type="submit" className={btnPrimary} disabled={pending}>
        {pending ? "Enviando…" : "Enviar proposta"}
      </button>
      <p className={hint}>O cliente vê sua proposta, sua nota e seu perfil. Seu telefone só aparece se ele aceitar.</p>
    </form>
  );
}
