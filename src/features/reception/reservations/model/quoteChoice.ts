import type { Currency, Quote, QuotePackage, QuoteRate } from "./types";

/** Qué precio se aplica: la tarifa manual de siempre, una tarifa o un paquete de la cotización. */
export type Resolved =
  | { kind: "manual" }
  | { kind: "rate"; rate: QuoteRate }
  | { kind: "package"; pkg: QuotePackage };

/**
 * Traduce la elección de la pantalla (`"manual"`, `"rate:ID"`, `"package:ID"` o
 * `""` = sin elegir) a la opción vigente. Sin elegir toma la primera tarifa
 * aplicable (la cotización ya viene ordenada por prioridad y total).
 */
export const resolveChoice = (quote: Quote | null, choice: string): Resolved => {
  if (!quote || !quote.available) return { kind: "manual" };
  if (choice === "manual") return { kind: "manual" };
  if (choice.startsWith("rate:")) {
    const rate = quote.rates.find((item) => item.rateId === choice.slice(5) && item.minNightsOk);
    if (rate) return { kind: "rate", rate };
  }
  if (choice.startsWith("package:")) {
    const pkg = quote.packages.find((item) => item.packageId === choice.slice(8));
    if (pkg) return { kind: "package", pkg };
  }
  const first = quote.rates.find((item) => item.minNightsOk);
  return first ? { kind: "rate", rate: first } : { kind: "manual" };
};

/** Total y moneda de la opción elegida (`null` si es manual: lo calcula la pantalla). */
export const resolvedTotal = (resolved: Resolved): { total: number; currency: Currency } | null =>
  resolved.kind === "rate"
    ? { total: resolved.rate.total, currency: resolved.rate.currency }
    : resolved.kind === "package"
      ? { total: resolved.pkg.price, currency: resolved.pkg.currency }
      : null;
