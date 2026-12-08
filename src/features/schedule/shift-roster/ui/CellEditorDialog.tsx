import { useEffect, useState } from "react";
import { ITButton, ITDialog, ITFlex } from "@axzydev/axzy_ui_system";
import { LuPencil } from "react-icons/lu";
import { useTranslation } from "react-i18next";
import { ROSTER_STATE_TYPES, type Schedule } from "@entities/schedule";
import { DialogHeader } from "@shared/ui/dialog-header";
import { REST_VALUE, stateValue } from "../model/useShiftRoster";

interface Props {
  open: boolean;
  /** Persona y fecha legibles ("Ana · Jue 03/12"). */
  title: string;
  schedules: Schedule[];
  /** Valor actual de la celda (con cambios sin guardar incluidos). */
  value: string;
  note: string;
  onClose: () => void;
  onApply: (value: string, note: string) => void;
}

/**
 * Editor de una celda del rol: estado del día (turno, descanso, vacaciones,
 * permiso, incapacidad, falta o «horario base») y su nota. Los cambios quedan
 * pendientes hasta «Guardar».
 */
export default function CellEditorDialog({ open, title, schedules, value, note, onClose, onApply }: Props) {
  const { t } = useTranslation("schedules");
  const [draftValue, setDraftValue] = useState(value);
  const [draftNote, setDraftNote] = useState(note);

  useEffect(() => {
    if (open) {
      setDraftValue(value);
      setDraftNote(note);
    }
  }, [open, value, note]);

  return (
    <ITDialog isOpen={open} onClose={onClose} className="max-w-md">
      <DialogHeader icon={<LuPencil />} tone="primary" title={t("roster.cellEditor.title")} subtitle={title} />
      <ITFlex direction="column" gap={3}>
        <label className="text-[12px] font-semibold text-slate-600">
          {t("roster.cellEditor.state")}
          <select
            value={draftValue}
            onChange={(e) => setDraftValue(e.target.value)}
            className="mt-1 block w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
          >
            <option value="">{t("roster.baseOption")}</option>
            {schedules.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
            <option value={REST_VALUE}>{t("roster.states.REST")}</option>
            {ROSTER_STATE_TYPES.filter((x) => x !== "REST").map((x) => (
              <option key={x} value={stateValue(x)}>
                {t(`roster.states.${x}` as never)}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[12px] font-semibold text-slate-600">
          {t("roster.cellEditor.note")}
          <textarea
            value={draftNote}
            maxLength={300}
            rows={3}
            disabled={draftValue === ""}
            onChange={(e) => setDraftNote(e.target.value)}
            className="mt-1 block w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm disabled:bg-slate-50"
          />
          {draftValue === "" && <span className="text-[11.5px] font-normal text-slate-500">{t("roster.cellEditor.noteNeedsState")}</span>}
        </label>
        <ITFlex justify="end" gap={2}>
          <ITButton variant="outlined" color="secondary" size="sm" onClick={onClose}>
            {t("cancel")}
          </ITButton>
          <ITButton variant="filled" color="primary" size="sm" onClick={() => onApply(draftValue, draftValue === "" ? "" : draftNote)}>
            {t("roster.cellEditor.apply")}
          </ITButton>
        </ITFlex>
      </ITFlex>
    </ITDialog>
  );
}
