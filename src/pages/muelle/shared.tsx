/* eslint-disable react-refresh/only-export-components */
import { ITBadget } from "@axzydev/axzy_ui_system";
import { FaSearch } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { dyn } from "@shared/i18n/dyn";
import { resolveImageUrl } from "@entities/muelle";
import type {
  MuelleAnnouncementImage,
  MuelleOrderDetail,
  MuellePriority,
  MuelleQuotationStatus,
  MuelleSignature,
  MuelleStatus,
} from "@entities/muelle";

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
  received: "success",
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

/** Pasos de firma de una orden, en orden. */
export const ORDER_STEPS = ["solicitante", "head", "purchasing", "direction"] as const;
export type OrderStep = (typeof ORDER_STEPS)[number];

/** Paso que tiene la orden en sus manos según su estado (null si ya no está en firmas). */
export const CURRENT_STEP: Record<MuelleStatus, OrderStep | null> = {
  pending_head: "head",
  pending_purchasing: "purchasing",
  pending_direction: "direction",
  authorized: null,
  fulfilled: null,
  received: null,
  rejected: null,
  cancelled: null,
};

/** Última firma de un paso (el historial solo crece; la más reciente manda). */
export const latestSignature = (signatures: MuelleSignature[], step: string): MuelleSignature | null =>
  [...signatures].reverse().find((signature) => signature.step === step) ?? null;

/** Ruta de firmas en vertical: firmado, pendiente aquí o por venir. */
export function MuelleSignatureTimeline({ order }: { order: Pick<MuelleOrderDetail, "status" | "signatures"> }) {
  const { t, i18n } = useTranslation("muelle");
  const tr = dyn(t);
  const current = CURRENT_STEP[order.status] ?? null;
  return (
    <ol className="flex flex-col">
      {ORDER_STEPS.map((step, index) => {
        const signature = latestSignature(order.signatures, step);
        const rejected = signature?.action === "rejected" || signature?.action === "cancelled";
        const pending = !signature && current === step;
        const circle = rejected
          ? "bg-rose-600 text-white"
          : signature
            ? "bg-[#2f6f6a] text-white"
            : pending
              ? "bg-[#152b4a] text-white"
              : "bg-slate-200 text-slate-500";
        const hint = signature
          ? `${signature.personName} · ${formatDateTime(signature.createdAt, i18n.language)}`
          : pending
            ? t("orders.detail.pendingHere")
            : tr(`orders.stepHint.${step}`);
        return (
          <li key={step} className="relative flex gap-3 pb-4 last:pb-0">
            {index < ORDER_STEPS.length - 1 && (
              <span className="absolute left-[13px] top-7 h-[calc(100%-24px)] w-px bg-slate-200" aria-hidden />
            )}
            <span className={`relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-bold ${circle}`}>
              {rejected ? "✕" : signature ? "✓" : index + 1}
            </span>
            <span className="min-w-0 pt-0.5">
              <span className="block text-[13px] font-bold text-slate-800">{tr(`step.${step}`)}</span>
              <span className={`block text-[12px] ${pending ? "font-semibold text-[#152b4a]" : "text-slate-500"}`}>{hint}</span>
              {signature?.comment && (
                <span className="mt-0.5 block text-[12px] italic text-slate-600">“{signature.comment}”</span>
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Buscador de las listas de Muelle: blanco con borde, visible sobre el fondo gris. */
export function MuelleSearchBox({
  name,
  value,
  placeholder,
  onChange,
}: {
  name: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex w-72 max-w-full items-center gap-2 rounded-xl border border-slate-200! bg-white px-3 py-2.5 text-slate-400 focus-within:border-[#1f5a73]!">
      <FaSearch size={12} aria-hidden />
      <input
        name={name}
        type="search"
        value={value}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full border-0! bg-transparent! p-0! text-[13px] text-slate-800 outline-none placeholder:text-slate-400"
      />
    </label>
  );
}

export function MuelleQuotationStatusBadge({ status }: { status: MuelleQuotationStatus }) {
  const { t } = useTranslation("muelle");
  return (
    <ITBadget color={QUOTATION_COLOR[status] ?? "gray"} size="sm">
      {dyn(t)(`quotations.status.${status}`)}
    </ITBadget>
  );
}

/** Tipos y tamaño de la imagen de un aviso (debe coincidir con la API). */
export const ANNOUNCEMENT_IMAGE_MIMES = ["image/jpeg", "image/png", "image/webp"];
export const ANNOUNCEMENT_IMAGE_MAX_BYTES = 5 * 1024 * 1024;

/**
 * Imagen de un aviso: se ve completa (`object-contain`) con tope de alto y, al
 * hacer clic, se abre a tamaño completo en otra pestaña. `alt` = título del aviso.
 */
export function AnnouncementImage({
  image,
  title,
  maxHeightClass = "max-h-72",
}: {
  image: MuelleAnnouncementImage;
  title: string;
  maxHeightClass?: string;
}) {
  const src = resolveImageUrl(image.url);
  return (
    <a
      href={src}
      target="_blank"
      rel="noopener noreferrer"
      className="block overflow-hidden rounded-xl border border-slate-200! bg-slate-50"
    >
      <img
        src={src}
        alt={title}
        loading="lazy"
        width={image.width ?? undefined}
        height={image.height ?? undefined}
        className={`mx-auto block w-full object-contain ${maxHeightClass}`}
      />
    </a>
  );
}
