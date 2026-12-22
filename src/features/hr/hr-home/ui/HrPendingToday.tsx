import { ITButton, ITFlex, ITText } from "@axzydev/axzy_ui_system";
import { LuArrowRight, LuCalendarX2, LuClockAlert, LuFileWarning, LuTimer } from "react-icons/lu";
import { useTranslation } from "react-i18next";
import { hoursDecimal } from "@entities/schedule";
import { KpiTile } from "@shared/ui/kpi-tile";
import type { AttendanceTodayWidget, HrRecordsWidget, OvertimeWeekWidget } from "@entities/dashboard";

interface Props {
  /** `undefined` = cargando; `null` = no se pudo leer. */
  attendance: AttendanceTodayWidget | null | undefined;
  overtime: OvertimeWeekWidget | null | undefined;
  records: HrRecordsWidget | null | undefined;
  onAttendance: () => void;
  onOvertime: () => void;
  onRecords: () => void;
}

/** Enlace tenue al pie de un indicador. */
function KpiLink({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <ITButton variant="text" color="gray" size="sm" onClick={onClick}>
      <ITFlex align="center" gap={1}>
        <ITText as="span" className="!text-[13px] font-semibold">
          {label}
        </ITText>
        <LuArrowRight size={12} />
      </ITFlex>
    </ITButton>
  );
}

/** De qué se compone la cifra y el enlace a la pantalla donde se atiende. */
function KpiFooter({ detail, label, onClick }: { detail: string | null; label: string; onClick: () => void }) {
  return (
    <>
      {detail && <ITText className="mb-1 block !text-[13px] text-slate-600">{detail}</ITText>}
      <KpiLink label={label} onClick={onClick} />
    </>
  );
}

/**
 * «Pendiente hoy» del inicio de RH: faltas, retardos, tiempo extra por aprobar
 * y expedientes incompletos. Cada indicador abre la pantalla donde se atiende.
 */
export default function HrPendingToday({ attendance, overtime, records, onAttendance, onOvertime, onRecords }: Props) {
  const { t } = useTranslation("hr-home");
  const absences = attendance?.counts.NOT_ARRIVED;
  const lates = attendance?.counts.LATE;
  const pendingDays = overtime?.pendingDays;
  const incomplete = records ? records.summary.employees - records.summary.complete : undefined;

  return (
    <section aria-label={t("pending.title")}>
      <ITText className="mb-2 block font-semibold !text-slate-700 !text-[13px]">{t("pending.title")}</ITText>
      <div className="grid grid-cols-1 gap-3 sm:!grid-cols-2 xl:!grid-cols-4">
        <KpiTile
          label={t("pending.absences")}
          value={absences ?? "—"}
          loading={attendance === undefined}
          tone={(absences ?? 0) > 0 ? "rose" : "neutral"}
          icon={<LuCalendarX2 size={14} />}
          footer={<KpiLink label={t("pending.absencesAction")} onClick={onAttendance} />}
        />
        <KpiTile
          label={t("pending.lates")}
          value={lates ?? "—"}
          loading={attendance === undefined}
          tone={(lates ?? 0) > 0 ? "amber" : "neutral"}
          icon={<LuClockAlert size={14} />}
          footer={<KpiLink label={t("pending.latesAction")} onClick={onAttendance} />}
        />
        <KpiTile
          label={t("pending.overtime")}
          value={pendingDays ?? "—"}
          loading={overtime === undefined}
          tone={pendingDays ? "amber" : "neutral"}
          icon={<LuTimer size={14} />}
          footer={
            <KpiFooter
              detail={
                overtime
                  ? `${t("pending.overtimePeople", { count: overtime.pendingPeople })} · ${hoursDecimal(overtime.pendingExtraMin)} h`
                  : null
              }
              label={t("pending.overtimeAction")}
              onClick={onOvertime}
            />
          }
        />
        <KpiTile
          label={t("pending.records")}
          value={incomplete ?? "—"}
          loading={records === undefined}
          tone={(incomplete ?? 0) > 0 ? "orange" : "neutral"}
          icon={<LuFileWarning size={14} />}
          footer={
            <KpiFooter
              detail={
                records
                  ? t("pending.recordsDetail", { required: records.summary.missingRequired, other: records.summary.missingOther })
                  : null
              }
              label={t("pending.recordsAction")}
              onClick={onRecords}
            />
          }
        />
      </div>
    </section>
  );
}
