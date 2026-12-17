import { describe, expect, it } from "vitest";
import { availableJobActions, nextJobStatus } from "./job-status";
import { isValidBrazilPhone } from "./provider";
import { describePrice, parseBRL, proposalSchema } from "./proposal";
import { validateAnswers, type Question } from "./questionnaire";

describe("andamento da contratação", () => {
  it("segue o caminho feliz", () => {
    expect(nextJobStatus("accepted", "schedule", "provider")).toBe("scheduled");
    expect(nextJobStatus("scheduled", "start", "provider")).toBe("in_progress");
    expect(nextJobStatus("in_progress", "mark_done", "provider")).toBe("provider_done");
    expect(nextJobStatus("provider_done", "confirm_done", "client")).toBe("completed");
  });

  it("não deixa o cliente marcar como concluído nem o prestador confirmar", () => {
    expect(nextJobStatus("in_progress", "mark_done", "client")).toBeNull();
    expect(nextJobStatus("provider_done", "confirm_done", "provider")).toBeNull();
  });

  it("lista só as ações possíveis", () => {
    expect(availableJobActions("provider_done", "client")).toEqual(["confirm_done", "dispute"]);
    expect(availableJobActions("completed", "provider")).toEqual([]);
  });
});

const questions: Question[] = [
  { key: "ambiente", label: "Ambiente", type: "multi_choice", required: true, options: ["Banheiro", "Cozinha"] },
  { key: "metragem", label: "Metragem", type: "number", required: true, minValue: 1, maxValue: 5000, unit: "m²" },
  { key: "comprado", label: "Comprado?", type: "boolean", required: true },
  { key: "obs", label: "Observações", type: "text", required: false },
];

describe("questionário guiado", () => {
  it("aceita respostas válidas", () => {
    const r = validateAnswers(questions, { ambiente: ["Banheiro"], metragem: 12.5, comprado: false });
    expect(r.ok).toBe(true);
  });

  it("explica cada erro em português", () => {
    const r = validateAnswers(questions, { ambiente: ["Sala"], metragem: 0, extra: 1 });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors.ambiente).toBe("Opção inválida");
    expect(r.errors.metragem).toBe("O mínimo é 1");
    expect(r.errors.comprado).toBe("Responda esta pergunta");
    expect(r.errors._).toBe("Pergunta desconhecida");
  });
});

describe("proposta", () => {
  it("exige faixa coerente na estimativa", () => {
    const bad = proposalSchema.safeParse({ kind: "estimate", amountCents: 5000, amountMaxCents: 1000 });
    expect(bad.success).toBe(false);
  });

  it("descreve preços para comparação", () => {
    const p = proposalSchema.parse({ kind: "estimate", amountCents: 100000, amountMaxCents: 150000 });
    expect(describePrice(p).replace(/\s/g, " ")).toBe("R$ 1.000,00 a R$ 1.500,00");
    expect(describePrice(proposalSchema.parse({ kind: "after_visit" }))).toBe("Preço após visita técnica");
  });

  it("converte valores digitados em centavos", () => {
    expect(parseBRL("1.250,50")).toBe(125050);
    expect(parseBRL("R$ 300")).toBe(30000);
    expect(parseBRL("abc")).toBeNull();
  });
});

describe("telefone", () => {
  it("aceita celular e fixo com DDD, com ou sem +55", () => {
    expect(isValidBrazilPhone("(47) 99999-1234")).toBe(true);
    expect(isValidBrazilPhone("+55 47 3344-5566")).toBe(true);
    expect(isValidBrazilPhone("99999-1234")).toBe(false);
    expect(isValidBrazilPhone("123")).toBe(false);
  });
});

describe("formulário de proposta", () => {
  const base = { amount: "", amountMax: "", includesMaterial: false, estimatedDays: "", conditions: "" };
  it("converte valor fechado em centavos", async () => {
    const { toProposal } = await import("./proposal");
    const r = toProposal({ ...base, kind: "fixed", amount: "1.250,50", estimatedDays: "3" });
    expect(r.ok && r.data).toMatchObject({ kind: "fixed", amountCents: 125050, estimatedDays: 3 });
  });
  it("aponta o campo certo quando a faixa está invertida ou vazia", async () => {
    const { toProposal } = await import("./proposal");
    const inverted = toProposal({ ...base, kind: "estimate", amount: "2000", amountMax: "1000" });
    expect(!inverted.ok && inverted.errors.amountMax).toMatch(/máximo/);
    const empty = toProposal({ ...base, kind: "fixed" });
    expect(!empty.ok && empty.errors.amount).toBeTruthy();
  });
  it("visita técnica não pede valor", async () => {
    const { toProposal } = await import("./proposal");
    const r = toProposal({ ...base, kind: "after_visit", amount: "abc" });
    expect(r.ok && r.data.kind).toBe("after_visit");
  });
});
