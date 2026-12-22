import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ITDataTableFetchParams } from "@axzydev/axzy_ui_system";
import {
  buildDetailRows,
  hoursDecimal,
  scheduleApi,
  toDayKey,
  type PrePayroll,
  type WeeklyAttendanceDetailRow,
  type WeeklyAttendanceMode,
  type WeeklyAttendancePdfPayload,
  type WeeklyAttendanceReport,
  type WeeklyAttendanceRow,
} from "@entities/schedule";
import { applyClientTableParams } from "@shared/api/clientTable";
import { fileName } from "@shared/i18n";
import { useDepartmentOptions } from "@entities/department";
import { useWeekStartDay } from "@entities/sys-config";
import { useDebouncedValue } from "@shared/lib/useDebouncedValue";
import { detailFields, summaryFields } from "./fields";

/** Genera el PDF (lo inyecta la página desde el widget de reportes). */
export type DownloadWeeklyAttendancePdf = (payload: WeeklyAttendancePdfPayload) => Promise<void>;

/** Genera el PDF de la prenómina (lo inyecta la página desde el widget de reportes). */
export type DownloadPrePayrollPdf = (data: PrePayroll) => Promise<void>;

export type { WeeklyAttendanceMode } from "@entities/schedule";

const shiftDays = (date: Date, days: number) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};

/**
 * Estado del reporte semanal de asistencia: semana (cualquier día de ella;
 * el API la acomoda al primer día configurado), departamento y búsqueda.
 */
/** Semana ISO del día (`YYYY-MM-DD`): el número de periodo de la pre-nómina. */
const isoWeekOf = (key: string): number => {
  const [y, m, d] = key.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  date.setUTCDate(date.getUTCDate() + 4 - (date.getUTCDay() || 7));
  const yearStart = Date.UTC(date.getUTCFullYear(), 0, 1);
  return Math.ceil(((date.getTime() - yearStart) / 86400000 + 1) / 7);
};

