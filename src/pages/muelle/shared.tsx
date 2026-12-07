/* eslint-disable react-refresh/only-export-components */
import { ITBadget } from "@axzydev/axzy_ui_system";
import { useTranslation } from "react-i18next";
import { dyn } from "@shared/i18n/dyn";
import type { MuellePriority, MuelleQuotationStatus, MuelleStatus } from "@entities/muelle";

export const MUELLE_PAGE_CLASS = "m-0! p-0! px-8! min-w-full! pb-12!";

export const round2 = (value: number): number =>
  Math.round((value + Number.EPSILON) * 100) / 100;

export const localeOf = (language: string): string =>
  language.startsWith("en") ? "en-US" : "es-MX";

export const money = (value: number | null | undefined, language: string): string =>
  value === null || value === undefined
    ? "—"
    : new Intl.NumberFormat(localeOf(language), {
        style: "currency",
        currency: "MXN",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(value);

export const formatDate = (value: string | Date | null, language: string): string => {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(localeOf(language), {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

export const formatDateTime = (value: string | Date | null, language: string): string => {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(localeOf(language), {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export const formatBytes = (bytes: number): string =>
  bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;

export const errorMessage = (err: unknown): string =>
  err instanceof Error ? err.message : String(err);

const STATUS_COLOR: Record<MuelleStatus, "warning" | "info" | "success" | "danger" | "gray"> = {
  pending_head: "warning",
  pending_purchasing: "warning",
  pending_direction: "info",
  authorized: "info",
  fulfilled: "success",
  rejected: "danger",
  cancelled: "gray",
};

export function MuelleStatusBadge({ status }: { status: MuelleStatus }) {
  const { t } = useTranslation("muelle");
  return (
    <ITBadget color={STATUS_COLOR[status] ?? "gray"} size="sm">
      {dyn(t)(`status.${status}`)}
    </ITBadget>
  );
}

const PRIORITY_COLOR: Record<MuellePriority, "danger" | "warning" | "gray"> = {
  Urgente: "danger",
  Alta: "warning",
  Media: "gray",
  Baja: "gray",
};

export function MuellePriorityBadge({ priority }: { priority: MuellePriority }) {
  const { t } = useTranslation("muelle");
  return (
    <ITBadget color={PRIORITY_COLOR[priority] ?? "gray"} size="sm">
      {dyn(t)(`priority.${priority}`)}
    </ITBadget>
  );
}

const QUOTATION_COLOR: Record<MuelleQuotationStatus, "warning" | "info" | "success" | "danger" | "gray"> = {
  requested: "warning",
  in_review: "info",
  ready: "success",
  ordered: "success",
  cancelled: "gray",
};

export function MuelleQuotationStatusBadge({ status }: { status: MuelleQuotationStatus }) {
  const { t } = useTranslation("muelle");
  return (
    <ITBadget color={QUOTATION_COLOR[status] ?? "gray"} size="sm">
      {dyn(t)(`quotations.status.${status}`)}
    </ITBadget>
  );
}
