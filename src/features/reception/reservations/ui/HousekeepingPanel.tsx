import { ITChip, ITDivider, ITFlex, ITStack, ITText } from "@axzydev/axzy_ui_system";
import { FaBroom } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { dyn } from "@shared/i18n/dyn";
import { PanelCard } from "@shared/ui/panel-card";
import type { DashboardHousekeepingTask } from "../model/types";

/** Tareas de limpieza de hoy que aún no terminan. */
export default function HousekeepingPanel({ tasks }: { tasks: DashboardHousekeepingTask[] }) {
  const { t } = useTranslation("reception");
  const tt = dyn(t);
  return (
    <PanelCard title={t("housekeeping.title")} description={t("housekeeping.description")} icon={<FaBroom size={14} />}>
      {tasks.length === 0 ? (
        <ITText muted className="!text-[12.5px]">
          {t("housekeeping.empty")}
        </ITText>
      ) : (
        <ITStack spacing={0} divider={<ITDivider />}>
          {tasks.map((task) => (
            <ITFlex key={task.id} align="center" justify="between" gap={3} wrap="wrap" className="py-2.5">
              <ITStack spacing={0.5} className="min-w-0">
                <ITText className="!text-[13px] font-semibold text-slate-800">
                  {t("home.room", { number: task.roomNumber })}
                </ITText>
                <ITText muted className="truncate !text-[11.5px]">
                  {[tt(`housekeeping.type.${task.cleaningType}`), task.assignedTo?.name ?? t("housekeeping.unassigned")].join(
                    " · "
                  )}
                </ITText>
              </ITStack>
              <ITChip size="sm" variant="soft" color="warning" label={tt(`housekeeping.status.${task.status}`)} />
            </ITFlex>
          ))}
        </ITStack>
      )}
    </PanelCard>
  );
}