export const useWeeklyAttendance = ({
  downloadPdf,
  downloadPrePayrollPdf,
}: {
  downloadPdf: DownloadWeeklyAttendancePdf;
  downloadPrePayrollPdf: DownloadPrePayrollPdf;
}) => {
  const { t } = useTranslation(["weekly-attendance", "common"]);
  const [weekDate, setWeekDate] = useState(() => new Date());
  const [departmentId, setDepartmentId] = useState("");
  const [search, setSearch] = useState("");
  const q = useDebouncedValue(search.trim(), 350);
  const [report, setReport] = useState<WeeklyAttendanceReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [weekReport, setWeekReport] = useState<{ date: string; report: WeeklyAttendanceReport } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [mode, setMode] = useState<WeeklyAttendanceMode>("SUMMARY");
  /** Filtros/orden vigentes de la tabla (columnas), para que el PDF salga igual. */
  const [tableParams, setTableParams] = useState<ITDataTableFetchParams | null>(null);
  /**
   * Sube con cada reporte cargado. La tabla es client-side y solo refetchea si
   * cambia alguno de sus disparadores (página/filtros/orden/`reloadTrigger`):
   * al llegar datos nuevos hay que empujarla con esto o se queda con lo viejo.
   */
  const [reportVersion, setReportVersion] = useState(0);
  const departments = useDepartmentOptions();
  const weekStart = useWeekStartDay();

  /** Rango [inicio, fin] de la semana según `WEEK_START_DAY` (por defecto jueves→miércoles). */
  const rangeValue = useMemo<[Date, Date]>(() => {
    const offset = (weekDate.getDay() - weekStart + 7) % 7;
    const start = new Date(weekDate);
    start.setDate(weekDate.getDate() - offset);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    return [start, end];
  }, [weekDate, weekStart]);

  const date = toDayKey(weekDate);
  /** Firma de los filtros de la barra: reinicia la tabla (página/filtros de columna). */
  const queryKey = `${date}|${departmentId}|${q}`;
  useEffect(() => {
    let active = true;
    const request = new AbortController();
    setLoading(true);
    setError(null);
    scheduleApi
      .weeklyAttendance({ date, departmentId: departmentId || undefined, q: q || undefined }, request.signal)
      .then((res) => {
        if (!active) return;
        setReport(res);
        if (!departmentId && !q) setWeekReport({ date, report: res });
        setReportVersion((v) => v + 1);
      })
      .catch((e: unknown) => active && setError(e instanceof Error ? e.message : t("loadError")))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
      request.abort();
    };
  }, [date, departmentId, q, t]);

  /**
   * Reporte de la semana SIN los filtros de la tabla. La revisión y el cierre
   * son de TODA la semana: con la tabla filtrada por departamento, `report` solo
   * trae ese departamento y no alcanza para validar el cierre.
   */
  const filtered = Boolean(departmentId || q);
  // Sin filtros `report` ya es la semana completa: solo se pide aparte al filtrar.
  const hasWeek = weekReport?.date === date;
  useEffect(() => {
    if (!filtered || hasWeek) return undefined;
    let active = true;
    const request = new AbortController();
    scheduleApi
      .weeklyAttendance({ date }, request.signal)
      .then((res) => active && setWeekReport({ date, report: res }))
      .catch(() => active && setWeekReport(null));
    return () => {
      active = false;
      request.abort();
    };
  }, [date, filtered, hasWeek]);
  const reviewReport = hasWeek ? weekReport.report : null;

  const departmentName = useMemo(
    () => departments.data.find((d) => d.id === departmentId)?.name ?? null,
    [departments.data, departmentId]
  );

  /** Filas de la vista Detallada (una por persona y día). */
  const detailRows = useMemo<WeeklyAttendanceDetailRow[]>(
    () => (report ? buildDetailRows(report) : []),
    [report]
  );

  const exportPdf = useCallback(async () => {
    if (!report) return;
    setExporting(true);
    try {
      // El PDF replica la tabla: la vista vigente (Resumida/Detallada) con sus
      // filtros de columna y su orden (la barra ya se aplicó al pedir `report`).
      const detail = mode === "DETAIL";
      const rows = detail
        ? applyClientTableParams<WeeklyAttendanceDetailRow>(detailRows, tableParams, detailFields)
        : applyClientTableParams<WeeklyAttendanceRow>(report.rows, tableParams, summaryFields);
      await downloadPdf({ report, mode, rows, meta: { departmentName } });
    } catch (e) {
      setError(e instanceof Error ? e.message : t("common:errors.report"));
    } finally {
      setExporting(false);
    }
  }, [report, mode, detailRows, tableParams, downloadPdf, departmentName, t]);

  /** CSV de la tabla resumida. */
  const exportCsv = useCallback(() => {
    if (!report || report.rows.length === 0) return;
    const header = [
      t("columns.employee"),
      t("columns.department"),
      t("columns.hours"),
      t("columns.overtime"),
      t("columns.approved"),
      t("columns.absences"),
      t("columns.incomplete"),
    ];
    const lines = report.rows.map((row) => [
      row.employeeNumber ? `${row.name} (#${row.employeeNumber})` : row.name,
      row.departmentName ?? "",
      hoursDecimal(row.totals.workedMin),
      hoursDecimal(row.totals.extraMin),
      hoursDecimal(row.totals.approvedExtraMin),
      row.totals.absences,
      row.totals.incompleteDays,
    ]);
    const escape = (cell: unknown) => `"${String(cell ?? "").replace(/"/g, '""')}"`;
    const csv = [header, ...lines].map((row) => row.map(escape).join(",")).join("\r\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${fileName("payroll")}_${report.range.days[0]}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }, [report, t]);

  /** Excel de la pre-nómina en el formato que RH manda a México (lo arma la API). */
  /** PDF de la prenómina: pide el JSON a la API (mismas reglas que el Excel) y lo dibuja. */
  const exportPrePayrollPdf = useCallback(async () => {
    setExporting(true);
    try {
      const data = await scheduleApi.weeklyAttendancePrePayroll({
        date,
        ...(departmentId && { departmentId }),
        ...(q && { q }),
      });
      await downloadPrePayrollPdf(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("common:errors.report"));
    } finally {
      setExporting(false);
    }
  }, [date, departmentId, q, downloadPrePayrollPdf, t]);

  const exportExcel = useCallback(async () => {
    setExporting(true);
    try {
      const blob = await scheduleApi.weeklyAttendanceExcel({
        date,
        ...(departmentId && { departmentId }),
        ...(q && { q }),
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `PRENOMINA_${isoWeekOf(date)}.xlsx`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("common:errors.report"));
    } finally {
      setExporting(false);
    }
  }, [date, departmentId, q, t]);

  return {
    t,
    weekDate,
    setWeekDate,
    rangeValue,
    previousWeek: () => setWeekDate((d) => shiftDays(d, -7)),
    nextWeek: () => setWeekDate((d) => shiftDays(d, 7)),
    thisWeek: () => setWeekDate(new Date()),
    departmentId,
    setDepartmentId,
    departments,
    search,
    setSearch,
    mode,
    setMode,
    report,
    reviewReport,
    detailRows,
    tableParams,
    setTableParams,
    reportVersion,
    queryKey,
    loading,
    error,
    setError,
    exporting,
    exportPdf,
    exportCsv,
    exportExcel,
    exportPrePayrollPdf,
  };
};

export type UseWeeklyAttendance = ReturnType<typeof useWeeklyAttendance>;
