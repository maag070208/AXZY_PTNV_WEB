import { ITAlert } from "@axzydev/axzy_ui_system";
import { useTranslation } from "react-i18next";
import { useBusinessDay } from "../model/useBusinessDay";
import { fmtDay } from "../lib";

/** Aviso fijo cuando el día de negocio está cerrado: las escrituras quedan deshabilitadas. */
export default function BusinessDayBanner() {
  const { t } = useTranslation("reception");
  const day = useBusinessDay();
  if (!day?.closed) return null;
  return <ITAlert variant="warning">{t("businessDay.banner", { date: fmtDay(day.date) })}</ITAlert>;
}
