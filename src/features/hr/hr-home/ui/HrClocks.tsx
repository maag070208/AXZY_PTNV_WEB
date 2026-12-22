import { ITBadget, ITButton, ITFlex, ITText } from "@axzydev/axzy_ui_system";
import { useTranslation } from "react-i18next";
import { CLOCK_STATUS_COLOR, clockStatus, type TimeClockDevice } from "@entities/time-clock";
import { formatAgo } from "@shared/i18n/format";
import { PanelCard } from "@shared/ui/panel-card";

interface Props {
  /** `undefined` = cargando; `null` = no se pudo leer. */
  clocks: TimeClockDevice[] | null | undefined;
  onOpen: () => void;
}

/** «Relojes checadores» del inicio de RH: el mismo estado que Checadas y la hora de la última copia. */
export default function HrClocks({ clocks, onOpen }: Props) {
  const { t } = useTranslation(["hr-home", "time-clock", "common"]);
  return (
    <PanelCard
      title={t("clocks.title")}
      actions={
        <ITButton variant="text" color="gray" size="sm" onClick={onOpen}>
          {t("clocks.open")}
        </ITButton>
      }
    >
      {clocks === undefined && <ITText className="!text-[14px] text-slate-500">{t("common:actions.loading")}</ITText>}
      {clocks === null && <ITText className="!text-[14px] text-slate-500">{t("clocks.error")}</ITText>}
      {clocks?.length === 0 && <ITText className="!text-[14px] text-slate-500">{t("clocks.empty")}</ITText>}
      {clocks?.map((clock) => {
        const status = clockStatus(clock);
        const ago = formatAgo("time-clock:status", clock.syncedAt);
        return (
          <ITFlex
            key={clock.clockSerial}
            align="center"
            justify="between"
            gap={3}
            className="min-h-[52px] border-b border-slate-100 py-2 last:border-b-0"
          >
            <ITFlex direction="column" className="min-w-0">
              <ITText className="block !text-[14px] font-semibold text-slate-800">{clock.name}</ITText>
              <ITText className="block !text-[13px] text-slate-500">
                {ago ? t("clocks.lastCopy", { ago }) : t("clocks.neverCopied")}
              </ITText>
            </ITFlex>
            <ITBadget color={CLOCK_STATUS_COLOR[status]} size="sm">
              {t(`time-clock:status.states.${status}`)}
            </ITBadget>
          </ITFlex>
        );
      })}
    </PanelCard>
  );
}
