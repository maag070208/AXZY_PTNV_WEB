import { useEffect, useState } from "react";
import { ITAlert, ITDialog, ITInputNumber, ITSelect, ITText } from "@axzydev/axzy_ui_system";
import { FaClock } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { useSuccessToast } from "@app/toast/useSuccessToast";
import { DialogHeader } from "@shared/ui/dialog-header";
import { DialogFooter } from "@shared/ui/dialog-footer";
import { receptionApi } from "../api/receptionApi";

/** Horas de salida extendida en bloques de 30 min (12:00 a 23:30). */
const SLOTS = Array.from({ length: 24 }, (_, index) => {
  const minutes = 12 * 60 + index * 30;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${minutes % 60 === 0 ? "00" : "30"}`;
});

interface Props {
  open: boolean;
  reservationId: string;
  /** Hora vigente (`HH:mm`) o `null` si no hay late check-out. */
  current: string | null;
  /** Moneda de la reserva (el cargo opcional va en ella). */
  currency?: string;
  onClose: () => void;
  onDone: () => void;
}

/** Fija la hora de late check-out; dejarla vacía quita la marca. */
export default function LateCheckOutDialog({ open, reservationId, current, currency = "MXN", onClose, onDone }: Props) {
  const { t } = useTranslation("reception");
  const notify = useSuccessToast();
  const [time, setTime] = useState("");
  const [chargeAmount, setChargeAmount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTime(current ?? "");
    setChargeAmount(null);
    setError(null);
  }, [open, current]);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await receptionApi.lateCheckOut(reservationId, time || null, time ? chargeAmount ?? undefined : undefined);
      notify(time ? t("lateCheckOut.done") : t("lateCheckOut.cleared"));
      onDone();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ITDialog isOpen={open} onClose={onClose} className="max-w-md" padded>
      <DialogHeader
        icon={<FaClock />}
        tone="warning"
        title={t("lateCheckOut.title")}
        subtitle={t("lateCheckOut.subtitle")}
      />
      {error && (
        <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
          {error}
        </ITAlert>
      )}
      <ITSelect
        name="lateCheckOutTime"
        label={t("lateCheckOut.time")}
        value={time}
        onChange={(event) => setTime(event.target.value)}
        options={[
          { value: "", label: t("lateCheckOut.none") },
          ...(current && !SLOTS.includes(current) ? [{ value: current, label: current }] : []),
          ...SLOTS.map((slot) => ({ value: slot, label: slot })),
        ]}
      />
      <ITText muted className="mt-2 !text-[11.5px]">
        {t("lateCheckOut.hint")}
      </ITText>
      {time && (
        <ITInputNumber
          name="lateChargeAmount"
          label={t("lateCheckOut.charge", { currency })}
          decimals={2}
          min={0}
          prefix="$"
          value={chargeAmount}
          onChange={(value) => setChargeAmount(value ?? null)}
        />
      )}
      <DialogFooter onCancel={onClose} onConfirm={() => void submit()} confirmLabel={t("lateCheckOut.save")} busy={busy} />
    </ITDialog>
  );
}
