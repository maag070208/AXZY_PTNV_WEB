import { ITFlex, ITText } from "@axzydev/axzy_ui_system";
import { FaChartBar } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { PanelCard } from "@shared/ui/panel-card";
import { parseLocalDay } from "@shared/utils/dates";
import { dateLocale } from "@shared/i18n";
import type { OccupancyForecast } from "../model/types";

interface Props {
  forecast: OccupancyForecast;
}

/** Mini pronóstico de ocupación: una barra por día; en ámbar/rojo los que pasan el umbral. */
export default function OccupancyForecastCard({ forecast }: Props) {
  const { t } = useTranslation("reception");
  return (
    <PanelCard
      title={t("forecast.title")}
      description={t("forecast.description", { threshold: forecast.threshold })}
      icon={<FaChartBar size={14} />}
    >
      <ITFlex align="end" gap={2} className="h-28">
        {forecast.days.map((day) => {
          const date = parseLocalDay(day.date);
          const percent = Math.max(0, Math.min(100, Math.round(day.percent)));
          return (
            <div
              key={day.date}
              className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
              title={t("forecast.tooltip", { sold: day.sold, capacity: day.capacity })}
            >
              <ITText className={`!text-[11px] font-bold tabular-nums ${day.alert ? "text-rose-600" : "text-slate-600"}`}>
                {percent}%
              </ITText>
              <div className="flex w-full flex-1 items-end rounded-md bg-slate-100">
                <div
                  className={`w-full rounded-md ${day.alert ? "bg-rose-400" : "bg-emerald-400"}`}
                  style={{ height: `${percent}%` }}
                />
              </div>
              <ITText muted className="!text-[10.5px]">
                {date ? date.toLocaleDateString(dateLocale(), { weekday: "short", day: "2-digit" }) : day.date}
              </ITText>
            </div>
          );
        })}
      </ITFlex>
    </PanelCard>
  );
}
