import { ITFlex } from "@axzydev/axzy_ui_system";
import { AppPage } from "@shared/ui/app-page";
import { FaMoneyCheckAlt } from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useWeeklyAttendance, WeeklyAttendanceFilters, WeeklyAttendancePanel } from "@features/schedule";
import { downloadPrePayrollPdf, downloadWeeklyAttendancePdf } from "@widgets/reports";
import { useGoBack } from "@shared/lib/useGoBack";

/**
 * Nómina: el reporte semanal de asistencia (entradas, salidas, horas y tiempo
 * extra) por departamento, para el control de RH. La pantalla vive en Recursos
 * Humanos y se protege con `payroll.view`. Los filtros rápidos (semana,
 * departamento y búsqueda) van bajo el encabezado; las cifras y la tabla, después.
 */
export default function PayrollPage() {
  const { t } = useTranslation(["weekly-attendance", "common"]);
  const navigate = useNavigate();
  const goBack = useGoBack();
  const fx = useWeeklyAttendance({ downloadPdf: downloadWeeklyAttendancePdf, downloadPrePayrollPdf });

  return (
    <AppPage className="m-0! p-0! px-8! min-w-full! pb-12!"
      title={t("title")}
      description={t("description")}
      icon={<FaMoneyCheckAlt size={20} />}
      noPadding
      horizontalPadding={"px-0"}
      maxWidth="7xl"
      breadcrumbs={[
        { label: t("common:breadcrumbs.home"), onClick: () => navigate("/") },
        { label: t("common:nav.hr"), onClick: () => navigate("/employees") },
        { label: t("title") },
      ]}
      backAction={() => goBack("/employees")}
    >
      {/* Debajo del encabezado: al lado del título no caben y tapaban la ruta. */}
      <ITFlex direction="column" gap={4}>
        <WeeklyAttendanceFilters fx={fx} />
        <WeeklyAttendancePanel fx={fx} />
      </ITFlex>
    </AppPage>
  );
}
