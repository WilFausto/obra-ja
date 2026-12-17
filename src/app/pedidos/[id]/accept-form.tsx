"use client";

import { useState, useTransition } from "react";
import { btnPrimary, btnSecondary, input, label } from "@/components/ui";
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
    <form onSubmit={confirm} className="flex flex-col gap-4 rounded-xl bg-teal-50 p-4" noValidate>
      <p className="font-medium text-teal-950">
        Contratar {providerName}? As outras propostas serão recusadas e vocês dois recebem o contato um do outro.
      </p>
      {needsName ? (
        <div>
          <label htmlFor={`nome-${proposalId}`} className={label}>
            Seu nome
          </label>
          <input
            id={`nome-${proposalId}`}
            autoComplete="name"
            className={`${input} mt-1`}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
          {errors.fullName ? <p className="mt-1 text-sm text-red-700">{errors.fullName}</p> : null}
        </div>
      ) : null}
      {needsPhone ? (
        <div>
          <label htmlFor={`fone-${proposalId}`} className={label}>
            Seu WhatsApp (com DDD)
          </label>
          <input
            id={`fone-${proposalId}`}
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            placeholder="(47) 99999-1234"
            className={`${input} mt-1`}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            aria-invalid={!!errors.phone}
          />
          {errors.phone ? <p className="mt-1 text-sm text-red-700">{errors.phone}</p> : null}
          <p className="mt-1 text-sm text-zinc-600">Só o profissional que você escolher vai ver.</p>
        </div>
      ) : null}
      {message ? (
        <p role="alert" className="text-red-800">
          {message}
        </p>
      ) : null}
      <div className="flex flex-col gap-2 sm:flex-row">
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
