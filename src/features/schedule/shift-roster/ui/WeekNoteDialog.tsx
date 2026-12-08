import { useEffect, useState } from "react";
import { ITButton, ITDialog, ITFlex } from "@axzydev/axzy_ui_system";
import { LuNotebookPen } from "react-icons/lu";
import { useTranslation } from "react-i18next";
import { DialogHeader } from "@shared/ui/dialog-header";

interface Props {
  open: boolean;
  /** Nombre de la persona. */
  title: string;
  value: string;
  saving: boolean;
  onClose: () => void;
  onSave: (text: string) => void;
}

/** INCIDENCIAS de la semana de una persona (nota informativa; texto vacío la borra). */
export default function WeekNoteDialog({ open, title, value, saving, onClose, onSave }: Props) {
  const { t } = useTranslation("schedules");
  const [draft, setDraft] = useState(value);
  useEffect(() => {
    if (open) setDraft(value);
  }, [open, value]);

  return (
    <ITDialog isOpen={open} onClose={onClose} className="max-w-md">
      <DialogHeader icon={<LuNotebookPen />} tone="primary" title={t("roster.weekNoteEdit.title")} subtitle={title} />
      <ITFlex direction="column" gap={3}>
        <label className="text-[12px] font-semibold text-slate-600">
          {t("roster.weekNoteEdit.hint")}
          <textarea
            value={draft}
            maxLength={500}
            rows={4}
            placeholder={t("roster.weekNoteEdit.placeholder")}
            onChange={(e) => setDraft(e.target.value)}
            className="mt-1 block w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
          />
        </label>
        <ITFlex justify="end" gap={2}>
          <ITButton variant="outlined" color="secondary" size="sm" onClick={onClose} disabled={saving}>
            {t("cancel")}
          </ITButton>
          <ITButton variant="filled" color="primary" size="sm" onClick={() => onSave(draft)} disabled={saving}>
            {t("roster.weekNoteEdit.save")}
          </ITButton>
        </ITFlex>
      </ITFlex>
    </ITDialog>
  );
}
