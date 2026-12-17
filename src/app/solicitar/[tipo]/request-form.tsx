"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useState, useTransition } from "react";
import { btnPrimary, card, input, label } from "@/components/ui";
import type { City } from "@/lib/data/catalog";
import { validateAnswers, type AnswerErrors, type Question } from "@/lib/domain/questionnaire";
import { createRequest, type RequestPayload } from "./actions";

interface Props {
  serviceSlug: string;
  serviceName: string;
  questions: (Question & { id: string; helpText: string | null })[];
  cities: City[];
  /** Convite direto: o pedido vai só para este profissional. */
  invitedProviderId?: string;
  defaultCityId?: string;
}

type Answers = Record<string, unknown>;

const draftKey = (slug: string) => `rascunho-solicitacao:${slug}`;

export function RequestForm({ serviceSlug, serviceName, questions, cities, invitedProviderId, defaultCityId }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [answers, setAnswers] = useState<Answers>({});
  const [title, setTitle] = useState(serviceName);
  const [description, setDescription] = useState("");
  const [cityId, setCityId] = useState(defaultCityId ?? "");
  const [neighborhood, setNeighborhood] = useState("");
  const [desiredStart, setDesiredStart] = useState("");
  const [answerErrors, setAnswerErrors] = useState<AnswerErrors>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  // Recupera o rascunho salvo antes de a pessoa ir fazer login.
  useEffect(() => {
    const raw = localStorage.getItem(draftKey(serviceSlug));
    if (!raw) return;
    try {
      const d = JSON.parse(raw) as RequestPayload;
      /* eslint-disable react-hooks/set-state-in-effect -- restauração única do rascunho */
      setAnswers(d.answers ?? {});
      setTitle(d.title ?? serviceName);
      setDescription(d.description ?? "");
      setCityId(d.cityId || defaultCityId || "");
      setNeighborhood(d.neighborhood ?? "");
      setDesiredStart(d.desiredStart ?? "");
      /* eslint-enable react-hooks/set-state-in-effect */
    } catch {
      localStorage.removeItem(draftKey(serviceSlug));
    }
  }, [serviceSlug, serviceName, defaultCityId]);

  const setAnswer = (key: string, value: unknown) => {
    setAnswers((prev) => {
      const next = { ...prev };
      if (value === undefined || value === "" || (Array.isArray(value) && value.length === 0)) delete next[key];
      else next[key] = value;
      return next;
    });
    setAnswerErrors((prev) => ({ ...prev, [key]: "" }));
  };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const local: Record<string, string> = {};
    if (title.trim().length < 5) local.title = "Escreva pelo menos 5 caracteres";
    if (!cityId) local.cityId = "Escolha a cidade";
    const checked = validateAnswers(questions, answers);
    setFieldErrors(local);
    setAnswerErrors(checked.ok ? {} : checked.errors);
    if (Object.keys(local).length > 0 || !checked.ok) {
      setFormError("Confira os campos destacados.");
      return;
    }

    const payload: RequestPayload = { title, description, cityId, neighborhood, desiredStart, answers, invitedProviderId };
    startTransition(async () => {
      const result = await createRequest(serviceSlug, payload);
      // Sucesso redireciona no servidor; aqui só chegam os outros casos.
      if (!result) return;
      if (result.status === "login") {
        localStorage.setItem(draftKey(serviceSlug), JSON.stringify(payload));
        const back = `/solicitar/${serviceSlug}${invitedProviderId ? `?para=${invitedProviderId}` : ""}`;
        router.push(`/entrar?next=${encodeURIComponent(back)}&motivo=publicar`);
        return;
      }
      if (result.status === "invalid") {
        setFieldErrors(result.fieldErrors);
        setAnswerErrors(result.answerErrors);
        setFormError("Confira os campos destacados.");
        return;
      }
      setFormError(result.message);
    });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <fieldset className={`${card} flex flex-col gap-6`}>
        <legend className="sr-only">Perguntas sobre o serviço</legend>
        {questions.map((q) => (
          <QuestionField
            key={q.id}
            question={q}
            value={answers[q.key]}
            error={answerErrors[q.key]}
            onChange={(v) => setAnswer(q.key, v)}
          />
        ))}
      </fieldset>

      <fieldset className={`${card} flex flex-col gap-5`}>
        <legend className="px-1 text-lg font-semibold">Onde e quando</legend>
        <Field id="cidade" label="Cidade" error={fieldErrors.cityId}>
          <select
            id="cidade"
            className={input}
            value={cityId}
            onChange={(e) => setCityId(e.target.value)}
            aria-invalid={!!fieldErrors.cityId}
            required
          >
            <option value="">Escolha a cidade</option>
            {cities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field
          id="bairro"
          label="Bairro (opcional)"
          hint="O endereço completo só é mostrado ao profissional que você contratar."
        >
          <input id="bairro" className={input} value={neighborhood} onChange={(e) => setNeighborhood(e.target.value)} />
        </Field>
        <Field id="inicio" label="Quando gostaria de começar? (opcional)" error={fieldErrors.desiredStart}>
          <input
            id="inicio"
            type="date"
            className={input}
            value={desiredStart}
            onChange={(e) => setDesiredStart(e.target.value)}
          />
        </Field>
      </fieldset>

      <fieldset className={`${card} flex flex-col gap-5`}>
        <legend className="px-1 text-lg font-semibold">Resumo</legend>
        <Field id="titulo" label="Título do pedido" error={fieldErrors.title}>
          <input
            id="titulo"
            className={input}
            value={title}
            maxLength={120}
            onChange={(e) => setTitle(e.target.value)}
            aria-invalid={!!fieldErrors.title}
          />
        </Field>
        <Field id="descricao" label="Mais alguma informação? (opcional)" error={fieldErrors.description}>
          <textarea
            id="descricao"
            rows={4}
            maxLength={4000}
            className={`${input} py-3`}
            placeholder="Ex.: o banheiro tem 2 m por 1,5 m e o piso atual é cerâmica."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>
      </fieldset>

      {formError ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-red-800">
          {formError}
        </p>
      ) : null}

      <button type="submit" className={btnPrimary} disabled={pending}>
        {pending ? "Enviando…" : invitedProviderId ? "Enviar pedido de orçamento" : "Publicar e receber propostas"}
      </button>
      <p className="text-center text-sm text-zinc-500">
        Publicar é gratuito e você não é obrigado a contratar ninguém.
      </p>
    </form>
  );
}

