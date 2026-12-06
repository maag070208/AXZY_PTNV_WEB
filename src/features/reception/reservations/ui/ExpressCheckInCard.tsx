import { useState } from "react";
import { ITAlert, ITButton, ITDivider, ITFlex, ITInput, ITStack, ITText } from "@axzydev/axzy_ui_system";
import { FaBolt } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { useSuccessToast } from "@app/toast/useSuccessToast";
import { PanelCard } from "@shared/ui/panel-card";
import { useDayClosed } from "../model/useBusinessDay";
import { receptionApi } from "../api/receptionApi";
import type { ReservationDetail } from "../model/types";
import { errorStatus, fmtDay, labelOf } from "../lib";
import CheckInDialog from "./CheckInDialog";
import ReservationStatusChip from "./ReservationStatusChip";

interface Props {
  canManage: boolean;
  onDone: () => void;
  onOpen: (id: string) => void;
}

/**
 * Check-in exprés: código de 6 dígitos → reserva del pase. Si ya tiene
 * habitación apartada el check-in la usa; si no, se elige una disponible.
 */
export default function ExpressCheckInCard({ canManage, onDone, onOpen }: Props) {
  const { t } = useTranslation("reception");
  const notify = useSuccessToast();
  const dayClosed = useDayClosed();
  const [code, setCode] = useState("");
  const [reservation, setReservation] = useState<ReservationDetail | null>(null);
  const [roomPicker, setRoomPicker] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const valid = /^\d{6}$/.test(code);

  const lookup = async () => {
    if (!valid) return;
    setBusy(true);
    setError(null);
    setReservation(null);
    try {
      setReservation(await receptionApi.passLookup(code));
    } catch (err) {
      const status = errorStatus(err);
      setError(
        status === 404 ? t("express.notFound") : status === 410 ? t("express.expired") : (err as Error).message
      );
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setCode("");
    setReservation(null);
    setError(null);
  };

  const checkIn = async () => {
    if (!reservation) return;
    if (!reservation.room) {
      setRoomPicker(true);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await receptionApi.checkIn(reservation.id);
      notify(t("checkIn.done"));
      reset();
      onDone();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <PanelCard title={t("express.title")} description={t("express.description")} icon={<FaBolt size={14} />}>
      <ITStack spacing={3}>
        {error && (
          <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
            {error}
          </ITAlert>
        )}
        <ITFlex align="end" gap={2} wrap="wrap">
          <ITInput
            name="expressCode"
            label={t("express.code")}
            placeholder="000000"
            maxLength={6}
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
            onKeyDown={(event) => {
              if (event.key === "Enter") void lookup();
            }}
          />
          <ITButton
            variant="filled"
            color="primary"
            label={t("express.search")}
            disabled={!valid || busy}
            onClick={() => void lookup()}
          />
        </ITFlex>

        {reservation && (
          <>
            <ITDivider />
            <ITFlex align="center" justify="between" gap={3} wrap="wrap">
              <ITStack spacing={0.5} className="min-w-0">
                <ITText className="truncate !text-[13px] font-semibold text-slate-800">{reservation.guestName}</ITText>
                <ITText muted className="truncate !text-[11.5px]">
                  {[
                    reservation.folio,
                    `${fmtDay(reservation.arrivalDate)} → ${fmtDay(reservation.departureDate)}`,
                    reservation.room
                      ? t("home.room", { number: reservation.room.number })
                      : labelOf(reservation.roomType?.name) || t("detail.noRoom"),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </ITText>
              </ITStack>
              <ITFlex align="center" gap={2} className="shrink-0">
                <ReservationStatusChip status={reservation.status} />
                <ITButton size="sm" variant="outlined" color="gray" label={t("home.view")} onClick={() => onOpen(reservation.id)} />
                {canManage && (
                  <ITButton
                    size="sm"
                    variant="filled"
                    color="success"
                    label={t("home.checkIn")}
                    disabled={busy || dayClosed}
                    title={dayClosed ? t("businessDay.disabledHint") : undefined}
                    onClick={() => void checkIn()}
                  />
                )}
              </ITFlex>
            </ITFlex>
          </>
        )}
      </ITStack>

      <CheckInDialog
        open={roomPicker}
        reservation={reservation}
        onClose={() => setRoomPicker(false)}
        onDone={() => {
          setRoomPicker(false);
          reset();
          onDone();
        }}
      />
    </PanelCard>
  );
}
