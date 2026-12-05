import { useEffect, useState } from "react";
import {
  ITAlert,
  ITDialog,
  ITEmptyState,
  ITSelect,
  ITText,
} from "@axzydev/axzy_ui_system";
import { FaDoorOpen } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { useSuccessToast } from "@app/toast/useSuccessToast";
import { DialogHeader } from "@shared/ui/dialog-header";
import { DialogFooter } from "@shared/ui/dialog-footer";
import { receptionApi } from "../api/receptionApi";
import { useAvailableRooms } from "../model/useAvailableRooms";
import type { ReservationRow } from "../model/types";
import { labelOf } from "../lib";

type ReservationSummary = Pick<ReservationRow, "id" | "guestName" | "arrivalDate" | "departureDate">;

interface Props {
  open: boolean;
  reservation: ReservationSummary | null;
  onClose: () => void;
  onDone: () => void;
}

/**
 * Check-in: elige una habitación libre para las fechas de la reserva. La lista
 * sale de `GET /reception/rooms/available?from&to` y el API vuelve a validar
 * que siga libre al asignarla.
 */
export default function CheckInDialog({ open, reservation, onClose, onDone }: Props) {
  const { t } = useTranslation("reception");
  const notify = useSuccessToast();
  const [roomId, setRoomId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { rooms, error: roomsError, loading } = useAvailableRooms(
    reservation?.arrivalDate,
    reservation?.departureDate,
    open && !!reservation
  );

  useEffect(() => {
    if (!open) return;
    setRoomId("");
    setError(null);
  }, [open, reservation?.id]);

  const submit = async () => {
    if (!reservation || !roomId) return;
    setBusy(true);
    setError(null);
    try {
      await receptionApi.checkIn(reservation.id, roomId);
      notify(t("checkIn.done"));
      onDone();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const shownError = error ?? roomsError;

  return (
    <ITDialog isOpen={open} onClose={onClose} className="max-w-xl" padded>
      <DialogHeader
        icon={<FaDoorOpen />}
        tone="success"
        title={t("checkIn.title")}
        subtitle={t("checkIn.subtitle", { guest: reservation?.guestName ?? "" })}
      />

      {shownError && (
        <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
          {shownError}
        </ITAlert>
      )}

      {loading ? (
        <ITText muted className="!text-[12.5px]">{t("checkIn.loading")}</ITText>
      ) : rooms.length === 0 ? (
        <ITEmptyState title={t("checkIn.empty")} description={t("checkIn.emptyHint")} />
      ) : (
        <ITSelect
          name="checkInRoom"
          label={t("checkIn.room")}
          placeholder={t("checkIn.select")}
          value={roomId}
          onChange={(event) => setRoomId(event.target.value)}
          options={rooms.map((room) => ({
            value: room.id,
            label: `${t("home.room", { number: room.number })} · ${labelOf(room.type)} · ${labelOf(room.zone)} · ${t(
              "checkIn.capacity",
              { count: room.capacity }
            )}`,
          }))}
        />
      )}

      <DialogFooter
        onCancel={onClose}
        onConfirm={() => void submit()}
        confirmLabel={t("checkIn.confirm")}
        busy={busy}
        disabled={!roomId}
      />
    </ITDialog>
  );
}
