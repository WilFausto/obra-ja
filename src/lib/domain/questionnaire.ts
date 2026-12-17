/**
 * Validação das respostas da solicitação guiada.
 *
 * As perguntas vêm do banco (tabela `questions`), então o validador é montado
 * em tempo de execução a partir da definição de cada pergunta.
 */
import { z } from "zod";

export type QuestionType = "text" | "number" | "choice" | "multi_choice" | "boolean" | "date";

export interface Question {
  key: string;
  label: string;
  type: QuestionType;
  required: boolean;
  options?: string[] | null;
  unit?: string | null;
  minValue?: number | null;
  maxValue?: number | null;
}

const MAX_TEXT = 1000;

function schemaFor(q: Question): z.ZodType {
  switch (q.type) {
    case "text":
      return z
        .string()
        .trim()
        .min(1, "Responda esta pergunta")
        .max(MAX_TEXT, `Use até ${MAX_TEXT} caracteres`);
    case "number": {
      let n = z.number({ error: "Informe um número" }).finite();
      if (q.minValue != null) n = n.min(q.minValue, `O mínimo é ${q.minValue}`);
      if (q.maxValue != null) n = n.max(q.maxValue, `O máximo é ${q.maxValue}`);
      return n;
    }
    case "boolean":
      return z.boolean({ error: "Escolha sim ou não" });
    case "date":
      return z.iso.date({ error: "Informe uma data válida" });
    case "choice": {
      const opts = q.options ?? [];
      return z.string().refine((v) => opts.includes(v), "Escolha uma das opções");
    }
    case "multi_choice": {
      const opts = q.options ?? [];
      return z
        .array(z.string().refine((v) => opts.includes(v), "Opção inválida"))
        .min(1, "Escolha pelo menos uma opção")
        .refine((arr) => new Set(arr).size === arr.length, "Opção repetida");
    }
  }
}

/** Monta o validador de um questionário inteiro. Chaves desconhecidas são recusadas. */
export function buildAnswersSchema(questions: readonly Question[]) {
  const shape: Record<string, z.ZodType> = {};
  for (const q of questions) {
    const s = schemaFor(q);
    shape[q.key] = q.required ? s : s.optional();
  }
  return z.strictObject(shape);
}

export type AnswerErrors = Record<string, string>;

/** Valida e devolve as respostas limpas ou os erros por pergunta, em português. */
export function validateAnswers(
  questions: readonly Question[],
  answers: unknown,
): { ok: true; data: Record<string, unknown> } | { ok: false; errors: AnswerErrors } {
  const result = buildAnswersSchema(questions).safeParse(answers);
  if (result.success) return { ok: true, data: result.data as Record<string, unknown> };

  const errors: AnswerErrors = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0];
    const field = typeof key === "string" ? key : "_";
    if (errors[field]) continue;
    errors[field] =
      issue.code === "invalid_type" && issue.input === undefined
        ? "Responda esta pergunta"
        : issue.code === "unrecognized_keys"
          ? "Pergunta desconhecida"
          : issue.message;
  }
  return { ok: false, errors };
}
