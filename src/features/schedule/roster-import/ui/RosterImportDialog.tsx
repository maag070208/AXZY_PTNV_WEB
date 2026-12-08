import { useState, type DragEvent } from "react";
import { ITAlert, ITButton, ITDialog, ITFlex, ITText } from "@axzydev/axzy_ui_system";
import { FaDownload, FaFileExcel, FaUpload } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { dateLocale } from "@shared/i18n";
import { DialogHeader } from "@shared/ui/dialog-header";
import type { RosterImportCell, RosterImportCellState, RosterImportRow } from "@entities/schedule";
import type { UseRosterImport } from "../model/useRosterImport";

const dayLabel = (iso: string) => {
  const d = new Date(`${iso}T00:00:00Z`);
  const name = d.toLocaleDateString(dateLocale(), { weekday: "short", timeZone: "UTC" }).replace(".", "");
  const date = d.toLocaleDateString(dateLocale(), { day: "2-digit", month: "2-digit", timeZone: "UTC" });
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${date}`;
};

const ROW_CODES: Record<string, true> = { EMPLOYEE_NUMBER_MISSING: true, EMPLOYEE_NOT_FOUND: true, OUT_OF_SCOPE: true, DUPLICATE_EMPLOYEE: true };

interface Props {
  open: boolean;
  onClose: () => void;
  fx: UseRosterImport;
  departmentId: string;
  /** Primer día de la semana que se carga (`YYYY-MM-DD`). */
  weekDate: string;
}

/**
 * Asistente de la carga del rol: subir (arrastrando) → revisar la cuadrícula
 * personas × 7 días con antes/después y errores → confirmar.
 */
export default function RosterImportDialog({ open, onClose, fx, departmentId, weekDate }: Props) {
  const { t } = useTranslation("schedules");
  const [dragging, setDragging] = useState(false);

  /** "3 al 9 de diciembre" o "29 de diciembre al 4 de enero", según la semana en pantalla. */
  const weekRange = (start: string) => {
    const from = new Date(`${start}T00:00:00Z`);
    const to = new Date(from.getTime() + 6 * 86_400_000);
    const month = (d: Date) => d.toLocaleDateString(dateLocale(), { month: "long", timeZone: "UTC" });
    const vars = { from: from.getUTCDate(), to: to.getUTCDate(), fromMonth: month(from), toMonth: month(to) };
    return from.getUTCMonth() === to.getUTCMonth()
      ? t("roster.import.weekRange", vars)
      : t("roster.import.weekRangeCross", vars);
  };

  const stateText = (s: RosterImportCellState | null) =>
    !s ? "—" : s.dayType === "SHIFT" ? (s.scheduleName ?? "") : t(`roster.states.${s.dayType}` as never);

  const rowError = (r: RosterImportRow) => (r.rowError ? t(`roster.import.rowErrors.${r.rowError.code}` as never) : null);
  const cellError = (c: RosterImportCell) =>
    c.error
      ? `${t(`roster.import.cellErrors.${c.error.code}` as never)}${c.error.candidates?.length ? ` (${c.error.candidates.join(", ")})` : ""}`
      : null;

  const problemText = (code: string) =>
    code in ROW_CODES ? t(`roster.import.rowErrors.${code}` as never) : t(`roster.import.cellErrors.${code}` as never);

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) void fx.selectFile(dropped);
  };

  const close = () => {
    fx.reset();
    onClose();
  };

  const summary = fx.preview?.summary;
  const closed = fx.preview?.week.closed ?? false;

  return (
    <ITDialog isOpen={open} onClose={close} className="max-w-5xl">
      <DialogHeader
        icon={<FaFileExcel />}
        tone="primary"
        title={t("roster.import.title")}
        subtitle={t(`roster.import.step.${fx.step}` as never, { week: weekRange(weekDate) })}
      />
      <ITFlex direction="column" gap={3}>
        {fx.error && (
          <ITAlert variant="error" dismissible onDismiss={() => fx.setError(null)}>
            {fx.error}
          </ITAlert>
        )}

        {fx.step === "upload" && (
          <>
            {/* Guía corta para quien llena la hoja (jefes de área). Números a
                mano: los estilos globales quitan los marcadores de lista. */}
            <ol className="m-0 list-none space-y-1.5 rounded-xl bg-[#fff4cc] px-4 py-3 text-[13px] text-[#5a3e00]">
              {(t("roster.import.howTo", { returnObjects: true }) as string[]).map((line, i) => (
                <li key={line} className="flex gap-2">
                  <span className="font-bold">{i + 1}.</span>
                  <span>{line}</span>
                </li>
              ))}
            </ol>
            <ITText className="!text-[13px] font-bold text-[#9a3412]">{t("roster.import.dontChange")}</ITText>
            <div>
              <ITButton variant="outlined" color="secondary" size="sm" onClick={() => void fx.downloadTemplate(departmentId || undefined)}>
                <ITFlex align="center" gap={1}>
                  <FaDownload size={11} />
                  <ITText as="span" className="text-[11px] font-bold">{t("roster.import.downloadTemplate")}</ITText>
                </ITFlex>
              </ITButton>
            </div>
            <input
              ref={fx.inputRef}
              type="file"
              accept=".xlsx,.xls"
              className="hidden"
              onChange={(e) => void fx.selectFile(e.target.files?.[0] ?? null)}
            />
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              className={`flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed px-6 py-10 ${
                dragging ? "border-sky-500 bg-sky-50" : "border-slate-300 bg-slate-50/60"
              }`}
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-600">
                <FaFileExcel size={20} />
              </span>
              <ITText className="!text-[13px] font-semibold text-slate-600">{t("roster.import.dropHint")}</ITText>
              <ITButton variant="filled" color="primary" size="sm" disabled={fx.loading} onClick={() => fx.inputRef.current?.click()}>
                <ITFlex align="center" gap={1}>
                  <FaUpload size={11} className="text-white" />
                  <ITText as="span" className="text-[11px] font-bold !text-white">
                    {fx.loading ? t("roster.import.reading") : t("roster.import.chooseFile")}
                  </ITText>
                </ITFlex>
              </ITButton>
            </div>
          </>
        )}

        {fx.step === "review" && fx.preview && summary && (
          <>
            {/* Barra de acciones pegada arriba con el resumen y «Confirmar» */}
            <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-2.5">
              <span className="text-[13px] text-slate-700">
                {t("roster.import.summary", {
                  valid: summary.validRows,
                  total: summary.rows,
                  changed: summary.changedCells,
                  errors: summary.errorRows,
                })}
              </span>
              <ITFlex gap={2}>
                <ITButton variant="outlined" color="secondary" size="sm" onClick={fx.reset} disabled={fx.confirming}>
                  {t("roster.import.changeFile")}
                </ITButton>
                <ITButton
                  variant="filled"
                  color="primary"
                  size="sm"
                  disabled={fx.confirming || closed || summary.validRows === 0}
                  onClick={() => void fx.confirm()}
                >
                  <ITText as="span" className="text-[12px] font-bold !text-white">
                    {fx.confirming ? t("roster.import.confirming") : t("roster.import.confirm", { count: summary.validRows })}
                  </ITText>
                </ITButton>
              </ITFlex>
            </div>
            {closed && <ITAlert variant="warning">{t("roster.closedNotice")}</ITAlert>}
            {summary.errorRows > 0 && <ITAlert variant="warning">{t("roster.import.errorsSkipped", { count: summary.errorRows })}</ITAlert>}
            {summary.warningCells > 0 && <ITAlert variant="info">{t("roster.import.warnings", { count: summary.warningCells })}</ITAlert>}

            <div className="max-h-[55vh] overflow-auto rounded-[10px] border border-slate-200 bg-white">
              <table className="w-full min-w-[760px] border-separate border-spacing-0 text-[12px]">
                <thead>
                  <tr>
                    <th className="sticky left-0 top-0 z-20 min-w-[170px] border-b border-slate-200 bg-slate-50 px-3 py-2 text-left font-bold text-slate-600">
                      {t("roster.person")}
                    </th>
                    {fx.preview.week.days.map((d) => (
                      <th key={d} className="sticky top-0 z-10 min-w-[104px] border-b border-slate-200 bg-slate-50 px-2 py-2 text-center font-bold text-slate-600">
                        {dayLabel(d)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {fx.preview.rows.map((r) => {
                    const err = rowError(r);
                    return (
                      <tr key={r.row} className={r.valid ? "" : "bg-red-50/60"}>
                        <td className="sticky left-0 z-[5] border-b border-slate-100 bg-white px-3 py-1.5 align-top">
                          <span className="block font-semibold text-slate-800">{r.name || "—"}</span>
                          <span className="block text-[11px] text-slate-500">
                            #{r.employeeNumber || "?"} · {t("roster.import.row", { row: r.row })}
                          </span>
                          {r.weekNote && <span className="block text-[11px] italic text-amber-700">{r.weekNote}</span>}
                          {err && <span className="block text-[11px] font-semibold text-red-700">{err}</span>}
                        </td>
                        {r.cells.map((c) => {
                          const error = cellError(c);
                          const bg = error ? "#fee2e2" : c.action === "SET" && !c.unchanged ? "#dcfce7" : "#ffffff";
                          return (
                            <td key={c.date} className="border-b border-slate-100 p-1 text-center align-top" style={{ background: bg }}>
                              {c.action === "KEEP" ? (
                                <span className="text-slate-300">·</span>
                              ) : error ? (
                                <>
                                  <span className="block font-semibold text-red-700">{c.raw}</span>
                                  <span className="block text-[11px] text-red-700">{error}</span>
                                </>
                              ) : (
                                <>
                                  {c.before && !c.unchanged && (
                                    <span className="block text-[11px] text-slate-400 line-through">{stateText(c.before)}</span>
                                  )}
                                  <span className="block font-semibold text-slate-800">{stateText(c.after)}</span>
                                  {c.unchanged && <span className="block text-[10px] text-slate-400">{t("roster.import.same")}</span>}
                                  {c.warning && <span className="block text-[10px] font-semibold text-amber-700">{t("roster.import.permissionAssumedPaid")}</span>}
                                </>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {fx.step === "done" && fx.result && (
          <>
            <ITAlert variant="success">
              {t("roster.import.done", { cells: fx.result.cellsWritten, rows: fx.result.rowsApplied })}
            </ITAlert>
            {fx.result.skipped.length > 0 && (
              <div className="rounded-xl border-2 border-red-300 bg-red-50 p-3" role="alert">
                <ITText className="block text-[14px] font-bold text-red-800">
                  {t("roster.import.skippedTitle")} ({fx.result.skipped.length})
                </ITText>
                <ITText className="mb-2 block text-[12px] text-red-700">{t("roster.import.skippedHelp")}</ITText>
                <div className="max-h-[40vh] overflow-auto rounded-lg border border-red-200 bg-white">
                  <table className="w-full text-[12px]">
                    <thead>
                      <tr className="bg-red-100 text-left text-red-900">
                        <th className="px-3 py-1.5">{t("roster.import.skippedColPerson")}</th>
                        <th className="px-3 py-1.5">{t("roster.import.skippedColDay")}</th>
                        <th className="px-3 py-1.5">{t("roster.import.skippedColReason")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {fx.result.skipped.flatMap((row) =>
                        row.problems.map((p, i) => (
                          <tr key={`${row.row}-${i}`} className="border-t border-red-100 align-top">
                            <td className="px-3 py-1.5">
                              <span className="font-semibold text-slate-800">{row.name || "—"}</span>
                              <span className="block text-[11px] text-slate-500">#{row.employeeNumber || "?"} · {t("roster.import.row", { row: row.row })}</span>
                            </td>
                            <td className="px-3 py-1.5 whitespace-nowrap">{p.date ? dayLabel(p.date) : t("roster.import.wholeRow")}</td>
                            <td className="px-3 py-1.5 text-red-800">
                              {problemText(p.code)}
                              {p.raw && p.date ? <span className="block text-[11px] text-slate-500">«{p.raw}»</span> : null}
                              {p.candidates?.length ? <span className="block text-[11px] text-slate-500">{p.candidates.join(", ")}</span> : null}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
            <ITFlex justify="end">
              <ITButton variant="filled" color="primary" size="sm" onClick={close}>
                <ITText as="span" className="text-[12px] font-bold !text-white">{t("roster.import.close")}</ITText>
              </ITButton>
            </ITFlex>
          </>
        )}
      </ITFlex>
    </ITDialog>
  );
}
