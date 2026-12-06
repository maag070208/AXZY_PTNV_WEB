/**
 * Contrato de Recepción (`RECEPCION.md`). La API es la misma del sistema;
 * estas formas son las que devuelve `/reception`.
 */

export const RESERVATION_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "CHECKED_IN",
  "CHECKED_OUT",
  "CANCELLED",
  "NO_SHOW",
  "EXPIRED",
] as const;

export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];

/** Estados en los que la reserva todavía se puede editar, cancelar o recibir. */
export const RESERVATION_OPEN_STATUSES: readonly ReservationStatus[] = ["PENDING", "CONFIRMED"];

/** Una referencia a una habitación, tal como la resume el API. */
export interface ReservationRoomRef {
  id: string;
  number: string;
  /** El API manda el nombre del tipo; se tolera el objeto por si cambia. */
  type?: string | { id?: string; name?: string };
}

export interface ReservationRoomTypeRef {
  id: string;
  name: string;
}

/** Fila de `POST /reception/reservations/table` y de los tableros del día. */
export interface ReservationRow {
  id: string;
  folio: string;
  status: ReservationStatus;
  guestName: string;
  guestEmail: string | null;
  guestPhone: string | null;
  adults: number;
  children: number;
  arrivalDate: string;
  departureDate: string;
  nights: number;
  nightlyRate: number;
  totalAmount: number;
  room: ReservationRoomRef | null;
  roomType: ReservationRoomTypeRef | null;
  /** Fin del apartado (solo PENDING); `null` si no expira. */
  holdExpiresAt: string | null;
  createdAt: string;
}

/** Detalle de `GET /reception/reservations/:id`. */
export interface ReservationDetail extends ReservationRow {
  guestDocument?: string | null;
  channel?: string | null;
  notes?: string | null;
  checkedInAt?: string | null;
  checkedOutAt?: string | null;
  cancelledAt?: string | null;
  cancelReason?: string | null;
  createdBy?: { id: string; name: string } | null;
  /** Fase 1: pase exprés (6 dígitos), marcas y acompañantes. */
  passCode?: string | null;
  earlyCheckIn?: boolean;
  lateCheckOutTime?: string | null;
  noShowAt?: string | null;
  noShowReason?: string | null;
  guests?: ReservationGuest[];
}

/** Acompañante de la reserva (el titular vive en la propia reserva). */
export interface ReservationGuest {
  id: string;
  fullName: string;
  document: string | null;
  isMinor: boolean;
  createdAt?: string;
}

export interface ReservationGuestInput {
  fullName: string;
  document?: string | null;
  isMinor?: boolean;
}

export const RESERVATION_EVENT_TYPES = [
  "CREATED",
  "UPDATED",
  "HELD",
  "CONFIRMED",
  "CHECKED_IN",
  "CHECKED_OUT",
  "CANCELLED",
  "EXPIRED",
  "NO_SHOW",
  "ROOM_MOVED",
  "EARLY_CHECK_IN",
  "LATE_CHECK_OUT",
  "GUEST_ADDED",
  "GUEST_REMOVED",
  "PASS_ISSUED",
] as const;

export type ReservationEventType = (typeof RESERVATION_EVENT_TYPES)[number];

/** Línea del historial (`GET /reservations/:id/events`, más reciente primero). */
export interface ReservationEvent {
  id: string;
  type: ReservationEventType;
  detail: Record<string, unknown> | null;
  actor: { id: string; name: string } | null;
  createdAt: string;
}

/** Respuesta de `POST /reservations/:id/pass`. */
export interface ReservationPass {
  code: string;
  folio: string;
  validFrom: string;
  validTo: string;
}

/** Cuerpo de `POST /walk-in`. */
export interface WalkInInput {
  guestName: string;
  guestPhone?: string | null;
  guestEmail?: string | null;
  guestDocument?: string | null;
  adults: number;
  children: number;
  departureDate: string;
  roomId: string;
  nightlyRate: number;
  notes?: string | null;
  companions?: ReservationGuestInput[];
}

export type RoomStatus = "AVAILABLE" | "OCCUPIED" | "CLEANING" | "MAINTENANCE" | "BLOCKED" | string;

/** Habitación del tablero (`dashboard.rooms`). */
export interface DashboardRoom {
  id: string;
  number: string;
  type: string | { id?: string; name?: string };
  zone: string | { id?: string; name?: string };
  status: RoomStatus;
  reservation: { id: string; folio: string; guestName: string; departureDate: string } | null;
}

/** Tarea de limpieza pendiente de hoy (`dashboard.housekeeping`). */
export interface DashboardHousekeepingTask {
  id: string;
  roomNumber: string;
  status: string;
  cleaningType: string;
  assignedTo: { id: string; name: string } | null;
}

export interface ReceptionDashboardCounts {
  arrivals: number;
  departures: number;
  inHouse: number;
  availableRooms: number;
  occupiedRooms: number;
  totalRooms: number;
  /** Fase 1 */
  cleaningRooms?: number;
  readyRooms?: number;
}

/** `GET /reception/dashboard`: el día y sus tres listas. */
export interface ReceptionDashboard {
  date: string;
  counts: ReceptionDashboardCounts;
  arrivals: ReservationRow[];
  departures: ReservationRow[];
  inHouse: ReservationRow[];
  rooms?: DashboardRoom[];
  housekeeping?: DashboardHousekeepingTask[];
}

/** Habitación libre para el check-in (`GET /reception/rooms/available`). */
export interface AvailableRoom {
  id: string;
  number: string;
  type: { id: string; name: string };
  zone: { id: string; name: string };
  capacity: number;
}

/** Opción del catálogo de tipos de habitación (se reutiliza `/hotel/room-types`). */
export interface RoomTypeOption {
  id: string;
  name: string;
  capacity: number;
}

/** Alta/edición de una reserva. El API calcula `totalAmount` y las noches. */
export interface ReservationInput {
  guestName: string;
  guestPhone?: string | null;
  guestEmail?: string | null;
  guestDocument?: string | null;
  adults: number;
  children: number;
  arrivalDate: string;
  departureDate: string;
  roomTypeId?: string | null;
  nightlyRate: number;
}
