import type { ClockConnection } from "./summary";
import type { TimeClockDevice } from "./types";

/** Estado de la sincronización de un reloj (para su insignia). */
export type TimeClockState = "paused" | "running" | "error" | "ok" | "pending";

const STATE_OF: Record<ClockConnection, TimeClockState> = {
  ONLINE: "ok",
  NO_RESPONSE: "error",
  PAUSED_CREDENTIALS: "paused",
  STALE: "pending",
  NOT_READ: "pending",
};

export const clockStatus = (clock: TimeClockDevice): TimeClockState => {
  // Solo la primera carga se anuncia como estado: la copia de cada 5 minutos no cambia si está en línea.
  if (clock.inProgress && !clock.syncedAt) return "running";
  return STATE_OF[clock.connection];
};

/** Color de la insignia de cada estado. */
export const CLOCK_STATUS_COLOR: Record<TimeClockState, "success" | "warning" | "danger" | "gray" | "info"> = {
  paused: "danger",
  running: "info",
  // `error` es "Sin conexión" (el último intento no conectó): rojo, no ámbar.
  error: "danger",
  ok: "success",
  pending: "warning",
};
