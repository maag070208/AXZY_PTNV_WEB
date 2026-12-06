import { dateLocale } from "@shared/i18n";
import { parseLocalDay, toDayString } from "@shared/utils/dates";
import type { CashSessionSummary } from "./model/types";

/** Dinero en pesos, como el resto de la app (hotel-linen, cocina). */
export const money = (value: number): string =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(value);

/** Dinero en la moneda indicada (acepta decimal en texto); las cifras siempre llevan MXN/USD. */
export const moneyIn = (value: string | number | null | undefined, currency: string = "MXN"): string => {
  const amount = Number(value ?? 0);
  const formatted = new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: currency === "USD" ? "USD" : "MXN",
  }).format(Number.isFinite(amount) ? amount : 0);
  return `${formatted} ${currency}`;
};

/** Texto decimal → número (solo para mostrar y sugerir; el API calcula con Decimal). */
export const num = (value: string | number | null | undefined): number => {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
};

/** Redondeo a 2 decimales half-up. */
export const round2 = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;

/** Día de calendario (`AAAA-MM-DD` o ISO) → `dd/mm/aaaa`, sin correr el día. */
export const fmtDay = (value: string | null | undefined): string => {
  const date = parseLocalDay(value);
  return date
    ? date.toLocaleDateString(dateLocale(), { day: "2-digit", month: "2-digit", year: "numeric" })
    : "—";
};

/** Instante ISO → fecha y hora local. */
export const fmtDateTime = (value: string | null | undefined): string => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString(dateLocale(), { dateStyle: "short", timeStyle: "short" });
};

export const todayStr = (): string => toDayString(new Date());

/** Suma días a un día de calendario (`AAAA-MM-DD`). */
export const shiftDay = (value: string, days: number): string => {
  const date = parseLocalDay(value) ?? new Date();
  date.setDate(date.getDate() + days);
  return toDayString(date);
};

/** Noches entre dos días de calendario (0 si falta alguna o la salida no es posterior). */
export const nightsBetween = (arrival: string, departure: string): number => {
  const from = parseLocalDay(arrival);
  const to = parseLocalDay(departure);
  if (!from || !to) return 0;
  return Math.round((to.getTime() - from.getTime()) / 86_400_000);
};

/** Nombre legible de un campo que puede venir como texto o como objeto. */
export const labelOf = (value: string | { name?: string } | null | undefined): string => {
  if (!value) return "";
  return typeof value === "string" ? value : value.name ?? "";
};

/** Código HTTP de un error del API (`ApiError.status`), 0 si no lo trae. */
export const errorStatus = (err: unknown): number => (err as { status?: number }).status ?? 0;

/** Código de negocio de un error del API (`ApiError.code`). */
export const errorCode = (err: unknown): string | undefined => (err as { code?: string }).code;

/** Convierte un monto entre MXN y USD con el tipo de cambio (MXN por 1 USD) de la caja. */
export const convertAmount = (amount: number, from: string, to: string, usdRate: number): number => {
  if (from === to || usdRate <= 0) return round2(amount);
  return round2(from === "USD" ? amount * usdRate : amount / usdRate);
};

/** Esperado en efectivo por moneda: fondo + cobros − reembolsos (el API lo recalcula al cerrar). */
export const expectedCash = (session: CashSessionSummary) => ({
  mxn: round2(num(session.openingMxn) + num(session.totals.cashMxn) - num(session.totals.refundsCashMxn)),
  usd: round2(num(session.openingUsd) + num(session.totals.cashUsd) - num(session.totals.refundsCashUsd)),
});

/** Fracción 0..1 → porcentaje con un decimal (ocupación). */
export const pct = (fraction: number): string => `${(fraction * 100).toFixed(1)}%`;
