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
  /** Fase 2: moneda de la reserva y saldo de la cuenta (decimal en texto). */
  currency?: Currency;
  balance?: string | number;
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
  taxProfile?: ReservationTaxProfile | null;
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
  "CHARGE_ADDED",
  "CHARGE_VOIDED",
  "PAYMENT_RECORDED",
  "PAYMENT_REFUNDED",
  "TAX_PROFILE_UPDATED",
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
  /** Fase 2: moneda de la reserva y cobro inicial opcional (con `Idempotency-Key`). */
  currency?: Currency;
  payment?: PaymentInput;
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
  /** Fase 2: reservas en casa con saldo pendiente. */
  balanceDue?: number;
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
  /** Fase 2: caja abierta del usuario (o `null`). */
  cashSession?: CashSessionSummary | null;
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
  currency?: Currency;
}

// --- Fase 2: cuenta, cobros y caja (`F2_CONTRACT.md`) ---

export const CURRENCIES = ["MXN", "USD"] as const;
export type Currency = (typeof CURRENCIES)[number];

export const PAYMENT_METHODS = ["CASH", "CARD_TERMINAL", "TRANSFER"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const CHARGE_TYPES = [
  "EARLY_CHECK_IN",
  "LATE_CHECK_OUT",
  "NO_SHOW",
  "MINIBAR",
  "ROOM_SERVICE",
  "EXTRA",
  "DISCOUNT",
] as const;
export type ChargeType = (typeof CHARGE_TYPES)[number];

/** Persona resumida (quién cobró, anuló, abrió la caja). */
export interface PersonRef {
  id: string;
  name: string;
}

export interface ReservationTaxProfile {
  rfc: string;
  legalName: string;
  taxRegime: string;
  cfdiUse: string;
  zipCode: string;
  email: string | null;
}

export interface ReservationTaxProfileInput {
  rfc: string;
  legalName: string;
  taxRegime: string;
  cfdiUse: string;
  zipCode: string;
  email?: string | null;
}

export interface ReservationChargeRow {
  id: string;
  type: ChargeType;
  description: string;
  quantity: number;
  unitAmount: number;
  amount: number;
  createdAt: string;
  createdBy: PersonRef | null;
  voidedAt: string | null;
  voidReason: string | null;
  voidedBy: PersonRef | null;
}

export interface PaymentRefundRow {
  id: string;
  method: PaymentMethod;
  amount: number;
  currency: Currency;
  appliedAmount: number;
  reason: string;
  createdAt: string;
  createdBy: PersonRef | null;
}

export interface ReservationPaymentRow {
  id: string;
  folio: string;
  method: PaymentMethod;
  amount: number;
  currency: Currency;
  exchangeRate: number;
  appliedAmount: number;
  reference: string | null;
  createdAt: string;
  createdBy: PersonRef | null;
  cashSessionFolio: number | null;
  refunds: PaymentRefundRow[];
}

/** `GET /reservations/:id/account`: única fuente de la cuenta (moneda de la reserva). */
export interface ReservationAccount {
  reservationId: string;
  folio: string;
  currency: Currency;
  lodging: number;
  charges: ReservationChargeRow[];
  payments: ReservationPaymentRow[];
  totals: { charges: number; paid: number; refunded: number; balance: number };
  taxProfile: ReservationTaxProfile | null;
}

export interface ChargeInput {
  type: ChargeType;
  description: string;
  quantity?: number;
  unitAmount: number;
}

export interface PaymentInput {
  method: PaymentMethod;
  amount: number;
  currency: Currency;
  reference?: string | null;
}

export interface RefundInput {
  method: PaymentMethod;
  amount: number;
  currency: Currency;
  reason: string;
}

export type CashSessionStatus = "OPEN" | "CLOSED";

export interface CashMovement {
  kind: "PAYMENT" | "REFUND";
  folio: string;
  reservationFolio: string;
  guestName: string;
  method: PaymentMethod;
  amount: number;
  currency: Currency;
  at: string;
}

export interface CashSessionSummary {
  id: string;
  folio: string;
  status: CashSessionStatus;
  user: PersonRef;
  usdRate: number;
  openingMxn: number;
  openingUsd: number;
  openedAt: string;
  closedAt: string | null;
  totals: {
    cashMxn: number;
    cashUsd: number;
    cardMxn: number;
    cardUsd: number;
    transferMxn: number;
    transferUsd: number;
    refundsCashMxn: number;
    refundsCashUsd: number;
  };
  expectedMxn: number | null;
  expectedUsd: number | null;
  countedMxn: number | null;
  countedUsd: number | null;
  differenceMxn: number | null;
  differenceUsd: number | null;
  differenceReason: string | null;
  movements?: CashMovement[];
}

export interface CashOpenInput {
  usdRate: number;
  openingMxn?: number;
  openingUsd?: number;
  notes?: string | null;
}

export interface CashCloseInput {
  countedMxn: number;
  countedUsd: number;
  differenceReason?: string | null;
}

/** Fila de `POST /cash-sessions/table` (mismo resumen sin movimientos). */
export type CashSessionRow = CashSessionSummary;

/** Datos del comprobante PDF (los arma la pantalla; el PDF solo los pinta). */
export interface ReceiptPdfPayload {
  reservation: ReservationDetail;
  account: ReservationAccount;
}
