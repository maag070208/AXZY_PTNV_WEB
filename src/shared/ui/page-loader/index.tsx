import { ITText } from "@axzydev/axzy_ui_system";
import { useTranslation } from "react-i18next";

/** Mientras se descarga la pantalla que se acaba de abrir. */
export function PageLoader() {
  const { t } = useTranslation("common");
  return (
    <div role="status" className="flex min-h-[40vh] items-center justify-center">
      <ITText className="!text-[16px] text-slate-500">{t("actions.loading")}</ITText>
    </div>
  );
}
