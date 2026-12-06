import { useEffect, useState } from "react";
import { ITAlert, ITDivider, ITFlex, ITStack, ITText } from "@axzydev/axzy_ui_system";
import { useTranslation } from "react-i18next";
import { dyn } from "@shared/i18n/dyn";
import { PanelCard } from "@shared/ui/panel-card";
import { receptionApi } from "../api/receptionApi";
import type { ReservationEvent } from "../model/types";
import { fmtDateTime } from "../lib";

const asText = (value: unknown): string => (typeof value === "string" || typeof value === "number" ? String(value) : "");

/** Líneas legibles del `detail` de un evento (de/a habitación, motivo, hora, huésped). */
const detailLines = (event: ReservationEvent, t: (key: string, options?: Record<string, unknown>) => string): string[] => {
  const detail = event.detail ?? {};
  const lines: string[] = [];
  const from = asText(detail.fromRoom);
  const to = asText(detail.toRoom);
  if (from || to) lines.push(t("events.detail.rooms", { from: from || "—", to: to || "—" }));
  const guest = asText(detail.fullName ?? detail.guestName);
  if (guest) lines.push(t("events.detail.guest", { name: guest }));
  const time = asText(detail.time);
  if (time) lines.push(t("events.detail.time", { time }));
  const reason = asText(detail.reason);
  if (reason) lines.push(t("events.detail.reason", { reason }));
  return lines;
};

interface Props {
  reservationId: string;
  /** Cambia cuando la reserva se recarga, para volver a pedir el historial. */
  refreshKey: unknown;
}

/** Pestaña Historial: línea de tiempo de `reservation_events` (más reciente primero). */
export default function HistoryTab({ reservationId, refreshKey }: Props) {
  const { t } = useTranslation("reception");
  const tt = dyn(t);
  const [events, setEvents] = useState<ReservationEvent[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    receptionApi
      .events(reservationId)
      .then((list) => {
        if (!active) return;
        setEvents(list);
        setError(null);
      })
      .catch((err: Error) => active && setError(err.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [reservationId, refreshKey]);

  return (
    <PanelCard title={t("events.title")} description={t("events.description")}>
      {error && <ITAlert variant="error">{error}</ITAlert>}
      {!error && events.length === 0 ? (
        <ITText muted className="!text-[12.5px]">
          {loading ? t("events.loading") : t("events.empty")}
        </ITText>
      ) : (
        <ITStack spacing={0} divider={<ITDivider />}>
          {events.map((event) => (
            <ITFlex key={event.id} justify="between" align="start" gap={3} wrap="wrap" className="py-2.5">
              <ITStack spacing={0.5} className="min-w-0">
                <ITText className="!text-[13px] font-semibold text-slate-800">{tt(`events.type.${event.type}`)}</ITText>
                {detailLines(event, tt).map((line) => (
                  <ITText key={line} muted className="!text-[11.5px]">
                    {line}
                  </ITText>
                ))}
              </ITStack>
              <ITStack spacing={0.5} className="shrink-0 text-right">
                <ITText className="!text-[12px] tabular-nums text-slate-700">{fmtDateTime(event.createdAt)}</ITText>
                <ITText muted className="!text-[11px]">
                  {event.actor?.name ?? t("events.system")}
                </ITText>
              </ITStack>
            </ITFlex>
          ))}
        </ITStack>
      )}
    </PanelCard>
  );
}
