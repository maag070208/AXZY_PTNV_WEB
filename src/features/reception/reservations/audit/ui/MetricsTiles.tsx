import type { ReactElement } from "react";
import { ITGrid } from "@axzydev/axzy_ui_system";
import { FaBed, FaChartLine, FaCoins, FaDoorClosed, FaDoorOpen, FaUserSlash, FaBan, FaWalking } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { KpiTile } from "@shared/ui/kpi-tile";
import { moneyIn, pct, type DailyMetrics } from "../../shared";

/** Indicadores del día (vista previa del cierre y detalle de un cierre). */
export default function MetricsTiles({ metrics }: { metrics: DailyMetrics }) {
  const { t } = useTranslation("reception");
  const item = (key: string, label: string, value: string, icon: ReactElement, tone: "emerald" | "sky" | "amber" | "violet" | "rose" | "neutral", hint?: string) => (
    <ITGrid item xs={6} md={3} key={key}>
      <KpiTile size="sm" label={label} value={value} icon={icon} tone={tone} hint={hint} />
    </ITGrid>
  );
  return (
    <ITGrid container columns={12} spacing={2}>
      {item("occ", t("audit.metrics.occupancy"), pct(metrics.occupancy), <FaBed size={11} />, "emerald", `${metrics.roomsSold}/${metrics.roomsAvailable}`)}
      {item("adr", t("audit.metrics.adr"), moneyIn(metrics.adr, "MXN"), <FaChartLine size={11} />, "sky")}
      {item("revpar", t("audit.metrics.revpar"), moneyIn(metrics.revpar, "MXN"), <FaChartLine size={11} />, "violet")}
      {item("room", t("audit.metrics.roomRevenue"), moneyIn(metrics.roomRevenue, "MXN"), <FaCoins size={11} />, "emerald")}
      {item("other", t("audit.metrics.otherRevenue"), moneyIn(metrics.otherRevenue, "MXN"), <FaCoins size={11} />, "amber")}
      {item("arr", t("audit.metrics.arrivals"), String(metrics.arrivals), <FaDoorOpen size={11} />, "neutral")}
      {item("dep", t("audit.metrics.departures"), String(metrics.departures), <FaDoorClosed size={11} />, "neutral")}
      {item("walk", t("audit.metrics.walkIns"), String(metrics.walkIns), <FaWalking size={11} />, "neutral")}
      {item("ns", t("audit.metrics.noShows"), String(metrics.noShows), <FaUserSlash size={11} />, "rose")}
      {item("can", t("audit.metrics.cancellations"), String(metrics.cancellations), <FaBan size={11} />, "rose")}
    </ITGrid>
  );
}
