import type { ReactElement } from "react";
import { ITChip, ITFlex, ITGrid, ITText } from "@axzydev/axzy_ui_system";
import { FaBan, FaBed, FaCalendarDay, FaChartLine, FaCoins, FaUserSlash } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { dyn } from "@shared/i18n/dyn";
import { dateLocale } from "@shared/i18n";
import { KpiTile } from "@shared/ui/kpi-tile";
import { PanelCard } from "@shared/ui/panel-card";
import { HBarChart, Sparkline, seriesColor } from "@shared/ui/charts";
import { parseLocalDay } from "@shared/utils/dates";
import { fmtDay, moneyIn, pct, type KpiReport } from "../../shared";

const shortDay = (value: string): string => {
  const date = parseLocalDay(value);
  return date ? date.toLocaleDateString(dateLocale(), { day: "2-digit", month: "short" }) : value;
};

interface Props {
  report: KpiReport;
}

/** KPIs, serie diaria, tablas por tipo y canal, cobros por método y pronóstico a 30 días. */
export default function KpiReportView({ report }: Props) {
  const { t } = useTranslation("reception");
  const tt = dyn(t);
  const { totals, days } = report;
  const provisionalDays = days.filter((day) => day.provisional).length;

  const tile = (label: string, value: string, icon: ReactElement, tone: "emerald" | "sky" | "amber" | "violet" | "rose" | "neutral", extra?: { hint?: string; visual?: ReactElement }) => (
    <ITGrid item xs={6} md={3}>
      <KpiTile label={label} value={value} icon={icon} tone={tone} hint={extra?.hint} visual={extra?.visual} />
    </ITGrid>
  );

  return (
    <ITFlex direction="column" gap={4}>
      {provisionalDays > 0 && (
        <ITText muted className="!text-[12px]">
          {t("reports.provisionalNote", { count: provisionalDays })}
        </ITText>
      )}

      <ITGrid container columns={12} spacing={3}>
        {tile(t("reports.kpi.occupancy"), pct(totals.occupancy), <FaBed size={13} />, "emerald", {
          hint: `${totals.roomsSold}/${totals.roomsAvailable}`,
          visual: <Sparkline data={days.map((day) => day.occupancy)} color="var(--color-success)" />,
        })}
        {tile(t("reports.kpi.adr"), moneyIn(totals.adr, "MXN"), <FaChartLine size={13} />, "sky")}
        {tile(t("reports.kpi.revpar"), moneyIn(totals.revpar, "MXN"), <FaChartLine size={13} />, "violet")}
        {tile(t("reports.kpi.avgStay"), t("reports.kpi.nights", { value: totals.avgLengthOfStay.toFixed(1) }), <FaCalendarDay size={13} />, "neutral")}
        {tile(t("reports.kpi.roomRevenue"), moneyIn(totals.roomRevenue, "MXN"), <FaCoins size={13} />, "emerald", {
          visual: <Sparkline data={days.map((day) => day.roomRevenue)} color="var(--color-primary)" />,
        })}
        {tile(t("reports.kpi.otherRevenue"), moneyIn(totals.otherRevenue, "MXN"), <FaCoins size={13} />, "amber")}
        {tile(t("reports.kpi.noShows"), String(totals.noShows), <FaUserSlash size={13} />, "rose")}
        {tile(t("reports.kpi.cancellations"), String(totals.cancellations), <FaBan size={13} />, "rose")}
      </ITGrid>

      <PanelCard title={t("reports.daily.title")} description={t("reports.daily.description")}>
        <ITFlex align="end" gap={1} className="h-32">
          {days.map((day) => {
            const percent = Math.max(0, Math.min(100, Math.round(day.occupancy * 100)));
            return (
              <div
                key={day.date}
                className="flex h-full min-w-0 flex-1 items-end rounded-sm bg-slate-100"
                title={`${fmtDay(day.date)} · ${percent}% · ${moneyIn(day.roomRevenue, "MXN")}${day.provisional ? ` · ${t("reports.provisional")}` : ""}`}
              >
                <div
                  className="w-full rounded-sm"
                  style={{
                    height: `${percent}%`,
                    backgroundColor: seriesColor(0),
                    opacity: day.provisional ? 0.4 : 1,
                  }}
                />
              </div>
            );
          })}
        </ITFlex>
        {days.length > 0 && (
          <ITFlex justify="between" className="mt-1">
            <ITText muted className="!text-[10.5px]">{shortDay(days[0].date)}</ITText>
            <ITText muted className="!text-[10.5px]">{shortDay(days[days.length - 1].date)}</ITText>
          </ITFlex>
        )}
      </PanelCard>

      <ITGrid container columns={12} spacing={3}>
        <ITGrid item xs={12} md={6}>
          <PanelCard title={t("reports.byRoomType.title")}>
            {report.byRoomType.length === 0 ? (
              <ITText muted className="!text-[12.5px]">{t("reports.empty")}</ITText>
            ) : (
              <table className="w-full text-left text-[12px]">
                <thead>
                  <tr className="text-slate-500">
                    <th className="py-1 font-semibold">{t("reports.columns.roomType")}</th>
                    <th className="py-1 text-right font-semibold">{t("reports.columns.nights")}</th>
                    <th className="py-1 text-right font-semibold">{t("reports.columns.revenue")}</th>
                    <th className="py-1 text-right font-semibold">{t("reports.kpi.adr")}</th>
                  </tr>
                </thead>
                <tbody>
                  {report.byRoomType.map((row) => (
                    <tr key={row.roomType} className="border-t border-slate-100">
                      <td className="py-1.5">{row.roomType}</td>
                      <td className="py-1.5 text-right tabular-nums">{row.roomsSold}</td>
                      <td className="py-1.5 text-right tabular-nums">{moneyIn(row.roomRevenue, "MXN")}</td>
                      <td className="py-1.5 text-right tabular-nums">{moneyIn(row.adr, "MXN")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </PanelCard>
        </ITGrid>
        <ITGrid item xs={12} md={6}>
          <PanelCard title={t("reports.byChannel.title")}>
            {report.byChannel.length === 0 ? (
              <ITText muted className="!text-[12.5px]">{t("reports.empty")}</ITText>
            ) : (
              <ITFlex direction="column" gap={3}>
                <HBarChart
                  rows={report.byChannel.map((row) => ({ label: tt(`reports.channel.${row.channel}`, { defaultValue: row.channel || "—" }), value: row.roomRevenue }))}
                  color={seriesColor(5)}
                />
                <table className="w-full text-left text-[12px]">
                  <thead>
                    <tr className="text-slate-500">
                      <th className="py-1 font-semibold">{t("reports.columns.channel")}</th>
                      <th className="py-1 text-right font-semibold">{t("reports.columns.reservations")}</th>
                      <th className="py-1 text-right font-semibold">{t("reports.columns.revenue")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.byChannel.map((row) => (
                      <tr key={row.channel} className="border-t border-slate-100">
                        <td className="py-1.5">{tt(`reports.channel.${row.channel}`, { defaultValue: row.channel || "—" })}</td>
                        <td className="py-1.5 text-right tabular-nums">{row.reservations}</td>
                        <td className="py-1.5 text-right tabular-nums">{moneyIn(row.roomRevenue, "MXN")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </ITFlex>
            )}
          </PanelCard>
        </ITGrid>
      </ITGrid>

      <PanelCard title={t("reports.payments.title")} description={t("reports.payments.description")}>
        {report.payments.length === 0 ? (
          <ITText muted className="!text-[12.5px]">{t("reports.empty")}</ITText>
        ) : (
          <ITFlex direction="column" gap={1}>
            {report.payments.map((row) => (
              <ITFlex key={`${row.method}-${row.currency}`} justify="between" gap={3}>
                <ITText className="!text-[12.5px]">{tt(`payment.method.${row.method}`)}</ITText>
                <ITText className="!text-[12.5px] font-bold tabular-nums">{moneyIn(row.amount, row.currency)}</ITText>
              </ITFlex>
            ))}
          </ITFlex>
        )}
      </PanelCard>

      <PanelCard title={t("reports.forecast.title")} description={t("reports.forecast.description")}>
        {report.forecast.length === 0 ? (
          <ITText muted className="!text-[12.5px]">{t("reports.empty")}</ITText>
        ) : (
          <ITFlex align="end" gap={1} className="h-28">
            {report.forecast.map((day) => {
              const percent = Math.max(0, Math.min(100, Math.round(day.percent)));
              return (
                <div
                  key={day.date}
                  className="flex h-full min-w-0 flex-1 items-end rounded-sm bg-slate-100"
                  title={`${fmtDay(day.date)} · ${percent}% · ${t("forecast.tooltip", { sold: day.sold, capacity: day.capacity })}`}
                >
                  <div className="w-full rounded-sm" style={{ height: `${percent}%`, backgroundColor: seriesColor(2) }} />
                </div>
              );
            })}
          </ITFlex>
        )}
      </PanelCard>

      {days.some((day) => day.provisional) && (
        <ITFlex gap={2} align="center">
          <ITChip size="sm" variant="soft" color="warning" label={t("reports.provisional")} />
          <ITText muted className="!text-[11.5px]">{t("reports.provisionalLegend")}</ITText>
        </ITFlex>
      )}
    </ITFlex>
  );
}
