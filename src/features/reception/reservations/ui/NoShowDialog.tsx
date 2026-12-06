import { useEffect, useState } from "react";
import { ITAlert, ITDialog, ITText, ITTextarea } from "@axzydev/axzy_ui_system";
import { FaUserSlash } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { useSuccessToast } from "@app/toast/useSuccessToast";
import { DialogHeader } from "@shared/ui/dialog-header";
import { DialogFooter } from "@shared/ui/dialog-footer";
import { receptionApi } from "../api/receptionApi";
import { errorCode } from "../lib";

interface Props {
  open: boolean;
  reservationId: string;
  folio: string;
  onClose: () => void;
  onDone: () => void;
}

/** Marca la reserva como No-show (libera la habitación); el motivo es opcional. */
export default function NoShowDialog({ open, reservationId, folio, onClose, onDone }: Props) {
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
    setBusy(true);
    setError(null);
    try {
      await receptionApi.noShow(reservationId, reason.trim() || null);
      notify(t("noShow.done"));
      onDone();
    } catch (err) {
      setError(errorCode(err) === "RESERVATION_NOT_DUE" ? t("noShow.notDue") : (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ITDialog isOpen={open} onClose={onClose} className="max-w-lg" padded>
      <DialogHeader
        icon={<FaUserSlash />}
        tone="warning"
        title={t("noShow.title")}
        subtitle={t("noShow.subtitle", { folio })}
      />
      {error && (
        <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
          {error}
        </ITAlert>
      )}
      <ITText muted className="mb-3 !text-[12.5px]">
        {t("noShow.message")}
      </ITText>
      <ITTextarea name="noShowReason" label={t("noShow.reason")} rows={3} value={reason} onChange={setReason} />
      <DialogFooter
        onCancel={onClose}
        onConfirm={() => void submit()}
        confirmLabel={t("noShow.confirm")}
        busy={busy}
        danger
      />
    </ITDialog>
  );
}
