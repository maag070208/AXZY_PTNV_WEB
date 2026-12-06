import { useMemo, useState } from "react";
import { ITAlert, ITButton, ITDatePicker, ITFlex } from "@axzydev/axzy_ui_system";
import { FaFileCsv, FaFilePdf } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { fileName } from "@shared/i18n";
import { FilterPills } from "@shared/ui/filter-pills";
import { StickyActions } from "@shared/ui/sticky-actions";
import { TabBar, type TabBarItem } from "@shared/ui/tab-bar";
import { toDayString } from "@shared/utils/dates";
import type { KpiReport } from "../../shared";
import { buildKpiCsv, downloadTextFile } from "../lib/csv";
import { useKpiReport } from "../model/useKpiReport";
import GuestHistoryPanel from "./GuestHistoryPanel";
import KpiReportView from "./KpiReportView";

type ReportTab = "kpis" | "guests";
type Preset = "last7" | "last30" | "month" | "custom";
type DateRange = [Date | null, Date | null];

const MAX_DAYS = 366;

const startOfDay = (date: Date): Date => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
};

const presetRange = (preset: Exclude<Preset, "custom">): DateRange => {
  const today = startOfDay(new Date());
  if (preset === "month") return [new Date(today.getFullYear(), today.getMonth(), 1), today];
  const start = new Date(today);
  start.setDate(start.getDate() - (preset === "last7" ? 6 : 29));
  return [start, today];
};

interface Props {
  /** Generador del PDF del reporte (lo inyecta la página desde `@widgets/reports`). */
  onDownloadPdf?: (report: KpiReport) => Promise<void>;
}

/** Reportes de Recepción: KPIs del periodo (PDF/CSV) e historial del huésped. */
export default function ReportsPanel({ onDownloadPdf }: Props) {
  const { t } = useTranslation("reception");
  const [tab, setTab] = useState<ReportTab>("kpis");
  const [preset, setPreset] = useState<Preset>("last30");
  const [range, setRange] = useState<DateRange>(() => presetRange("last30"));

  const from = range[0] ? toDayString(range[0]) : "";
  const to = range[1] ? toDayString(range[1]) : "";
  const span = range[0] && range[1] ? Math.round((range[1].getTime() - range[0].getTime()) / 86_400_000) + 1 : 0;
  const invalid = !!range[0] && !!range[1] && (span < 1 || span > MAX_DAYS);
  const { report, error, loading } = useKpiReport(invalid ? "" : from, invalid ? "" : to);

  const tabs: TabBarItem<ReportTab>[] = [
    { id: "kpis", label: t("reports.tabs.kpis") },
    { id: "guests", label: t("reports.tabs.guests") },
  ];

  const labels = useMemo(
    () => ({
      date: t("reports.csv.date"),
      roomsAvailable: t("reports.csv.roomsAvailable"),
      roomsSold: t("reports.csv.roomsSold"),
      occupancy: t("reports.csv.occupancy"),
      roomRevenue: t("reports.kpi.roomRevenue"),
      otherRevenue: t("reports.kpi.otherRevenue"),
      adr: t("reports.kpi.adr"),
      revpar: t("reports.kpi.revpar"),
      arrivals: t("audit.metrics.arrivals"),
      departures: t("audit.metrics.departures"),
      walkIns: t("audit.metrics.walkIns"),
      noShows: t("reports.kpi.noShows"),
      cancellations: t("reports.kpi.cancellations"),
      provisional: t("reports.provisional"),
      total: t("reports.csv.total"),
      yes: t("detail.yes"),
    }),
    [t]
  );

  const exportCsv = () => {
    if (!report) return;
    downloadTextFile(buildKpiCsv(report, labels), `${fileName("receptionReport")}_${report.from}_${report.to}.csv`);
  };

  return (
    <ITFlex direction="column" gap={4}>
      {tab === "kpis" && (
        <StickyActions>
          <ITButton
            variant="outlined"
            color="gray"
            icon={<FaFileCsv size={12} />}
            label={t("reports.exportCsv")}
            disabled={!report}
            onClick={exportCsv}
          />
          {onDownloadPdf && (
            <ITButton
              variant="filled"
              color="primary"
              icon={<FaFilePdf size={12} />}
              label={t("reports.exportPdf")}
              disabled={!report}
              onClick={() => report && void onDownloadPdf(report)}
            />
          )}
        </StickyActions>
      )}

      <TabBar items={tabs} value={tab} onChange={setTab} />

      {tab === "kpis" ? (
        <>
          <ITFlex align="end" wrap="wrap" gap={3}>
            <FilterPills
              items={[
                { id: "last7" as Preset, label: t("reports.period.last7") },
                { id: "last30" as Preset, label: t("reports.period.last30") },
                { id: "month" as Preset, label: t("reports.period.month") },
                { id: "custom" as Preset, label: t("reports.period.custom") },
              ]}
              value={preset}
              onChange={(value) => {
                setPreset(value);
                if (value !== "custom") setRange(presetRange(value));
              }}
            />
            <div className="min-w-[240px] max-w-[340px] flex-1">
              <ITDatePicker
                name="receptionReportRange"
                label={t("reports.period.range")}
                range
                value={range}
                onChange={(event) => {
                  const value = event.target.value;
                  if (Array.isArray(value)) {
                    setPreset("custom");
                    setRange(value);
                  }
                }}
                className="w-full min-w-0"
              />
            </div>
          </ITFlex>
          {invalid && <ITAlert variant="warning">{t("reports.period.tooLong", { max: MAX_DAYS })}</ITAlert>}
          {error && <ITAlert variant="error">{error}</ITAlert>}
          {report && !invalid && <KpiReportView report={report} />}
          {loading && !report && null}
        </>
      ) : (
        <GuestHistoryPanel />
      )}
    </ITFlex>
  );
}
