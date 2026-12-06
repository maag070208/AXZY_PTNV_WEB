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
  /** Fase 4: tarifa/paquete aplicado, desglose por noche y política fotografiada. */
  rate?: { id: string; name: string } | null;
  package?: { id: string; name: string } | null;
  pricing?: ReservationPricing | null;
  cancellationPolicy?: PolicySummary | null;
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
  "WAITLIST_OFFERED",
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
  nightlyRate?: number;
  /** Fase 4: tarifa o paquete de la cotización (excluyentes; sin ellos, `nightlyRate` manual). */
  rateId?: string | null;
  packageId?: string | null;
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

/** Fase 4: lista de espera del tablero y primer día que pasa el umbral de ocupación. */
export interface DashboardWaitlist {
  waiting: number;
  offered: number;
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
  /** Fase 4 */
  waitlist?: DashboardWaitlist;
  occupancyAlert?: { date: string; percent: number } | null;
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
  nightlyRate?: number;
  currency?: Currency;
  /** Fase 4: tarifa o paquete de la cotización (excluyentes; sin ellos, `nightlyRate` manual). */
  rateId?: string | null;
  packageId?: string | null;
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
  "CANCELLATION",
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

// --- Fase 4: tarifas, paquetes, políticas, cupos y lista de espera (`F4_CONTRACT.md`) ---

/** Política de cancelación tal como la resumen la cotización y la reserva (fotografiada). */
export interface PolicySummary {
  id?: string;
  name: string;
  /** Horas antes de la llegada con cancelación gratis; `null` = no reembolsable. */
  freeCancellationHours: number | null;
  refundPercent: number;
  penaltyNights: number;
  noShowNights: number;
}

export interface CancellationPolicy extends PolicySummary {
  id: string;
  description: string | null;
  active: boolean;
}

export interface CancellationPolicyInput {
  name: string;
  description?: string | null;
  freeCancellationHours: number | null;
  refundPercent: number;
  penaltyNights: number;
  noShowNights: number;
  active?: boolean;
}

export interface PolicyRef {
  id: string;
  name: string;
}

export interface RateRow {
  id: string;
  name: string;
  roomType: ReservationRoomTypeRef;
  currency: Currency;
  nightlyRate: number;
  weekendRate: number | null;
  startDate: string;
  endDate: string;
  minNights: number;
  priority: number;
  policy: PolicyRef | null;
  active: boolean;
}

export interface RateInput {
  name: string;
  roomTypeId: string;
  currency: Currency;
  nightlyRate: number;
  weekendRate?: number | null;
  startDate: string;
  endDate: string;
  minNights: number;
  priority: number;
  cancellationPolicyId?: string | null;
  active?: boolean;
}

export interface PackageRow {
  id: string;
  name: string;
  description: string | null;
  includes: string | null;
  roomType: ReservationRoomTypeRef;
  currency: Currency;
  price: number;
  nights: number;
  startDate: string;
  endDate: string;
  policy: PolicyRef | null;
  active: boolean;
}

export interface PackageInput {
  name: string;
  description?: string | null;
  includes?: string | null;
  roomTypeId: string;
  currency: Currency;
  price: number;
  nights: number;
  startDate: string;
  endDate: string;
  cancellationPolicyId?: string | null;
  active?: boolean;
}

export interface QuotaRow {
  id: string;
  roomType: ReservationRoomTypeRef;
  startDate: string;
  endDate: string;
  maxRooms: number;
  notes: string | null;
}

export interface QuotaInput {
  roomTypeId: string;
  startDate: string;
  endDate: string;
  maxRooms: number;
  notes?: string | null;
}

export interface ReceptionSettings {
  occupancyAlertPercent: number;
  waitlistHoldMinutes: number;
}

/** `GET /quote`: disponibilidad por tipo y opciones de precio para las fechas. */
export interface QuoteRate {
  rateId: string;
  name: string;
  currency: Currency;
  total: number;
  nightly: { date: string; amount: number }[];
  minNights: number;
  minNightsOk: boolean;
  policy: PolicySummary | null;
}

export interface QuotePackage {
  packageId: string;
  name: string;
  currency: Currency;
  price: number;
  nights: number;
  includes: string | null;
  policy: PolicySummary | null;
}

export interface Quote {
  available: boolean;
  /** Primera noche agotada (`AAAA-MM-DD`), solo si `available` es falso. */
  soldOutNight?: string;
  nights: number;
  rates: QuoteRate[];
  packages: QuotePackage[];
}

export interface QuoteParams {
  roomTypeId: string;
  arrivalDate: string;
  departureDate: string;
  adults?: number;
  children?: number;
  /** Reserva que se edita: el API no la cuenta contra sí misma. */
  excludeReservationId?: string;
}

/** Precio calculado por el API y guardado en la reserva (desglose por noche y origen). */
export interface ReservationPricing {
  source: "RATE" | "PACKAGE" | "MANUAL";
  rateId?: string | null;
  packageId?: string | null;
  name?: string | null;
  currency?: Currency;
  nights?: { date: string; amount: number }[];
  total?: number;
}

/** `GET /reservations/:id/cancellation-quote`. */
export interface CancellationQuote {
  policy: PolicySummary | null;
  withinFreeWindow: boolean;
  penaltyAmount: number;
  refundSuggested: number;
  currency: Currency;
}

export const WAITLIST_STATUSES = ["WAITING", "OFFERED", "BOOKED", "EXPIRED", "CANCELLED"] as const;
export type WaitlistStatus = (typeof WAITLIST_STATUSES)[number];

export interface WaitlistRow {
  id: string;
  roomType: ReservationRoomTypeRef;
  arrivalDate: string;
  departureDate: string;
  guestName: string;
  guestPhone: string | null;
  guestEmail: string | null;
  adults: number;
  children: number;
  notes: string | null;
  status: WaitlistStatus;
  nights: number;
  reservation: { id: string; folio: string; status: ReservationStatus } | null;
  offerExpiresAt: string | null;
  createdAt: string;
}

export interface WaitlistInput {
  roomTypeId: string;
  arrivalDate: string;
  departureDate: string;
  guestName: string;
  guestPhone?: string | null;
  guestEmail?: string | null;
  adults: number;
  children: number;
  notes?: string | null;
}

/** `GET /occupancy-forecast`. */
export interface OccupancyForecast {
  threshold: number;
  days: { date: string; sold: number; capacity: number; percent: number; alert: boolean }[];
}

// --- Fase 6: cierre del día, reportes e historial del huésped ---

/** `GET /reception/business-day`. */
export interface BusinessDay {
  date: string;
  closed: boolean;
  auditId?: string | null;
}

/** Importe por método y moneda (cobros y reembolsos del día). */
export interface MetricsPayment {
  method: string;
  currency: string;
  amount: number;
}

/** Métricas de un día de negocio (`dailyMetrics`); `provisional` solo viene en reportes. */
export interface DailyMetrics {
  date: string;
  roomsAvailable: number;
  roomsSold: number;
  occupancy: number;
  roomRevenue: number;
  otherRevenue: number;
  otherByType: Record<string, number>;
  adr: number;
  revpar: number;
  usdRate: number | null;
  payments: MetricsPayment[];
  refunds: MetricsPayment[];
  arrivals: number;
  departures: number;
  walkIns: number;
  noShows: number;
  cancellations: number;
  byRoomType?: { roomType: string; roomsSold: number; roomRevenue: number }[];
  byChannel?: { channel: string; reservations: number; roomsSold: number; roomRevenue: number }[];
  byCurrency?: { currency: string; roomRevenue: number; otherRevenue: number }[];
  provisional?: boolean;
}

/** Elemento de un bloqueo o aviso: una reserva o una caja. */
export interface AuditItem {
  reservationId?: string;
  cashSessionId?: string;
  folio: string;
  guestName?: string;
  roomNumber?: string | null;
  user?: string | { name?: string } | null;
  /** Avisos de saldo (huéspedes en casa). */
  balance?: number;
  currency?: string;
}

export interface AuditIssue {
  code: string;
  count: number;
  items: AuditItem[];
  /** Día al que se refiere (p. ej. el día previo sin cerrar). */
  date?: string;
}

/** `GET /night-audit/precheck`. */
export interface NightAuditPrecheck {
  date: string;
  canClose: boolean;
  blockers: AuditIssue[];
  warnings: AuditIssue[];
  metrics: DailyMetrics;
}

export interface NightAuditInput {
  date: string;
  notes?: string;
  markNoShows?: boolean;
}

export type NightAuditStatus = "CLOSED" | "REOPENED";

export interface NightAuditCashSession {
  folio: string;
  user: string | { name?: string };
  expectedMxn: number;
  countedMxn: number;
  expectedUsd: number;
  countedUsd: number;
}

/** `GET /night-audit/:id` y respuesta de cerrar/reabrir. */
export interface NightAuditDetail {
  id: string;
  folio: string;
  businessDate: string;
  status: NightAuditStatus;
  closedBy: string | { name?: string } | null;
  closedAt: string;
  notes: string | null;
  reopenedBy: string | { name?: string } | null;
  reopenedAt: string | null;
  reopenReason: string | null;
  metrics: DailyMetrics;
  cashSessions: NightAuditCashSession[];
}

/** Fila de `POST /night-audit/table`. */
export interface NightAuditRow {
  id: string;
  folio: string;
  businessDate: string;
  status: NightAuditStatus;
  closedBy: string | { name?: string } | null;
  closedAt: string;
  /** `null` en cierres REOPENED. */
  roomsSold: number | null;
  occupancy: number | null;
  roomRevenue: number | null;
  totalPayments: number | null;
}

/** Pendientes que se imprimen en el PDF de cierre (los avisos del precheck). */
export interface NightAuditPdfPayload {
  detail: NightAuditDetail;
  pending?: { code: string; count: number }[];
}

export interface KpiTotals {
  roomsAvailable: number;
  roomsSold: number;
  occupancy: number;
  roomRevenue: number;
  otherRevenue: number;
  adr: number;
  revpar: number;
  arrivals: number;
  departures: number;
  noShows: number;
  cancellations: number;
  walkIns: number;
  avgLengthOfStay: number;
}

/** `GET /reports/kpis`. */
export interface KpiReport {
  from: string;
  to: string;
  days: DailyMetrics[];
  totals: KpiTotals;
  byRoomType: { roomType: string; roomsSold: number; roomRevenue: number; adr: number }[];
  byChannel: { channel: string; reservations: number; roomRevenue: number }[];
  payments: MetricsPayment[];
  forecast: { date: string; sold: number; capacity: number; percent: number }[];
}

export interface GuestHistoryReservation {
  id: string;
  folio: string;
  status: ReservationStatus;
  arrivalDate: string;
  departureDate: string;
  room: string | { number?: string } | null;
  totalAmount: number;
  currency: string;
  balance: number;
}

/** Grupo de `GET /guests/history`. */
export interface GuestHistoryGroup {
  key: string;
  guestName: string;
  guestEmail: string | null;
  guestPhone: string | null;
  stays: number;
  nights: number;
  totalSpent: number;
  lastStay: string | null;
  reservations: GuestHistoryReservation[];
}
