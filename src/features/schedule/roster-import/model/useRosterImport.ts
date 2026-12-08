import { useCallback, useRef, useState } from "react";
import { scheduleApi, type RosterImportPreview, type RosterImportResult } from "@entities/schedule";

/** Paso del asistente: subir el archivo, revisar la cuadrícula, listo. */
export type RosterImportStep = "upload" | "review" | "done";

const errorMessage = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * Asistente de la carga del rol semanal desde Excel (calcado del de cocina).
 * El archivo se conserva entre pasos porque la confirmación lo vuelve a mandar:
 * el servidor re-resuelve el archivo real en una transacción.
 */
export const useRosterImport = (weekDate: string, onImported: (result: RosterImportResult) => void) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<RosterImportStep>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<RosterImportPreview | null>(null);
  const [result, setResult] = useState<RosterImportResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = useCallback(() => {
    setStep("upload");
    setFile(null);
    setPreview(null);
    setResult(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = "";
  }, []);

  /** Paso 1: sube el archivo y trae la previsualización (no escribe nada). */
  const selectFile = useCallback(
    async (selected: File | null) => {
      if (!selected) return;
      setLoading(true);
      setError(null);
      try {
        const data = await scheduleApi.rosterImportPreview(selected, weekDate);
        setFile(selected);
        setPreview(data);
        setStep("review");
      } catch (e) {
        setError(errorMessage(e));
        setPreview(null);
        setStep("upload");
      } finally {
        setLoading(false);
        if (inputRef.current) inputRef.current.value = "";
      }
    },
    [weekDate]
  );

  /** Paso 2: confirma (las filas sin errores; el servidor vuelve a resolver todo). */
  const confirm = useCallback(async () => {
    if (!file) return;
    setConfirming(true);
    setError(null);
    try {
      const data = await scheduleApi.rosterImport(file, weekDate);
      setResult(data);
      setStep("done");
      onImported(data);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setConfirming(false);
    }
  }, [file, weekDate, onImported]);

  /** Descarga la plantilla de la semana y el departamento elegidos. */
  const downloadTemplate = useCallback(
    async (departmentId?: string) => {
      setError(null);
      try {
        const blob = await scheduleApi.rosterTemplate(weekDate, departmentId);
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `rol-semanal-${weekDate}.xlsx`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
      } catch (e) {
        setError(errorMessage(e));
      }
    },
    [weekDate]
  );

  return { inputRef, step, file, preview, result, loading, confirming, error, setError, selectFile, confirm, reset, downloadTemplate };
};

export type UseRosterImport = ReturnType<typeof useRosterImport>;
