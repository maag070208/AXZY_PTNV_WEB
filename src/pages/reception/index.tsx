import { useState } from "react";
import { ITButton, ITFlex } from "@axzydev/axzy_ui_system";
import { FaCalendarCheck, FaChartBar, FaMoon, FaCashRegister, FaConciergeBell, FaHourglassHalf, FaLock, FaPlus, FaTags, FaWalking } from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useCan } from "@entities/user";
import { AppPage } from "@shared/ui/app-page";
import { useGoBack } from "@shared/lib/useGoBack";
import { downloadCashClosePdf, downloadNightAuditPdf, downloadReceiptPdf, downloadReceptionReportPdf } from "@widgets/reports";
import {
  CashPanel,
  useCashSession,
  ReceptionDashboard,
  useDayClosed,
  NightAuditPanel,
  ReportsPanel,
  ReservationDetailPanel,
  RatesAdminPanel,
  ReservationsPanel,
  WaitlistPanel,
  type RatesAdminTab,
} from "@features/reception/reservations";

const pageClass = "m-0! p-0! px-8! min-w-full! pb-12!";

/** Tablero de recepción: llegadas, salidas y huéspedes en casa. */
export function ReceptionHomePage() {
  const { t } = useTranslation(["reception", "common"]);
  const navigate = useNavigate();
  const goBack = useGoBack();
  const canManage = useCan("reception.manage");
  const dayClosed = useDayClosed();
  const [walkInSignal, setWalkInSignal] = useState(0);

  return (
    <AppPage
      className={pageClass}
      noPadding
      title={t("home.title")}
      description={t("home.description")}
      icon={<FaConciergeBell size={20} />}
      breadcrumbs={[
        { label: t("common:breadcrumbs.home"), onClick: () => navigate("/") },
        { label: t("title") },
      ]}
      backAction={() => goBack("/")}
      actions={
        canManage ? (
          <ITButton
            variant="filled"
            color="success"
            icon={<FaWalking size={12} />}
            label={t("walkIn.button")}
            disabled={dayClosed}
            title={dayClosed ? t("businessDay.disabledHint") : undefined}
            onClick={() => setWalkInSignal((signal) => signal + 1)}
          />
        ) : undefined
      }
    >
      <ReceptionDashboard walkInSignal={walkInSignal} />
    </AppPage>
  );
}

/** Lista server-side de reservas con su alta en diálogo. */
export function ReceptionReservationsPage() {
  const { t } = useTranslation(["reception", "common"]);
  const navigate = useNavigate();
  const goBack = useGoBack();
  const canManage = useCan("reception.manage");
  const dayClosed = useDayClosed();
  const [newSignal, setNewSignal] = useState(0);
  const [walkInSignal, setWalkInSignal] = useState(0);

  return (
    <AppPage
      className={pageClass}
      noPadding
      title={t("list.title")}
      description={t("list.description")}
      icon={<FaCalendarCheck size={20} />}
      breadcrumbs={[
        { label: t("common:breadcrumbs.home"), onClick: () => navigate("/") },
        { label: t("title"), onClick: () => navigate("/reception") },
        { label: t("list.title") },
      ]}
      backAction={() => goBack("/reception")}
      actions={
        canManage ? (
          <ITFlex gap={2}>
            <ITButton
              variant="outlined"
              color="success"
              icon={<FaWalking size={12} />}
              label={t("walkIn.button")}
            disabled={dayClosed}
            title={dayClosed ? t("businessDay.disabledHint") : undefined}
              onClick={() => setWalkInSignal((signal) => signal + 1)}
            />
            <ITButton
              variant="filled"
              color="primary"
              icon={<FaPlus size={12} />}
              label={t("list.new")}
              onClick={() => setNewSignal((signal) => signal + 1)}
            />
          </ITFlex>
        ) : undefined
      }
    >
      <ReservationsPanel newSignal={newSignal} walkInSignal={walkInSignal} onOpen={(id) => navigate(`/reception/reservations/${id}`)} />
    </AppPage>
  );
}

/** Detalle de una reserva: estado, contacto, estancia y acciones. */
export function ReceptionReservationPage() {
  const { t } = useTranslation(["reception", "common"]);
  const navigate = useNavigate();
  const goBack = useGoBack();

  return (
    <AppPage
      className={pageClass}
      noPadding
      title={t("detail.title")}
      description={t("detail.description")}
      icon={<FaConciergeBell size={20} />}
      breadcrumbs={[
        { label: t("common:breadcrumbs.home"), onClick: () => navigate("/") },
        { label: t("title"), onClick: () => navigate("/reception") },
        { label: t("list.title"), onClick: () => navigate("/reception/reservations") },
        { label: t("detail.title") },
      ]}
      backAction={() => goBack("/reception/reservations")}
    >
      <ReservationDetailPanel onDownloadReceipt={downloadReceiptPdf} />
    </AppPage>
  );
}

