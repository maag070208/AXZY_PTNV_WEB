import { useAblyChannel } from "@shared/lib/ably";
import type { ReservationStatus } from "./types";

/** Lo que publica la API en el canal `reception` al cambiar una reserva. */
export interface ReceptionEvent {
  type: string;
  /** Quién lo provocó: la pantalla no se avisa a sí misma. */
  actorId: string | null;
  reservationId: string;
  folio: string;
  status: ReservationStatus;
  guestName: string;
  roomNumber: string | null;
  arrivalDate: string;
  departureDate: string;
}

/** Clave i18n del aviso de cada evento. */
export const LIVE_LABEL_KEY: Record<string, string> = {
  CREATED: "live.created",
  HELD: "live.held",
  CONFIRMED: "live.confirmed",
  CANCELLED: "live.cancelled",
  EXPIRED: "live.expired",
  UPDATED: "live.updated",
  CHECKED_IN: "live.checkedIn",
  CHECKED_OUT: "live.checkedOut",
  NO_SHOW: "live.noShow",
  ROOM_MOVED: "live.roomMoved",
  PAYMENT_RECORDED: "live.paymentRecorded",
  PAYMENT_REFUNDED: "live.paymentRefunded",
  CHARGE_ADDED: "live.chargeAdded",
  CHARGE_VOIDED: "live.chargeVoided",
  WAITLIST_OFFERED: "live.waitlistOffered",
};

const EVENTS = Object.keys(LIVE_LABEL_KEY);

/**
 * Realtime de recepción: el canal `reception` avisa cuando alguien más aparta,
 * confirma, cancela o mueve una reserva. Es la otra mitad del anti-overbooking:
 * el que llega primero bloquea la habitación, y los demás ven el cambio al
 * instante en vez de descubrirlo hasta pagar.
 */
export const useReceptionLive = (onEvent: (event: ReceptionEvent) => void) => {
  const handlers = Object.fromEntries(
    EVENTS.map((type) => [
      type,
      (data: unknown) => onEvent(data as ReceptionEvent),
    ])
  );
  useAblyChannel("reception", handlers);
};

/** Clave i18n del aviso de un evento (se traduce con `dyn(t)` en la pantalla). */
export const liveLabelKey = (event: ReceptionEvent): string =>
  LIVE_LABEL_KEY[event.type] ?? "live.updated";
