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
}

export interface ReceptionDashboardCounts {
  arrivals: number;
  departures: number;
  inHouse: number;
  availableRooms: number;
  occupiedRooms: number;
  totalRooms: number;
}

/** `GET /reception/dashboard`: el día y sus tres listas. */
export interface ReceptionDashboard {
  date: string;
  counts: ReceptionDashboardCounts;
  arrivals: ReservationRow[];
  departures: ReservationRow[];
  inHouse: ReservationRow[];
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
