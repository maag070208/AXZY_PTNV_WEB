import { useEffect, useState } from "react";
import { ITAlert, ITDialog, ITText, ITTextarea } from "@axzydev/axzy_ui_system";
import { FaBan } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { useSuccessToast } from "@app/toast/useSuccessToast";
import { DialogHeader } from "@shared/ui/dialog-header";
import { DialogFooter } from "@shared/ui/dialog-footer";
import { receptionApi } from "../api/receptionApi";
import type { ReservationChargeRow } from "../model/types";
import { errorCode } from "../lib";

interface Props {
  open: boolean;
  charge: ReservationChargeRow | null;
  onClose: () => void;
  onDone: () => void;
}

/** Anula un cargo (no se borra): el motivo es obligatorio. */
export default function VoidChargeDialog({ open, charge, onClose, onDone }: Props) {
  const { t } = useTranslation("reception");
  const notify = useSuccessToast();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setReason("");
    setError(null);
  }, [open]);

  const submit = async () => {
    if (!charge) return;
    if (!reason.trim()) {
      setError(t("charge.void.validation"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await receptionApi.voidCharge(charge.id, reason.trim());
      notify(t("charge.void.done"));
      onDone();
    } catch (err) {
      setError(errorCode(err) === "CHARGE_ALREADY_VOIDED" ? t("charge.void.already") : (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ITDialog isOpen={open} onClose={onClose} className="max-w-lg" padded>
      <DialogHeader
        icon={<FaBan />}
        tone="warning"
        title={t("charge.void.title")}
        subtitle={charge?.description ?? ""}
      />
      {error && (
        <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
          {error}
        </ITAlert>
      )}
      <ITText muted className="mb-3 !text-[12.5px]">
        {t("charge.void.message")}
      </ITText>
      <ITTextarea name="voidChargeReason" label={t("charge.void.reason")} rows={3} value={reason} onChange={setReason} />
      <DialogFooter onCancel={onClose} onConfirm={() => void submit()} confirmLabel={t("charge.void.confirm")} busy={busy} danger />
    </ITDialog>
  );
}
