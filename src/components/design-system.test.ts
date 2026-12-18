/**
 * Guarda do design system (docs/DESIGN_SYSTEM.md).
 *
 * 1. Contraste: todo par de texto/fundo usado no site atinge WCAG AA
 *    (4,5:1 para texto, 3:1 para bordas de campos e ícones de estado).
 * 2. Padronização: nenhuma tela usa cores da paleta padrão do Tailwind,
 *    tamanhos de fonte fora da escala ou cores soltas (#hex).
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "..");
const css = readFileSync(join(ROOT, "app/globals.css"), "utf8");

const tokens = Object.fromEntries(
  [...css.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2].toLowerCase()]),
);

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(fg: string, bg: string) {
  const [a, b] = [luminance(tokens[fg]), luminance(tokens[bg])].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}

// [texto, fundo] efetivamente usados nas telas.
const TEXT_PAIRS: [string, string][] = [
  ...["ink", "ink-soft", "ink-muted", "brand-700", "brand-800", "brand-900"].flatMap(
    (fg) => ["surface", "canvas"].map((bg) => [fg, bg] as [string, string]),
  ),
  ["ink", "surface-muted"],
  ["ink-soft", "surface-muted"],
  ["ink-soft", "surface-sunken"],
  ["placeholder", "surface"],
  ["white", "brand-700"],
  ["white", "brand-800"],
  ["white", "brand-950"],
  ["brand-100", "brand-700"],
  ["brand-50", "brand-700"],
  ["brand-800", "brand-50"],
  ["brand-800", "brand-100"],
  ["brand-900", "brand-50"],
  ["brand-950", "brand-50"],
  ["success-800", "success-50"],
  ["warning-800", "warning-50"],
  ["warning-900", "warning-50"],
  ["danger-700", "surface"],
  ["danger-700", "canvas"],
  ["danger-800", "danger-50"],
];

// Bordas de campos, contorno de foco e marcadores de estado (WCAG 1.4.11: 3:1).
const NON_TEXT_PAIRS: [string, string][] = [
  ["line-strong", "surface"],
  ["line-strong", "brand-50"],
  ["focus", "surface"],
  ["focus", "canvas"],
  ["brand-700", "surface"],
  ["danger-700", "surface"],
  ["success-600", "success-50"],
];

describe("design system: contraste WCAG AA", () => {
  it("lê os tokens de cor do globals.css", () => {
    expect(Object.keys(tokens).length).toBeGreaterThan(20);
  });

  it.each(TEXT_PAIRS)("texto %s sobre %s tem pelo menos 4,5:1", (fg, bg) => {
    expect(tokens[fg], fg).toBeDefined();
    expect(tokens[bg], bg).toBeDefined();
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(NON_TEXT_PAIRS)("elemento %s sobre %s tem pelo menos 3:1", (fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(3);
  });
});

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) && !name.endsWith(".test.ts") ? [path] : [];
  });
}

const TAILWIND_PALETTES =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";

const FORBIDDEN: { rule: string; pattern: RegExp }[] = [
  {
    rule: "cor da paleta padrão do Tailwind (use os tokens: brand, ink, line, success...)",
    pattern: new RegExp(`\\b(?:[a-z-]+:)*(?:text|bg|border|ring|outline|accent|fill|stroke|divide|from|to|via|decoration)-(?:${TAILWIND_PALETTES})-\\d{2,3}\\b`),
  },
  {
    rule: "tamanho de fonte fora da escala (use text-caption, text-body, text-lead, text-title, text-headline)",
    pattern: /\btext-(?:xs|sm|base|lg|xl|[2-9]xl)\b/,
  },
  { rule: "cor solta em classe (use um token)", pattern: /\b(?:text|bg|border)-\[#/ },
];

describe("design system: padronização das telas", () => {
  const files = sourceFiles(ROOT);

  it("encontra os arquivos das telas", () => {
    expect(files.length).toBeGreaterThan(20);
  });

  it.each(FORBIDDEN)("nenhum arquivo usa $rule", ({ pattern }) => {
    const offenders = files.flatMap((file) =>
      readFileSync(file, "utf8")
        .split("\n")
        .map((line, i) => ({ line, i }))
        .filter(({ line }) => pattern.test(line))
        .map(({ line, i }) => `${file.slice(ROOT.length + 1)}:${i + 1}  ${line.trim()}`),
    );
    expect(offenders).toEqual([]);
  });
});
