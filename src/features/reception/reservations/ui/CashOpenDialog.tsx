import { useEffect, useState } from "react";
import { ITAlert, ITDialog, ITGrid, ITInputNumber, ITText, ITTextarea } from "@axzydev/axzy_ui_system";
import { FaCashRegister } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { useSuccessToast } from "@app/toast/useSuccessToast";
import { DialogHeader } from "@shared/ui/dialog-header";
import { DialogFooter } from "@shared/ui/dialog-footer";
import { receptionApi } from "../api/receptionApi";
import { errorCode } from "../lib";

interface Props {
  open: boolean;
  onClose: () => void;
  onDone: () => void;
}

/** Apertura de caja: tipo de cambio del día (MXN por USD) y fondo inicial. */
export default function CashOpenDialog({ open, onClose, onDone }: Props) {
  const { t } = useTranslation("reception");
  const notify = useSuccessToast();
  const [usdRate, setUsdRate] = useState<number | null>(null);
  const [openingMxn, setOpeningMxn] = useState<number | null>(0);
  const [openingUsd, setOpeningUsd] = useState<number | null>(0);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setUsdRate(null);
    setOpeningMxn(0);
    setOpeningUsd(0);
    setNotes("");
    setError(null);
  }, [open]);

  const submit = async () => {
    if (!usdRate || usdRate <= 0) {
      setError(t("cash.open.validation"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await receptionApi.cashOpen({
        usdRate,
        openingMxn: openingMxn ?? 0,
        openingUsd: openingUsd ?? 0,
        notes: notes.trim() || null,
      });
      notify(t("cash.open.done"));
      onDone();
    } catch (err) {
      setError(errorCode(err) === "CASH_SESSION_ALREADY_OPEN" ? t("cash.open.already") : (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ITDialog isOpen={open} onClose={onClose} className="max-w-lg" padded>
      <DialogHeader
        icon={<FaCashRegister />}
        tone="success"
        title={t("cash.open.title")}
        subtitle={t("cash.open.subtitle")}
      />
      {error && (
        <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
          {error}
        </ITAlert>
      )}
      <ITGrid container columns={12} spacing={3}>
        <ITGrid item xs={12}>
          <ITInputNumber
            name="cashUsdRate"
            label={t("cash.open.usdRate")}
            decimals={4}
            min={0}
            prefix="$"
            value={usdRate}
            onChange={(value) => setUsdRate(value ?? null)}
          />
        </ITGrid>
        <ITGrid item xs={6}>
          <ITInputNumber
            name="cashOpeningMxn"
            label={t("cash.open.openingMxn")}
            decimals={2}
            min={0}
            prefix="$"
            value={openingMxn}
            onChange={(value) => setOpeningMxn(value ?? null)}
          />
        </ITGrid>
        <ITGrid item xs={6}>
          <ITInputNumber
            name="cashOpeningUsd"
            label={t("cash.open.openingUsd")}
            decimals={2}
            min={0}
            prefix="$"
            value={openingUsd}
            onChange={(value) => setOpeningUsd(value ?? null)}
          />
        </ITGrid>
        <ITGrid item xs={12}>
          <ITTextarea name="cashNotes" label={t("cash.open.notes")} rows={2} value={notes} onChange={setNotes} />
        </ITGrid>
      </ITGrid>
      <ITText muted className="mt-2 !text-[11.5px]">
        {t("cash.open.hint")}
      </ITText>
      <DialogFooter onCancel={onClose} onConfirm={() => void submit()} confirmLabel={t("cash.open.confirm")} busy={busy} />
    </ITDialog>
  );
}
