"use client";

import { useState, useTransition } from "react";
import { Field, Notice } from "@/components/form";
import { btnPrimary, btnSecondary, input } from "@/components/ui";
import { acceptProposal } from "./actions";

interface Props {
  requestId: string;
  proposalId: string;
  providerName: string;
  /** O cliente ainda não tem nome/telefone salvos e precisa informar. */
  needsName: boolean;
  needsPhone: boolean;
}

export function AcceptButton({ requestId, proposalId, providerName, needsName, needsPhone }: Props) {
  const [open, setOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!open) {
    return (
      <button type="button" className={`${btnPrimary} w-full sm:w-auto`} onClick={() => setOpen(true)}>
        Escolher esta proposta
      </button>
    );
  }

  function confirm(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    startTransition(async () => {
      const result = await acceptProposal(requestId, proposalId, { fullName, phone });
      if (!result.ok) {
        setErrors(result.errors);
        if (result.message) setMessage(result.message);
      }
    });
  }

  return (
    <form onSubmit={confirm} className="flex flex-col gap-5 rounded-control bg-brand-50 p-4 sm:p-5" noValidate>
      <p className="font-semibold text-brand-950">
        Contratar {providerName}? As outras propostas serão recusadas e vocês dois recebem o contato um do outro.
      </p>
      {needsName ? (
        <Field id={`nome-${proposalId}`} label="Seu nome" error={errors.fullName}>
          <input
            id={`nome-${proposalId}`}
            autoComplete="name"
            className={input}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            aria-invalid={!!errors.fullName}
          />
        </Field>
      ) : null}
      {needsPhone ? (
        <Field
          id={`fone-${proposalId}`}
          label="Seu WhatsApp (com DDD)"
          hint="Só o profissional que você escolher vai ver."
          error={errors.phone}
        >
          <input
            id={`fone-${proposalId}`}
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            placeholder="(47) 99999-1234"
            className={input}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            aria-invalid={!!errors.phone}
          />
        </Field>
      ) : null}
      {message ? <Notice tone="error">{message}</Notice> : null}
      <div className="flex flex-col gap-3 sm:flex-row">
        <button type="submit" className={btnPrimary} disabled={pending}>
          {pending ? "Confirmando…" : "Confirmar contratação"}
        </button>
        <button type="button" className={btnSecondary} onClick={() => setOpen(false)} disabled={pending}>
          Voltar
        </button>
      </div>
    </form>
  );
}
