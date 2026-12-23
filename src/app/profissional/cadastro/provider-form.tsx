"use client";

import { useState, useTransition } from "react";
import { Field, FieldError, Notice } from "@/components/form";
import { btnPrimary, card, cardLegend, checkbox, choiceBox, input, label, textarea } from "@/components/ui";
import type { CategorySummary, City } from "@/lib/data/catalog";
import { PRICING_MODELS, providerProfileSchema, type PricingModel } from "@/lib/domain/provider";
import { saveProviderProfile } from "../actions";

export interface ProviderFormInitial {
  personType: "pf" | "pj";
  businessName: string;
  bio: string;
  pricingModels: PricingModel[];
  specialtyIds: string[];
  cityIds: string[];
  phone: string;
}

const EMPTY: ProviderFormInitial = {
  personType: "pf",
  businessName: "",
  bio: "",
  pricingModels: [],
  specialtyIds: [],
  cityIds: [],
  phone: "",
};

function toggle<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((i) => i !== item) : [...list, item];
}

export function ProviderForm({
  catalog,
  cities,
  initial,
}: {
  catalog: CategorySummary[];
  cities: City[];
  initial: ProviderFormInitial | null;
}) {
  const [form, setForm] = useState<ProviderFormInitial>(initial ?? EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const set = <K extends keyof ProviderFormInitial>(key: K, value: ProviderFormInitial[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: "" }));
  };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    const parsed = providerProfileSchema.safeParse(form);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) next[String(issue.path[0])] ??= issue.message;
      setErrors(next);
      setMessage("Confira os campos destacados.");
      return;
    }
    startTransition(async () => {
      const result = await saveProviderProfile(form);
      if (result && !result.ok) {
        setErrors(result.errors);
        setMessage(result.message ?? "Confira os campos destacados.");
      }
    });
  }

  const err = (key: string) => <FieldError id={`${key}-erro`}>{errors[key]}</FieldError>;

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <fieldset className={`${card} flex flex-col gap-3`}>
        <legend className={cardLegend}>O que você faz?</legend>
        {catalog.map((cat) => (
          <div key={cat.id} className="flex flex-col gap-2">
            <p className="font-semibold text-ink-soft">{cat.name}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {cat.specialties.map((s) => (
                <label key={s.id} className={choiceBox}>
                  <input
                    type="checkbox"
                    className={checkbox}
                    checked={form.specialtyIds.includes(s.id)}
                    onChange={() => set("specialtyIds", toggle(form.specialtyIds, s.id))}
                  />
                  {s.name}
                </label>
              ))}
            </div>
          </div>
        ))}
        {err("specialtyIds")}
      </fieldset>

      <fieldset className={`${card} flex flex-col gap-3`}>
        <legend className={cardLegend}>Em quais cidades você atende?</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {cities.map((c) => (
            <label key={c.id} className={choiceBox}>
              <input
                type="checkbox"
                className={checkbox}
                checked={form.cityIds.includes(c.id)}
                onChange={() => set("cityIds", toggle(form.cityIds, c.id))}
              />
              {c.name}
            </label>
          ))}
        </div>
        {err("cityIds")}
      </fieldset>

      <fieldset className={`${card} flex flex-col gap-3`}>
        <legend className={cardLegend}>Como você cobra?</legend>
        <div className="grid gap-2">
          {PRICING_MODELS.map((m) => (
            <label key={m.value} className={choiceBox}>
              <input
                type="checkbox"
                className={checkbox}
                checked={form.pricingModels.includes(m.value)}
                onChange={() => set("pricingModels", toggle(form.pricingModels, m.value))}
              />
              {m.label}
            </label>
          ))}
        </div>
        {err("pricingModels")}
      </fieldset>

      <fieldset className={`${card} flex flex-col gap-5`}>
        <legend className={cardLegend}>Seus dados</legend>
        <fieldset className="flex flex-col gap-2">
          <legend className={`${label} mb-2`}>Você trabalha como</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {(
              [
                ["pf", "Autônomo (CPF)"],
                ["pj", "Empresa (CNPJ)"],
              ] as const
            ).map(([value, text]) => (
              <label key={value} className={choiceBox}>
                <input
                  type="radio"
                  name="personType"
                  className={checkbox}
                  checked={form.personType === value}
                  onChange={() => set("personType", value)}
                />
                {text}
              </label>
            ))}
          </div>
        </fieldset>
        <Field id="businessName" label="Nome profissional ou da empresa" optional>
          <input
            id="businessName"
            className={input}
            maxLength={120}
            value={form.businessName}
            onChange={(e) => set("businessName", e.target.value)}
          />
        </Field>
        <Field
          id="phone"
          label="WhatsApp (com DDD)"
          hint="Só é mostrado ao cliente depois que ele aceitar sua proposta."
          error={errors.phone}
        >
          <input
            id="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="(47) 99999-1234"
            className={input}
            value={form.phone}
            onChange={(e) => set("phone", e.target.value)}
            aria-invalid={!!errors.phone}
          />
        </Field>
        <Field id="bio" label="Fale um pouco sobre seu trabalho" optional error={errors.bio}>
          <textarea
            id="bio"
            rows={4}
            maxLength={2000}
            className={textarea}
            placeholder="Ex.: trabalho com reformas de banheiro há 12 anos, com equipe própria."
            value={form.bio}
            onChange={(e) => set("bio", e.target.value)}
          />
        </Field>
      </fieldset>

      {message ? <Notice tone="error">{message}</Notice> : null}
      <button type="submit" className={btnPrimary} disabled={pending}>
        {pending ? "Salvando…" : initial ? "Salvar alterações" : "Criar meu perfil"}
      </button>
    </form>
  );
}
