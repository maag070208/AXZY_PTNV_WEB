import { useState } from "react";
import { ITButton, ITFlex, ITText } from "@axzydev/axzy_ui_system";
import { LuDownload, LuUpload } from "react-icons/lu";
import { useTranslation } from "react-i18next";
import { useRosterImport } from "../model/useRosterImport";
import RosterImportDialog from "./RosterImportDialog";

interface Props {
  /** Primer día de la semana en pantalla (`YYYY-MM-DD`). */
  weekDate: string;
  departmentId: string;
  disabled: boolean;
  guard: (action: () => void) => void;
  onImported: (message: string) => void;
}

/** Botones «Plantilla» y «Cargar» del rol semanal + el asistente de carga. */
export default function RosterImportControls({ weekDate, departmentId, disabled, guard, onImported }: Props) {
  const { t } = useTranslation("schedules");
  const [open, setOpen] = useState(false);
  const fx = useRosterImport(weekDate, (res) => onImported(t("roster.import.done", { cells: res.cellsWritten, rows: res.rowsApplied })));

  return (
    <>
      <ITButton variant="outlined" color="secondary" size="sm" onClick={() => void fx.downloadTemplate(departmentId || undefined)}>
        <ITFlex align="center" gap={1}>
          <LuDownload size={13} />
          <ITText as="span" className="text-[11px] font-bold">{t("roster.import.template")}</ITText>
        </ITFlex>
      </ITButton>
      <ITButton variant="outlined" color="secondary" size="sm" disabled={disabled} onClick={() => guard(() => setOpen(true))}>
        <ITFlex align="center" gap={1}>
          <LuUpload size={13} />
          <ITText as="span" className="text-[11px] font-bold">{t("roster.import.upload")}</ITText>
        </ITFlex>
      </ITButton>
      <RosterImportDialog open={open} onClose={() => setOpen(false)} fx={fx} departmentId={departmentId} weekDate={weekDate} />
    </>
  );
}