function Field({
  id,
  label: text,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className={label}>
        {text}
      </label>
      {hint ? <p className="text-sm text-zinc-500">{hint}</p> : null}
      {children}
      {error ? (
        <p className="text-sm font-medium text-red-700" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

const choiceBox =
  "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-zinc-300 px-4 has-[:checked]:border-teal-700 has-[:checked]:bg-teal-50";

function QuestionField({
  question: q,
  value,
  error,
  onChange,
}: {
  question: Question & { helpText: string | null };
  value: unknown;
  error?: string;
  onChange: (v: unknown) => void;
}) {
  const id = useId();
  const title = q.required ? q.label : `${q.label} (opcional)`;
  const errorEl = error ? (
    <p className="text-sm font-medium text-red-700" role="alert">
      {error}
    </p>
  ) : null;

  if (q.type === "choice" || q.type === "multi_choice" || q.type === "boolean") {
    const options = q.type === "boolean" ? ["Sim", "Não"] : (q.options ?? []);
    const isMulti = q.type === "multi_choice";
    const selected = (opt: string) => {
      if (q.type === "boolean") return value === (opt === "Sim");
      if (isMulti) return Array.isArray(value) && value.includes(opt);
      return value === opt;
    };
    const toggle = (opt: string) => {
      if (q.type === "boolean") return onChange(opt === "Sim");
      if (!isMulti) return onChange(opt);
      const current = Array.isArray(value) ? (value as string[]) : [];
      onChange(current.includes(opt) ? current.filter((o) => o !== opt) : [...current, opt]);
    };
    return (
      <fieldset className="flex flex-col gap-2" aria-invalid={!!error}>
        <legend className={`${label} mb-2`}>{title}</legend>
        {isMulti ? <p className="-mt-1 text-sm text-zinc-500">Pode marcar mais de uma.</p> : null}
        <div className={q.type === "boolean" ? "grid grid-cols-2 gap-2" : "grid gap-2 sm:grid-cols-2"}>
          {options.map((opt) => (
            <label key={opt} className={choiceBox}>
              <input
                type={isMulti ? "checkbox" : "radio"}
                name={id}
                className="h-5 w-5 accent-teal-700"
                checked={selected(opt)}
                onChange={() => toggle(opt)}
              />
              <span>{opt}</span>
            </label>
          ))}
        </div>
        {errorEl}
      </fieldset>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className={label}>
        {title}
      </label>
      {q.helpText ? <p className="text-sm text-zinc-500">{q.helpText}</p> : null}
      {q.type === "number" ? (
        <div className="flex items-center gap-2">
          <input
            id={id}
            type="number"
            inputMode="decimal"
            min={q.minValue ?? undefined}
            max={q.maxValue ?? undefined}
            className={input}
            value={typeof value === "number" ? value : ""}
            onChange={(e) => onChange(e.target.value === "" ? undefined : Number(e.target.value))}
            aria-invalid={!!error}
          />
          {q.unit ? <span className="text-zinc-600">{q.unit}</span> : null}
        </div>
      ) : q.type === "date" ? (
        <input
          id={id}
          type="date"
          className={input}
          value={typeof value === "string" ? value : ""}
          onChange={(e) => onChange(e.target.value || undefined)}
          aria-invalid={!!error}
        />
      ) : (
        <textarea
          id={id}
          rows={2}
          maxLength={1000}
          className={`${input} py-3`}
          value={typeof value === "string" ? value : ""}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={!!error}
        />
      )}
      {errorEl}
    </div>
  );
}
