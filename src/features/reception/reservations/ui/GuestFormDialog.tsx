import { useEffect, useState } from "react";
import { ITAlert, ITCheckbox, ITDialog, ITFlex, ITInput } from "@axzydev/axzy_ui_system";
import { FaUserPlus } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { useSuccessToast } from "@app/toast/useSuccessToast";
import { DialogHeader } from "@shared/ui/dialog-header";
import { DialogFooter } from "@shared/ui/dialog-footer";
import { receptionApi } from "../api/receptionApi";

interface Props {
  open: boolean;
  reservationId: string;
  onClose: () => void;
  onSaved: () => void;
}

/** Alta de un acompañante. El API valida el máximo (`adultos + niños - 1`). */
export default function GuestFormDialog({ open, reservationId, onClose, onSaved }: Props) {
  const { t } = useTranslation("reception");
  const notify = useSuccessToast();
  const [fullName, setFullName] = useState("");
  const [document, setDocument] = useState("");
  const [isMinor, setIsMinor] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFullName("");
    setDocument("");
    setIsMinor(false);
    setError(null);
  }, [open]);

  const submit = async () => {
    if (!fullName.trim()) {
      setError(t("guests.validation.name"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await receptionApi.addGuest(reservationId, {
        fullName: fullName.trim(),
        document: document.trim() || null,
        isMinor,
      });
      notify(t("guests.added"));
      onSaved();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ITDialog isOpen={open} onClose={onClose} className="max-w-lg" padded>
      <DialogHeader icon={<FaUserPlus />} title={t("guests.addTitle")} subtitle={t("guests.addSubtitle")} />
      {error && (
        <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
          {error}
        </ITAlert>
      )}
      <ITFlex direction="column" gap={3}>
        <ITInput
          name="companionName"
          label={t("guests.fullName")}
          required
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
        />
        <ITInput
          name="companionDocument"
          label={t("form.document")}
          value={document}
          onChange={(event) => setDocument(event.target.value)}
        />
        <ITCheckbox checked={isMinor} onChange={() => setIsMinor((value) => !value)} label={t("guests.isMinor")} />
      </ITFlex>
      <DialogFooter onCancel={onClose} onConfirm={() => void submit()} confirmLabel={t("guests.add")} busy={busy} />
    </ITDialog>
  );
}
