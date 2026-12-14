"use client";

import { useActionState } from "react";
import { btnPrimary, btnSecondary, input, label } from "@/components/ui";
import { sendCode, verifyCode, type AuthState } from "./actions";

export function LoginForm({ next }: { next: string }) {
  const [sent, sendAction, sending] = useActionState<AuthState, FormData>(sendCode, { step: "email" });
  const [verified, verifyAction, verifying] = useActionState<AuthState, FormData>(verifyCode, { step: "code" });

  if (sent.step === "code" && sent.email) {
    const error = verified.error;
    return (
      <div className="flex flex-col gap-4">
        <p className="rounded-xl bg-teal-50 px-4 py-3 text-teal-900">
          {sent.info} Confira também a caixa de spam.
        </p>
        <form action={verifyAction} className="flex flex-col gap-4">
          <input type="hidden" name="email" value={sent.email} />
          <input type="hidden" name="next" value={next} />
          <div className="flex flex-col gap-2">
            <label htmlFor="code" className={label}>
              Código de acesso
            </label>
            <input
              id="code"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              className={`${input} text-center text-2xl tracking-[0.4em]`}
              maxLength={10}
              required
              aria-invalid={!!error}
              autoFocus
            />
            {error ? (
              <p role="alert" className="text-sm font-medium text-red-700">
                {error}
              </p>
            ) : null}
          </div>
          <button type="submit" className={btnPrimary} disabled={verifying}>
            {verifying ? "Conferindo…" : "Entrar"}
          </button>
        </form>
        <form action={sendAction}>
          <input type="hidden" name="email" value={sent.email} />
          <button type="submit" className={`${btnSecondary} w-full`} disabled={sending}>
            {sending ? "Enviando…" : "Enviar outro código"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <form action={sendAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <label htmlFor="email" className={label}>
          Seu e-mail
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          className={input}
          required
          aria-invalid={!!sent.error}
        />
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="fullName" className={label}>
          Seu nome (se for o primeiro acesso)
        </label>
        <input id="fullName" name="fullName" autoComplete="name" className={input} maxLength={120} />
      </div>
      {sent.error ? (
        <p role="alert" className="text-sm font-medium text-red-700">
          {sent.error}
        </p>
      ) : null}
      <button type="submit" className={btnPrimary} disabled={sending}>
        {sending ? "Enviando…" : "Receber código por e-mail"}
      </button>
      <p className="text-sm text-zinc-500">Sem senha: você recebe um código a cada acesso.</p>
    </form>
  );
}
