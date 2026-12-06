import { useEffect, useState } from "react";
import { ITAlert, ITDialog, ITInputNumber, ITText } from "@axzydev/axzy_ui_system";
import { FaSun } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { useSuccessToast } from "@app/toast/useSuccessToast";
import { DialogHeader } from "@shared/ui/dialog-header";
import { DialogFooter } from "@shared/ui/dialog-footer";
import { receptionApi } from "../api/receptionApi";
import type { Currency } from "../model/types";

interface Props {
  open: boolean;
  reservationId: string;
  currency: Currency;
  onClose: () => void;
  onDone: () => void;
}

/** Marca el early check-in; el cargo a la cuenta es opcional (se crea en la misma transacción). */
export default function EarlyCheckInDialog({ open, reservationId, currency, onClose, onDone }: Props) {
  const { t } = useTranslation("reception");
  const notify = useSuccessToast();
  const [amount, setAmount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setAmount(null);
    setError(null);
  }, [open]);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await receptionApi.earlyCheckIn(reservationId, true, amount ?? undefined);
      notify(t("earlyCheckIn.done"));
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
        icon={<FaSun />}
        tone="warning"
        title={t("earlyCheckIn.title")}
        subtitle={t("earlyCheckIn.subtitle")}
      />
      {error && (
        <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
          {error}
        </ITAlert>
      )}
      <ITInputNumber
        name="earlyChargeAmount"
        label={t("earlyCheckIn.charge", { currency })}
        decimals={2}
        min={0}
        prefix="$"
        value={amount}
        onChange={(value) => setAmount(value ?? null)}
      />
      <ITText muted className="mt-2 !text-[11.5px]">
        {t("earlyCheckIn.chargeHint")}
      </ITText>
      <DialogFooter onCancel={onClose} onConfirm={() => void submit()} confirmLabel={t("earlyCheckIn.confirm")} busy={busy} />
    </ITDialog>
  );
}
