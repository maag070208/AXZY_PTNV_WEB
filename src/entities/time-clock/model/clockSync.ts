import { i18n } from "@shared/i18n";

/** Resultado de una baja o alta en un reloj (lo devuelve la API por cada reloj). */
export interface ClockSyncResult {
  serial: string;
  name: string;
  ok: boolean;
  code?: string;
}

/**
 * Mensaje corto para el usuario sobre lo que pasó en cada reloj. Un reloj de solo lectura
 * no es un error: la baja o el alta quedan pendientes ahí y se dice explícitamente.
 */
export const describeClockSync = (results: ClockSyncResult[], action: "baja" | "alta"): string | null => {
  if (results.length === 0) return null;
  return results
    .map((r) => {
      if (r.ok) return i18n.t(`time-clock:clockSync.${action}Done`, { clock: r.name });
      if (r.code === "TIME_CLOCK_READ_ONLY") return i18n.t(`time-clock:clockSync.${action}Pending`, { clock: r.name });
      if (r.code === "TIME_CLOCK_NO_RESPONSE") return i18n.t(`time-clock:clockSync.${action}NoResponse`, { clock: r.name });
      return i18n.t("time-clock:clockSync.failed", { clock: r.name });
    })
    .join(" · ");
};

export interface ClockSyncOutcome {
  /** null = no había nada que hacer en ningún reloj. */
  message: string | null;
  /** Algún reloj no se pudo actualizar: conviene volver a intentarlo. */
  failed: boolean;
}

/**
 * Corre el alta o la baja en los relojes. Nunca lanza: un reloj que falla no
 * deshace lo que ya se guardó en el sistema.
 */
export const runClockSync = async (
  run: () => Promise<{ results: ClockSyncResult[] }>,
  action: "baja" | "alta"
): Promise<ClockSyncOutcome> => {
  try {
    const { results } = await run();
    return {
      message: describeClockSync(results, action),
      failed: results.some((r) => !r.ok && r.code !== "TIME_CLOCK_READ_ONLY"),
    };
  } catch {
    return { message: i18n.t(`time-clock:clockSync.${action}RequestFailed`), failed: true };
  }
};
