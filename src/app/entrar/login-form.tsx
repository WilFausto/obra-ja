"use client";

import { useActionState } from "react";
import { Field, Notice } from "@/components/form";
import { btnPrimary, btnSecondary, hint, input } from "@/components/ui";
import { sendCode, verifyCode, type AuthState } from "./actions";

export function LoginForm({ next }: { next: string }) {
  const [sent, sendAction, sending] = useActionState<AuthState, FormData>(sendCode, { step: "email" });
  const [verified, verifyAction, verifying] = useActionState<AuthState, FormData>(verifyCode, { step: "code" });

  if (sent.step === "code" && sent.email) {
    const error = verified.error;
    return (
      <div className="flex flex-col gap-5">
        <Notice>
          {sent.info} Confira também a caixa de spam.
        </Notice>
        <form action={verifyAction} className="flex flex-col gap-5">
          <input type="hidden" name="email" value={sent.email} />
          <input type="hidden" name="next" value={next} />
          <Field id="code" label="Código de acesso" hint="Digite os números que chegaram no seu e-mail." error={error}>
            <input
              id="code"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              className={`${input} text-center text-title tracking-[0.4em]`}
              maxLength={10}
              required
              aria-invalid={!!error}
              aria-describedby={error ? "code-erro" : undefined}
              autoFocus
            />
          </Field>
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
    <form action={sendAction} className="flex flex-col gap-5">
      <Field id="email" label="Seu e-mail" error={sent.error}>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          className={input}
          required
          aria-invalid={!!sent.error}
          aria-describedby={sent.error ? "email-erro" : undefined}
        />
      </Field>
      <Field id="fullName" label="Seu nome" hint="Só precisa no primeiro acesso.">
        <input id="fullName" name="fullName" autoComplete="name" className={input} maxLength={120} />
      </Field>
      <button type="submit" className={btnPrimary} disabled={sending}>
        {sending ? "Enviando…" : "Receber código por e-mail"}
      </button>
      <p className={hint}>Sem senha: você recebe um código a cada acesso.</p>
    </form>
  );
}
