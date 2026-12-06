import { api } from "@shared/api/client";
import { tableRequest, type ITDataTableFetchParamsPost } from "@shared/api/table";
import type {
  AvailableRoom,
  ReservationEvent,
  ReservationGuest,
  ReservationGuestInput,
  ReservationPass,
  WalkInInput,
  ReceptionDashboard,
  ReservationDetail,
  ReservationInput,
  ReservationRow,
  RoomTypeOption,
} from "../model/types";

const BASE = "/reception";

/**
 * Cliente del módulo Recepción. Sigue el contrato de `RECEPCION.md`: la API
 * revalida `reception.view` / `reception.manage` en cada ruta.
 */
export const receptionApi = {
  dashboard: (date?: string) =>
    api.get<ReceptionDashboard>(`${BASE}/dashboard${date ? `?date=${encodeURIComponent(date)}` : ""}`),

  table: (params: ITDataTableFetchParamsPost) =>
    tableRequest<ReservationRow>(`${BASE}/reservations/table`, params),

  get: (id: string) => api.get<ReservationDetail>(`${BASE}/reservations/${id}`),

  create: (input: ReservationInput) => api.post<ReservationDetail>(`${BASE}/reservations`, input),

  update: (id: string, input: ReservationInput) =>
    api.patch<ReservationDetail>(`${BASE}/reservations/${id}`, input),

  checkIn: (id: string, roomId?: string | null) =>
    api.post<ReservationDetail>(`${BASE}/reservations/${id}/check-in`, { roomId: roomId ?? null }),

  /** Aparta (o extiende el apartado de) una habitación para una reserva PENDING. */
  hold: (id: string, roomId: string, minutes?: number) =>
    api.post<ReservationDetail>(`${BASE}/reservations/${id}/hold`, { roomId, minutes }),

  /** Confirma el apartado (pago aprobado) y libera el vencimiento. */
  confirm: (id: string) => api.post<ReservationDetail>(`${BASE}/reservations/${id}/confirm`, {}),

  checkOut: (id: string) => api.post<ReservationDetail>(`${BASE}/reservations/${id}/check-out`, {}),

  cancel: (id: string, reason?: string | null) =>
    api.post<ReservationDetail>(`${BASE}/reservations/${id}/cancel`, { reason: reason ?? null }),

  /**
   * Habitaciones `AVAILABLE`; sin `from`/`to`, todas. El check-in las pide con
   * las fechas de la reserva y el alta de reservas las usa como respaldo del
   * catálogo de tipos si la sesión no puede leer `/hotel/room-types`.
   */
  availableRooms: (from?: string, to?: string) => {
    const query = new URLSearchParams();
    if (from) query.set("from", from.slice(0, 10));
    if (to) query.set("to", to.slice(0, 10));
    const suffix = query.size > 0 ? `?${query.toString()}` : "";
    return api.get<AvailableRoom[]>(`${BASE}/rooms/available${suffix}`);
  },

  /** Tipos de habitación activos para el alta (mismo permiso de Recepción). */
  roomTypes: () => api.get<RoomTypeOption[]>(`${BASE}/room-types`),

  // --- Fase 1 (mostrador) ---

  walkIn: (input: WalkInInput) => api.post<ReservationDetail>(`${BASE}/walk-in`, input),

  guests: (id: string) => api.get<ReservationGuest[]>(`${BASE}/reservations/${id}/guests`),

  addGuest: (id: string, input: ReservationGuestInput) =>
    api.post<ReservationGuest>(`${BASE}/reservations/${id}/guests`, input),

  removeGuest: (id: string, guestId: string) =>
    api.delete<unknown>(`${BASE}/reservations/${id}/guests/${guestId}`),

  noShow: (id: string, reason?: string | null) =>
    api.post<ReservationDetail>(`${BASE}/reservations/${id}/no-show`, { reason: reason || undefined }),

  moveRoom: (id: string, roomId: string, reason?: string | null) =>
    api.post<ReservationDetail>(`${BASE}/reservations/${id}/move-room`, { roomId, reason: reason || undefined }),

  earlyCheckIn: (id: string, enabled: boolean) =>
    api.post<ReservationDetail>(`${BASE}/reservations/${id}/early-check-in`, { enabled }),

  lateCheckOut: (id: string, time: string | null) =>
    api.post<ReservationDetail>(`${BASE}/reservations/${id}/late-checkout`, { time }),

  /** Genera (o regenera) el pase exprés de la reserva. */
  pass: (id: string) => api.post<ReservationPass>(`${BASE}/reservations/${id}/pass`, {}),

  /** Busca la reserva por el código del pase (404 `PASS_NOT_FOUND`, 410 `PASS_EXPIRED`). */
  passLookup: (code: string) => api.get<ReservationDetail>(`${BASE}/passes/${encodeURIComponent(code)}`),

  events: (id: string) => api.get<ReservationEvent[]>(`${BASE}/reservations/${id}/events`),
};