/** Caja del usuario: apertura con tipo de cambio, resumen, cierre con diferencia e historial de cortes. */
export function ReceptionCashPage() {
  const { t } = useTranslation(["reception", "common"]);
  const navigate = useNavigate();
  const goBack = useGoBack();
  const { session, loading, error, reload } = useCashSession();
  const [openSignal, setOpenSignal] = useState(0);
  const [closeSignal, setCloseSignal] = useState(0);

  return (
    <AppPage
      className={pageClass}
      noPadding
      title={t("cash.title")}
      description={t("cash.description")}
      icon={<FaCashRegister size={20} />}
      breadcrumbs={[
        { label: t("common:breadcrumbs.home"), onClick: () => navigate("/") },
        { label: t("title"), onClick: () => navigate("/reception") },
        { label: t("cash.title") },
      ]}
      backAction={() => goBack("/reception")}
      actions={
        loading ? undefined : session ? (
          <ITButton
            variant="filled"
            color="primary"
            icon={<FaLock size={12} />}
            label={t("cash.close.button")}
            onClick={() => setCloseSignal((signal) => signal + 1)}
          />
        ) : (
          <ITButton
            variant="filled"
            color="success"
            icon={<FaCashRegister size={12} />}
            label={t("cash.open.button")}
            onClick={() => setOpenSignal((signal) => signal + 1)}
          />
        )
      }
    >
      <CashPanel
        session={session}
        loading={loading}
        error={error}
        openSignal={openSignal}
        closeSignal={closeSignal}
        onChanged={reload}
        onDownloadPdf={downloadCashClosePdf}
      />
    </AppPage>
  );
}

/** Lista de espera por tipo y fechas, con alta y cancelación. */
export function ReceptionWaitlistPage() {
  const { t } = useTranslation(["reception", "common"]);
  const navigate = useNavigate();
  const goBack = useGoBack();
  const canManage = useCan("reception.manage");
  const [newSignal, setNewSignal] = useState(0);

  return (
    <AppPage
      className={pageClass}
      noPadding
      title={t("waitlist.title")}
      description={t("waitlist.description")}
      icon={<FaHourglassHalf size={20} />}
      breadcrumbs={[
        { label: t("common:breadcrumbs.home"), onClick: () => navigate("/") },
        { label: t("title"), onClick: () => navigate("/reception") },
        { label: t("waitlist.title") },
      ]}
      backAction={() => goBack("/reception")}
      actions={
        canManage ? (
          <ITButton
            variant="filled"
            color="primary"
            icon={<FaPlus size={12} />}
            label={t("waitlist.new")}
            onClick={() => setNewSignal((signal) => signal + 1)}
          />
        ) : undefined
      }
    >
      <WaitlistPanel
        newSignal={newSignal}
        canManage={canManage}
        onOpenReservation={(id) => navigate(`/reception/reservations/${id}`)}
      />
    </AppPage>
  );
}

/** Tarifas, paquetes, políticas de cancelación, cupos y ajustes en pestañas. */
export function ReceptionRatesPage() {
  const { t } = useTranslation(["reception", "common"]);
  const navigate = useNavigate();
  const goBack = useGoBack();
  const [tab, setTab] = useState<RatesAdminTab>("rates");
  const [newSignal, setNewSignal] = useState(0);

  const changeTab = (next: RatesAdminTab) => {
    setTab(next);
    setNewSignal(0);
  };

  return (
    <AppPage
      className={pageClass}
      noPadding
      title={t("admin.title")}
      description={t("admin.description")}
      icon={<FaTags size={20} />}
      breadcrumbs={[
        { label: t("common:breadcrumbs.home"), onClick: () => navigate("/") },
        { label: t("title"), onClick: () => navigate("/reception") },
        { label: t("admin.title") },
      ]}
      backAction={() => goBack("/reception")}
      actions={
        tab !== "settings" ? (
          <ITButton
            variant="filled"
            color="primary"
            icon={<FaPlus size={12} />}
            label={t(`admin.new.${tab}`)}
            onClick={() => setNewSignal((signal) => signal + 1)}
          />
        ) : undefined
      }
    >
      <RatesAdminPanel tab={tab} onTabChange={changeTab} newSignal={newSignal} />
    </AppPage>
  );
}

/** Cierre del día (night audit): precheck, cierre con PDF, historial y reapertura. */
export function ReceptionAuditPage() {
  const { t } = useTranslation(["reception", "common"]);
  const navigate = useNavigate();
  const goBack = useGoBack();

  return (
    <AppPage
      className={pageClass}
      noPadding
      title={t("audit.title")}
      description={t("audit.description")}
      icon={<FaMoon size={20} />}
      breadcrumbs={[
        { label: t("common:breadcrumbs.home"), onClick: () => navigate("/") },
        { label: t("title"), onClick: () => navigate("/reception") },
        { label: t("audit.title") },
      ]}
      backAction={() => goBack("/reception")}
    >
      <NightAuditPanel onDownloadPdf={downloadNightAuditPdf} />
    </AppPage>
  );
}

/** Reportes de Recepción (KPIs, PDF/CSV) e historial del huésped. */
export function ReceptionReportsPage() {
  const { t } = useTranslation(["reception", "common"]);
  const navigate = useNavigate();
  const goBack = useGoBack();

  return (
    <AppPage
      className={pageClass}
      noPadding
      title={t("reports.title")}
      description={t("reports.description")}
      icon={<FaChartBar size={20} />}
      breadcrumbs={[
        { label: t("common:breadcrumbs.home"), onClick: () => navigate("/") },
        { label: t("title"), onClick: () => navigate("/reception") },
        { label: t("reports.title") },
      ]}
      backAction={() => goBack("/reception")}
    >
      <ReportsPanel onDownloadPdf={downloadReceptionReportPdf} />
    </AppPage>
  );
}
