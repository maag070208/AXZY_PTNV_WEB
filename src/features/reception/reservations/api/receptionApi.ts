import { api } from "@shared/api/client";
import { tableRequest, type ITDataTableFetchParamsPost } from "@shared/api/table";
import type {
  AvailableRoom,
  CancellationPolicy,
  CancellationPolicyInput,
  CancellationQuote,
  OccupancyForecast,
  PackageInput,
  PackageRow,
  QuotaInput,
  QuotaRow,
  Quote,
  QuoteParams,
  RateInput,
  RateRow,
  ReceptionSettings,
  WaitlistInput,
  WaitlistRow,
  CashCloseInput,
  CashOpenInput,
  CashSessionRow,
  CashSessionSummary,
  ChargeInput,
  PaymentInput,
  RefundInput,
  ReservationAccount,
  ReservationTaxProfile,
  ReservationTaxProfileInput,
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

/** Cobros y reembolsos exigen `Idempotency-Key`: el mismo envío repetido no duplica. */
const withKey = (key: string) => ({ headers: { "Idempotency-Key": key } });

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

  /** `requestKey` es obligatoria si el walk-in trae `payment`. */
  walkIn: (input: WalkInInput, requestKey?: string) =>
    api.post<ReservationDetail>(`${BASE}/walk-in`, input, requestKey ? withKey(requestKey) : undefined),

  guests: (id: string) => api.get<ReservationGuest[]>(`${BASE}/reservations/${id}/guests`),

  addGuest: (id: string, input: ReservationGuestInput) =>
    api.post<ReservationGuest>(`${BASE}/reservations/${id}/guests`, input),

  removeGuest: (id: string, guestId: string) =>
    api.delete<unknown>(`${BASE}/reservations/${id}/guests/${guestId}`),

  noShow: (id: string, reason?: string | null) =>
    api.post<ReservationDetail>(`${BASE}/reservations/${id}/no-show`, { reason: reason || undefined }),

  moveRoom: (id: string, roomId: string, reason?: string | null) =>
    api.post<ReservationDetail>(`${BASE}/reservations/${id}/move-room`, { roomId, reason: reason || undefined }),

  earlyCheckIn: (id: string, enabled: boolean, chargeAmount?: number) =>
    api.post<ReservationDetail>(`${BASE}/reservations/${id}/early-check-in`, {
      enabled,
      ...(chargeAmount && chargeAmount > 0 ? { chargeAmount } : {}),
    }),

  lateCheckOut: (id: string, time: string | null, chargeAmount?: number) =>
    api.post<ReservationDetail>(`${BASE}/reservations/${id}/late-checkout`, {
      time,
      ...(chargeAmount && chargeAmount > 0 ? { chargeAmount } : {}),
    }),

  /** Genera (o regenera) el pase exprés de la reserva. */
  pass: (id: string) => api.post<ReservationPass>(`${BASE}/reservations/${id}/pass`, {}),

  /** Busca la reserva por el código del pase (404 `PASS_NOT_FOUND`, 410 `PASS_EXPIRED`). */
  passLookup: (code: string) => api.get<ReservationDetail>(`${BASE}/passes/${encodeURIComponent(code)}`),

  events: (id: string) => api.get<ReservationEvent[]>(`${BASE}/reservations/${id}/events`),

  // --- Fase 2: cuenta, cobros y caja ---

  account: (id: string) => api.get<ReservationAccount>(`${BASE}/reservations/${id}/account`),

  addCharge: (id: string, input: ChargeInput) =>
    api.post<ReservationAccount>(`${BASE}/reservations/${id}/charges`, input),

  voidCharge: (chargeId: string, reason: string) =>
    api.post<ReservationAccount>(`${BASE}/charges/${chargeId}/void`, { reason }),

  pay: (id: string, input: PaymentInput, requestKey: string) =>
    api.post<ReservationAccount>(`${BASE}/reservations/${id}/payments`, input, withKey(requestKey)),

  refund: (paymentId: string, input: RefundInput, requestKey: string) =>
    api.post<ReservationAccount>(`${BASE}/payments/${paymentId}/refund`, input, withKey(requestKey)),

  saveTaxProfile: (id: string, input: ReservationTaxProfileInput) =>
    api.put<ReservationTaxProfile>(`${BASE}/reservations/${id}/tax-profile`, input),

  cashCurrent: () => api.get<CashSessionSummary | null>(`${BASE}/cash-sessions/current`),

  cashOpen: (input: CashOpenInput) => api.post<CashSessionSummary>(`${BASE}/cash-sessions/open`, input),

  cashClose: (id: string, input: CashCloseInput) =>
    api.post<CashSessionSummary>(`${BASE}/cash-sessions/${id}/close`, input),

  cashTable: (params: ITDataTableFetchParamsPost) =>
    tableRequest<CashSessionRow>(`${BASE}/cash-sessions/table`, params),

  cashGet: (id: string) => api.get<CashSessionSummary>(`${BASE}/cash-sessions/${id}`),

  // --- Fase 4: tarifas, paquetes, políticas, cupos, ajustes y lista de espera ---

  policies: (all = false) => api.get<CancellationPolicy[]>(`${BASE}/policies${all ? "?all=1" : ""}`),

  createPolicy: (input: CancellationPolicyInput) => api.post<CancellationPolicy>(`${BASE}/policies`, input),

  updatePolicy: (id: string, input: Partial<CancellationPolicyInput>) =>
    api.patch<CancellationPolicy>(`${BASE}/policies/${id}`, input),

  ratesTable: (params: ITDataTableFetchParamsPost) => tableRequest<RateRow>(`${BASE}/rates/table`, params),

  createRate: (input: RateInput) => api.post<RateRow>(`${BASE}/rates`, input),

  updateRate: (id: string, input: Partial<RateInput>) => api.patch<RateRow>(`${BASE}/rates/${id}`, input),

  packagesTable: (params: ITDataTableFetchParamsPost) =>
    tableRequest<PackageRow>(`${BASE}/packages/table`, params),

  createPackage: (input: PackageInput) => api.post<PackageRow>(`${BASE}/packages`, input),

  updatePackage: (id: string, input: Partial<PackageInput>) =>
    api.patch<PackageRow>(`${BASE}/packages/${id}`, input),

  quotas: () => api.get<QuotaRow[]>(`${BASE}/quotas`),

  createQuota: (input: QuotaInput) => api.post<QuotaRow>(`${BASE}/quotas`, input),

  updateQuota: (id: string, input: Partial<QuotaInput>) => api.patch<QuotaRow>(`${BASE}/quotas/${id}`, input),

  deleteQuota: (id: string) => api.delete<unknown>(`${BASE}/quotas/${id}`),

  settings: () => api.get<ReceptionSettings>(`${BASE}/settings`),

  saveSettings: (input: ReceptionSettings) => api.put<ReceptionSettings>(`${BASE}/settings`, input),

  /** Disponibilidad por tipo y opciones de precio (tarifas y paquetes) para las fechas. */
  quote: (params: QuoteParams) => {
    const query = new URLSearchParams({
      roomTypeId: params.roomTypeId,
      arrivalDate: params.arrivalDate,
      departureDate: params.departureDate,
    });
    if (params.adults !== undefined) query.set("adults", String(params.adults));
    if (params.children !== undefined) query.set("children", String(params.children));
    if (params.excludeReservationId) query.set("excludeReservationId", params.excludeReservationId);
    return api.get<Quote>(`${BASE}/quote?${query.toString()}`);
  },

  cancellationQuote: (id: string) =>
    api.get<CancellationQuote>(`${BASE}/reservations/${id}/cancellation-quote`),

  waitlistTable: (params: ITDataTableFetchParamsPost) =>
    tableRequest<WaitlistRow>(`${BASE}/waitlist/table`, params),

  createWaitlist: (input: WaitlistInput) => api.post<WaitlistRow>(`${BASE}/waitlist`, input),

  cancelWaitlist: (id: string) => api.post<WaitlistRow>(`${BASE}/waitlist/${id}/cancel`, {}),

  occupancyForecast: (days = 7) => api.get<OccupancyForecast>(`${BASE}/occupancy-forecast?days=${days}`),
};
