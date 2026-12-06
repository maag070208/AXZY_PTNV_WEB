import { useEffect, useState } from "react";
import { ITAlert, ITDialog, ITEmptyState, ITSelect, ITText, ITTextarea } from "@axzydev/axzy_ui_system";
import { FaExchangeAlt } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { useSuccessToast } from "@app/toast/useSuccessToast";
import { DialogHeader } from "@shared/ui/dialog-header";
import { DialogFooter } from "@shared/ui/dialog-footer";
import { receptionApi } from "../api/receptionApi";
import { useAvailableRooms } from "../model/useAvailableRooms";
import type { ReservationDetail } from "../model/types";
import { errorCode, labelOf, todayStr } from "../lib";

interface Props {
  open: boolean;
  reservation: ReservationDetail;
  onClose: () => void;
  onDone: () => void;
}

/**
 * Cambio de habitación. Las candidatas salen de
 * `GET /rooms/available?from=<hoy o llegada>&to=<salida>`; el API revalida.
 */
export default function MoveRoomDialog({ open, reservation, onClose, onDone }: Props) {
  const { t } = useTranslation("reception");
  const notify = useSuccessToast();
  const [roomId, setRoomId] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const arrival = reservation.arrivalDate.slice(0, 10);
  const from = arrival > todayStr() ? arrival : todayStr();
  const { rooms, error: roomsError, loading } = useAvailableRooms(from, reservation.departureDate, open);
  const candidates = rooms.filter((room) => room.id !== reservation.room?.id);

  useEffect(() => {
    if (!open) return;
    setRoomId("");
    setReason("");
    setError(null);
  }, [open, reservation.id]);

  const submit = async () => {
    if (!roomId) return;
    setBusy(true);
    setError(null);
    try {
      await receptionApi.moveRoom(reservation.id, roomId, reason.trim() || null);
      notify(t("moveRoom.done"));
      onDone();
    } catch (err) {
      setError(errorCode(err) === "SAME_ROOM" ? t("moveRoom.sameRoom") : (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const shownError = error ?? roomsError;

  return (
    <ITDialog isOpen={open} onClose={onClose} className="max-w-xl" padded>
      <DialogHeader
        icon={<FaExchangeAlt />}
        tone="info"
        title={t("moveRoom.title")}
        subtitle={t("moveRoom.subtitle", { guest: reservation.guestName })}
      />
      {shownError && (
        <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
          {shownError}
        </ITAlert>
      )}
      {loading ? (
        <ITText muted className="!text-[12.5px]">{t("checkIn.loading")}</ITText>
      ) : candidates.length === 0 ? (
        <ITEmptyState title={t("checkIn.empty")} description={t("checkIn.emptyHint")} />
      ) : (
        <>
          <ITSelect
            name="moveRoomTarget"
            label={t("moveRoom.room")}
            placeholder={t("checkIn.select")}
            value={roomId}
            onChange={(event) => setRoomId(event.target.value)}
            options={candidates.map((room) => ({
              value: room.id,
              label: `${t("home.room", { number: room.number })} · ${labelOf(room.type)} · ${labelOf(room.zone)} · ${t(
                "checkIn.capacity",
                { count: room.capacity }
              )}`,
            }))}
          />
          <ITTextarea
            name="moveRoomReason"
            label={t("moveRoom.reason")}
            rows={2}
            className="mt-3"
            value={reason}
            onChange={setReason}
          />
        </>
      )}
      <DialogFooter
        onCancel={onClose}
        onConfirm={() => void submit()}
        confirmLabel={t("moveRoom.confirm")}
        busy={busy}
        disabled={!roomId}
      />
    </ITDialog>
  );
}
