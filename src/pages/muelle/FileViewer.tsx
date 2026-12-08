import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { FaDownload, FaExternalLinkAlt, FaFileAlt, FaTimes } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { saveBlob } from "@entities/muelle";
import { errorMessage } from "./shared";

/** Archivo a mostrar: título visible, nombre real y cómo traerlo de la API. */
export interface ViewerFile {
  title: string;
  fileName: string;
  load: () => Promise<Blob>;
}

type Kind = "pdf" | "image" | "text" | "other";

const EXTENSION_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  svg: "image/svg+xml",
  txt: "text/plain",
  csv: "text/plain",
};

/** El tipo que manda la API puede venir vacío o genérico; la extensión lo completa. */
const typeOf = (blob: Blob, fileName: string): string => {
  if (blob.type && blob.type !== "application/octet-stream") return blob.type;
  const extension = fileName.split(".").pop()?.toLowerCase() ?? "";
  return EXTENSION_TYPES[extension] ?? "application/octet-stream";
};

const kindOf = (type: string): Kind => {
  if (type === "application/pdf") return "pdf";
  if (type.startsWith("image/")) return "image";
  if (type.startsWith("text/")) return "text";
  return "other";
};

/**
 * Visor dentro de la app: PDF con el visor del navegador (páginas, zoom, búsqueda),
 * imágenes y texto. Lo demás (Word, Excel…) se ofrece para descargar.
 */
export function MuelleFileViewer({ file, onClose }: { file: ViewerFile | null; onClose: () => void }) {
  const { t } = useTranslation(["muelle", "common"]);
  const [state, setState] = useState<{ blob: Blob; url: string; kind: Kind } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!file) return undefined;
    let alive = true;
    let url: string | null = null;
    setState(null);
    setError(null);
    file
      .load()
      .then((raw) => {
        if (!alive) return;
        const type = typeOf(raw, file.fileName);
        const blob = raw.type === type ? raw : new Blob([raw], { type });
        url = URL.createObjectURL(blob);
        setState({ blob, url, kind: kindOf(type) });
      })
      .catch((err) => alive && setError(errorMessage(err)));
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [file]);

  useEffect(() => {
    if (!file) return undefined;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [file, onClose]);

  if (!file) return null;

  const download = () => state && saveBlob(state.blob, file.fileName);

  // Portal al <body>: así queda por encima de la barra superior y el menú de la app.
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={file.title}
      className="fixed inset-0 z-[10000] flex flex-col bg-slate-950/80 p-0 sm:p-6"
      onClick={onClose}
    >
      <div
        className="mx-auto flex h-full w-full max-w-6xl flex-col overflow-hidden bg-white shadow-2xl sm:rounded-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex items-center gap-3 border-b border-slate-200! bg-[#173f52] px-4 py-3 text-white">
          <FaFileAlt size={14} aria-hidden className="shrink-0 opacity-80" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-bold">{file.title}</p>
            <p className="truncate text-[11px] opacity-70">{file.fileName}</p>
          </div>
          {state && (
            <>
              <a
                href={state.url}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden items-center gap-1.5 rounded-lg px-3 py-2 text-[12px] font-semibold text-white! hover:bg-white/10 sm:flex"
              >
                <FaExternalLinkAlt size={10} /> {t("viewer.newTab")}
              </a>
              <button
                type="button"
                onClick={download}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-white/15! px-3 py-2 text-[12px] font-semibold text-white! hover:bg-white/25!"
              >
                <FaDownload size={10} /> {t("manuals.download")}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common:actions.close")}
            className="cursor-pointer rounded-lg bg-transparent! p-2 text-white! hover:bg-white/10!"
          >
            <FaTimes size={14} />
          </button>
        </header>

        <div className="relative flex-1 bg-slate-100">
          {error && <p className="p-6 text-[13px] text-rose-700">{error}</p>}
          {!error && !state && (
            <p className="p-6 text-[13px] text-slate-500">{t("common:actions.loading")}</p>
          )}
          {state?.kind === "pdf" && (
            <iframe title={file.title} src={state.url} className="absolute inset-0 h-full w-full border-0" />
          )}
          {state?.kind === "text" && (
            <iframe title={file.title} src={state.url} className="absolute inset-0 h-full w-full border-0 bg-white" />
          )}
          {state?.kind === "image" && (
            <div className="absolute inset-0 flex items-center justify-center overflow-auto p-4">
              <img src={state.url} alt={file.title} className="max-h-full max-w-full object-contain" />
            </div>
          )}
          {state?.kind === "other" && (
            <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
              <FaFileAlt size={36} className="text-slate-400" aria-hidden />
              <p className="max-w-sm text-[13px] text-slate-600">{t("viewer.noPreview")}</p>
              <button
                type="button"
                onClick={download}
                className="flex cursor-pointer items-center gap-2 rounded-xl bg-[#152b4a]! px-4 py-2.5 text-[13px] font-bold text-white!"
              >
                <FaDownload size={11} /> {t("manuals.download")}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
