import { Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useSelector } from "react-redux";
import type { RootState } from "@app/store";
import { lazyPage } from "@shared/lib/lazyPage";
import { PageLoader } from "@shared/ui/page-loader";
import { LangostinAssistant } from "@widgets/assistant";
import PrivateRoutes from "./guards/PrivateRoutes";
import { useReadableSize } from "./guards/useReadableSize";
import RequiresPermission from "./guards/RequirePermission";

// Cada pantalla se descarga al abrirla: quien entra a Muelle no baja RH, Cocina ni Blancos.
const LoginPage = lazyPage(() => import("@pages/auth/LoginPage"));
const AccessPage = lazyPage(() => import("@pages/access/AccessPage"));
const AccessReportPage = lazyPage(() => import("@pages/access/AccessReportPage"));
const TimeClockPage = lazyPage(() => import("@pages/access/TimeClockPage"));
const TimeClockReportPage = lazyPage(() => import("@pages/access/TimeClockReportPage"));
const TimeClockEmployeesPage = lazyPage(() => import("@pages/access/TimeClockEmployeesPage"));
const TimeClockRosterPage = lazyPage(() => import("@pages/access/TimeClockRosterPage"));
const TimeClockInspectPage = lazyPage(() => import("@pages/access/TimeClockInspectPage"));
const TimeClockPeoplePage = lazyPage(() => import("@pages/access/TimeClockPeoplePage"));
const TimeClockDashboardPage = lazyPage(() => import("@pages/access/TimeClockDashboardPage"));
const TimeClockDifferencesPage = lazyPage(() => import("@pages/access/TimeClockDifferencesPage"));
const TimeClocksPage = lazyPage(() => import("@pages/access/TimeClocksPage"));
const SchedulesPage = lazyPage(() => import("@pages/schedules/SchedulesPage"));
const ScheduleFormPage = lazyPage(() => import("@pages/schedules/ScheduleFormPage"));
const AssignSchedulesPage = lazyPage(() => import("@pages/schedules/AssignSchedulesPage"));
const ShiftRosterPage = lazyPage(() => import("@pages/schedules/ShiftRosterPage"));
const OvertimeApprovalPage = lazyPage(() => import("@pages/overtime/OvertimeApprovalPage"));
const PayrollPage = lazyPage(() => import("@pages/schedules/PayrollPage"));
const PayrollHistoryPage = lazyPage(() => import("@pages/schedules/PayrollHistoryPage"));
const HomePage = lazyPage(() => import("@pages/home/HomePage"));
const DashboardPage = lazyPage(() => import("@pages/inventory/DashboardPage"));
const InventoryMismatchesPage = lazyPage(() => import("@pages/inventory/InventoryMismatchesPage"));
const DevicesPage = lazyPage(() => import("@pages/inventory/DevicesPage"));
const DeviceFormPage = lazyPage(() => import("@pages/inventory/DeviceFormPage"));
const EditDevicePage = lazyPage(() => import("@pages/inventory/EditDevicePage"));
const DeviceDetailPage = lazyPage(() => import("@pages/inventory/DeviceDetailPage"));
const DeviceTypesPage = lazyPage(() => import("@pages/inventory/DeviceTypesPage"));
const DeviceImportPage = lazyPage(() => import("@pages/inventory/DeviceImportPage"));
const MovementsPage = lazyPage(() => import("@pages/inventory/MovementsPage"));
const NewMovementPage = lazyPage(() => import("@pages/inventory/NewMovementPage"));
const LoansPage = lazyPage(() => import("@pages/inventory/LoansPage"));
const NewLoanPage = lazyPage(() => import("@pages/inventory/NewLoanPage"));
const EditLoanPage = lazyPage(() => import("@pages/inventory/EditLoanPage"));
const LoanDetailPage = lazyPage(() => import("@pages/inventory/LoanDetailPage"));
const ReturnsPage = lazyPage(() => import("@pages/inventory/ReturnsPage"));
const NewLoanReturnPage = lazyPage(() => import("@pages/inventory/NewLoanReturnPage"));
const DepartmentsPage = lazyPage(() => import("@pages/departments/DepartmentsPage"));
const DepartmentDetailPage = lazyPage(() => import("@pages/departments/DepartmentDetailPage"));
const SubareasPage = lazyPage(() => import("@pages/subareas/SubareasPage"));
const EmployeesListPage = lazyPage(() => import("@pages/employees/EmployeesListPage"));
const EmployeeSyncPage = lazyPage(() => import("@pages/employees/EmployeeSyncPage"));
const EmployeeRecordsPage = lazyPage(() => import("@pages/employees/EmployeeRecordsPage"));
const HrHomePage = lazyPage(() => import("@pages/hr/HrHomePage"));
const HrFormatsPage = lazyPage(() => import("@pages/hr/HrFormatsPage"));
const HrEmploymentLetterPage = lazyPage(() => import("@pages/hr/HrEmploymentLetterPage"));
const HrWarningLetterPage = lazyPage(() => import("@pages/hr/HrWarningLetterPage"));
const HrDaycareLetterPage = lazyPage(() => import("@pages/hr/HrDaycareLetterPage"));
const HrPurchaseRequestPage = lazyPage(() => import("@pages/hr/HrPurchaseRequestPage"));
const EmployeeDetailPage = lazyPage(() => import("@pages/employees/EmployeeDetailPage"));
const EmployeeProfileEditPage = lazyPage(() => import("@pages/employees/EmployeeProfileEditPage"));
const HrReportsPage = lazyPage(() => import("@pages/employees/HrReportsPage"));
const DisciplinaryReportDetailPage = lazyPage(() => import("@pages/employees/DisciplinaryReportDetailPage"));
const DocumentCatalogPage = lazyPage(() => import("@pages/employees/DocumentCatalogPage"));
const ReportsPage = lazyPage(() => import("@pages/reports/ReportsPage"));
const UsersListPage = lazyPage(() => import("@pages/users/UsersListPage"));
const UserFormPage = lazyPage(() => import("@pages/users/UserFormPage"));
const UserHistoryPage = lazyPage(() => import("@pages/users/UserHistoryPage"));
const UserImportPage = lazyPage(() => import("@pages/users/UserImportPage"));
const TicketsListPage = lazyPage(() => import("@pages/tickets/TicketsListPage"));
const NewTicketPage = lazyPage(() => import("@pages/tickets/NewTicketPage"));
const TicketDetailPage = lazyPage(() => import("@pages/tickets/TicketDetailPage"));
const EditTicketPage = lazyPage(() => import("@pages/tickets/EditTicketPage"));
const KanbanPage = lazyPage(() => import("@pages/tickets/KanbanPage"));
const MyTasksPage = lazyPage(() => import("@pages/tickets/MyTasksPage"));
const AdminTasksPage = lazyPage(() => import("@pages/tickets/AdminTasksPage"));
const NotificationsPage = lazyPage(() => import("@pages/notifications/NotificationsPage"));
const CatalogPage = lazyPage(() => import("@pages/catalog/CatalogPage"));
const RolesPage = lazyPage(() => import("@pages/roles/RolesPage"));
const LangostinPage = lazyPage(() => import("@pages/langostin/LangostinPage"));
const MuelleAdminPage = lazyPage(() => import("@pages/muelle/AdminPage"));
const MuelleAnnouncementsPage = lazyPage(() => import("@pages/muelle/AnnouncementsPage"));
const MuelleHomePage = lazyPage(() => import("@pages/muelle/HomePage"));
const MuelleManualsPage = lazyPage(() => import("@pages/muelle/ManualsPage"));
const MuelleNewOrderPage = lazyPage(() => import("@pages/muelle/NewOrderPage"));
const MuelleOrderDetailPage = lazyPage(() => import("@pages/muelle/OrderDetailPage"));
const MuelleOrderPrintPage = lazyPage(() => import("@pages/muelle/OrderPrintPage"));
const MuelleOrdersPage = lazyPage(() => import("@pages/muelle/OrdersPage"));
const MuelleSuppliersPage = lazyPage(() => import("@pages/muelle/SuppliersPage"));
const MuelleCalendarPage = lazyPage(() => import("@pages/muelle/CalendarPage"));
const MuelleSurveysPage = lazyPage(() => import("@pages/muelle/SurveysPage"));
const MuelleSurveyDetailPage = lazyPage(() => import("@pages/muelle/SurveyDetailPage"));
const MuelleFeedbackPage = lazyPage(() => import("@pages/muelle/FeedbackPage"));
const MuelleFeedbackInboxPage = lazyPage(() => import("@pages/muelle/FeedbackInboxPage"));
const MuelleSupportPage = lazyPage(() => import("@pages/muelle/SupportPage"));
const MuelleDirectoryPage = lazyPage(() => import("@pages/muelle/DirectoryPage"));
const KitchenOverviewPage = lazyPage(() => import("@pages/kitchen").then((m) => ({ default: m.KitchenOverviewPage })));
const KitchenItemsPage = lazyPage(() => import("@pages/kitchen").then((m) => ({ default: m.KitchenItemsPage })));
const KitchenItemDetailPage = lazyPage(() => import("@pages/kitchen").then((m) => ({ default: m.KitchenItemDetailPage })));
const KitchenItemImportPage = lazyPage(() => import("@pages/kitchen").then((m) => ({ default: m.KitchenItemImportPage })));
const KitchenLotsPage = lazyPage(() => import("@pages/kitchen").then((m) => ({ default: m.KitchenLotsPage })));
const KitchenStockInPage = lazyPage(() => import("@pages/kitchen").then((m) => ({ default: m.KitchenStockInPage })));
const KitchenStockOutPage = lazyPage(() => import("@pages/kitchen").then((m) => ({ default: m.KitchenStockOutPage })));
const KitchenLedgerPage = lazyPage(() => import("@pages/kitchen").then((m) => ({ default: m.KitchenLedgerPage })));
const KitchenCountPage = lazyPage(() => import("@pages/kitchen").then((m) => ({ default: m.KitchenCountPage })));
const KitchenRestockPage = lazyPage(() => import("@pages/kitchen").then((m) => ({ default: m.KitchenRestockPage })));
const KitchenCatalogPage = lazyPage(() => import("@pages/kitchen").then((m) => ({ default: m.KitchenCatalogPage })));
const KitchenPurchaseOrdersPage = lazyPage(() => import("@pages/kitchen").then((m) => ({ default: m.KitchenPurchaseOrdersPage })));
const KitchenPurchaseOrderFormPage = lazyPage(() => import("@pages/kitchen").then((m) => ({ default: m.KitchenPurchaseOrderFormPage })));
const KitchenPurchaseOrderDetailPage = lazyPage(() => import("@pages/kitchen").then((m) => ({ default: m.KitchenPurchaseOrderDetailPage })));
const KitchenCostCenterSpendingPage = lazyPage(() => import("@pages/kitchen").then((m) => ({ default: m.KitchenCostCenterSpendingPage })));
const KitchenInvoicesPage = lazyPage(() => import("@pages/kitchen").then((m) => ({ default: m.KitchenInvoicesPage })));
const KitchenInvoiceFormPage = lazyPage(() => import("@pages/kitchen").then((m) => ({ default: m.KitchenInvoiceFormPage })));
const KitchenInvoiceDetailPage = lazyPage(() => import("@pages/kitchen").then((m) => ({ default: m.KitchenInvoiceDetailPage })));
const KitchenSupplierDetailPage = lazyPage(() => import("@pages/kitchen").then((m) => ({ default: m.KitchenSupplierDetailPage })));
const KitchenSupplierFormPage = lazyPage(() => import("@pages/kitchen").then((m) => ({ default: m.KitchenSupplierFormPage })));
const KitchenSuppliersPage = lazyPage(() => import("@pages/kitchen").then((m) => ({ default: m.KitchenSuppliersPage })));
const LinenAreasPage = lazyPage(() => import("@pages/hotel-linen").then((m) => ({ default: m.LinenAreasPage })));
const LinenRoomParPage = lazyPage(() => import("@pages/hotel-linen").then((m) => ({ default: m.LinenRoomParPage })));
const LinenRoomReviewsPage = lazyPage(() => import("@pages/hotel-linen").then((m) => ({ default: m.LinenRoomReviewsPage })));
const LinenRoomReviewNewPage = lazyPage(() => import("@pages/hotel-linen").then((m) => ({ default: m.LinenRoomReviewNewPage })));
const LinenRoomReviewDetailPage = lazyPage(() => import("@pages/hotel-linen").then((m) => ({ default: m.LinenRoomReviewDetailPage })));
const LinenSignoffsPage = lazyPage(() => import("@pages/hotel-linen").then((m) => ({ default: m.LinenSignoffsPage })));
const LinenSignoffDetailPage = lazyPage(() => import("@pages/hotel-linen").then((m) => ({ default: m.LinenSignoffDetailPage })));
const LinenAmenityDeliveriesPage = lazyPage(() => import("@pages/hotel-linen").then((m) => ({ default: m.LinenAmenityDeliveriesPage })));
const LinenAmenityDeliveryNewPage = lazyPage(() => import("@pages/hotel-linen").then((m) => ({ default: m.LinenAmenityDeliveryNewPage })));
const LinenAmenityDeliveryDetailPage = lazyPage(() => import("@pages/hotel-linen").then((m) => ({ default: m.LinenAmenityDeliveryDetailPage })));
const LinenRoomsPage = lazyPage(() => import("@pages/hotel-linen").then((m) => ({ default: m.LinenRoomsPage })));
const LinenDirtyDetailPage = lazyPage(() => import("@pages/hotel-linen").then((m) => ({ default: m.LinenDirtyDetailPage })));
const LinenDirtyNewPage = lazyPage(() => import("@pages/hotel-linen").then((m) => ({ default: m.LinenDirtyNewPage })));
const LinenDirtyPage = lazyPage(() => import("@pages/hotel-linen").then((m) => ({ default: m.LinenDirtyPage })));
const LinenLaundryPage = lazyPage(() => import("@pages/hotel-linen").then((m) => ({ default: m.LinenLaundryPage })));
const LinenReconciliationPage = lazyPage(() => import("@pages/hotel-linen").then((m) => ({ default: m.LinenReconciliationPage })));
const LinenRequestDetailPage = lazyPage(() => import("@pages/hotel-linen").then((m) => ({ default: m.LinenRequestDetailPage })));
const LinenRequestNewPage = lazyPage(() => import("@pages/hotel-linen").then((m) => ({ default: m.LinenRequestNewPage })));
const LinenRequestsPage = lazyPage(() => import("@pages/hotel-linen").then((m) => ({ default: m.LinenRequestsPage })));
const LinenCatalogPage = lazyPage(() => import("@pages/hotel-linen").then((m) => ({ default: m.LinenCatalogPage })));
const LinenStockPage = lazyPage(() => import("@pages/hotel-linen").then((m) => ({ default: m.LinenStockPage })));
const LinenTransferDetailPage = lazyPage(() => import("@pages/hotel-linen").then((m) => ({ default: m.LinenTransferDetailPage })));
const LinenTransferNewPage = lazyPage(() => import("@pages/hotel-linen").then((m) => ({ default: m.LinenTransferNewPage })));
const LinenTransfersPage = lazyPage(() => import("@pages/hotel-linen").then((m) => ({ default: m.LinenTransfersPage })));
const LinenCountDetailPage = lazyPage(() => import("@pages/hotel-linen").then((m) => ({ default: m.LinenCountDetailPage })));
const LinenCountsPage = lazyPage(() => import("@pages/hotel-linen").then((m) => ({ default: m.LinenCountsPage })));
const LinenGuestLossNewPage = lazyPage(() => import("@pages/hotel-linen").then((m) => ({ default: m.LinenGuestLossNewPage })));
const LinenWriteoffDetailPage = lazyPage(() => import("@pages/hotel-linen").then((m) => ({ default: m.LinenWriteoffDetailPage })));
const LinenWriteoffNewPage = lazyPage(() => import("@pages/hotel-linen").then((m) => ({ default: m.LinenWriteoffNewPage })));
const LinenWriteoffsPage = lazyPage(() => import("@pages/hotel-linen").then((m) => ({ default: m.LinenWriteoffsPage })));
const LinenAmenitiesPage = lazyPage(() => import("@pages/hotel-linen/AmenityPages").then((m) => ({ default: m.LinenAmenitiesPage })));
const LinenAmenityControlPage = lazyPage(() => import("@pages/hotel-linen/AmenityPages").then((m) => ({ default: m.LinenAmenityControlPage })));
const LinenEquipmentPage = lazyPage(() => import("@pages/hotel-linen/ReceptionPages").then((m) => ({ default: m.LinenEquipmentPage })));
const LinenExtrasPage = lazyPage(() => import("@pages/hotel-linen/ReceptionPages").then((m) => ({ default: m.LinenExtrasPage })));
const LinenLoansPage = lazyPage(() => import("@pages/hotel-linen/ReceptionPages").then((m) => ({ default: m.LinenLoansPage })));
const LinenAdjustmentsReportPage = lazyPage(() => import("@pages/hotel-linen/ReportPages").then((m) => ({ default: m.LinenAdjustmentsReportPage })));
const LinenGuestLossesReportPage = lazyPage(() => import("@pages/hotel-linen/ReportPages").then((m) => ({ default: m.LinenGuestLossesReportPage })));
const LinenHomePage = lazyPage(() => import("@pages/hotel-linen/ReportPages").then((m) => ({ default: m.LinenHomePage })));
const LinenReportsPage = lazyPage(() => import("@pages/hotel-linen/ReportPages").then((m) => ({ default: m.LinenReportsPage })));
const LinenFlowPage = lazyPage(() => import("@pages/hotel-linen/RestockPages").then((m) => ({ default: m.LinenFlowPage })));
const LinenRestockPage = lazyPage(() => import("@pages/hotel-linen/RestockPages").then((m) => ({ default: m.LinenRestockPage })));
const LinenPurchasesPage = lazyPage(() => import("@pages/hotel-linen/PurchasePages").then((m) => ({ default: m.LinenPurchasesPage })));
const LinenTabletPage = lazyPage(() => import("@pages/hotel-linen/TabletPages").then((m) => ({ default: m.LinenTabletPage })));

/**
 * Portada pública con Langostín (modo DJ). Sin sesión el asistente va en modo
 * invitado: solo ayuda informativa y música, sin formularios ni rutas privadas.
 */
function HomeWithAssistant() {
  useReadableSize(true);
  const hasSession = useSelector((s: RootState) => Boolean(s.auth.token && s.auth.user));
  return (
    <>
      <MuelleHomePage />
      <LangostinAssistant guest={!hasSession} />
    </>
  );
}

export default function App() {
  return (
    <Suspense fallback={<PageLoader />}>
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      {/* La intranet es la página principal: abierta sin sesión (avisos y
          manuales) y con más información al iniciar sesión. */}
      <Route path="/" element={<HomeWithAssistant />} />
      <Route path="/muelle" element={<Navigate to="/" replace />} />

      <Route element={<PrivateRoutes />}>
        <Route path="/muelle/announcements" element={<MuelleAnnouncementsPage />} />
        <Route path="/muelle/purchase-orders" element={<MuelleOrdersPage />} />
        <Route path="/muelle/purchase-orders/new" element={<MuelleNewOrderPage />} />
        <Route path="/muelle/purchase-orders/:id" element={<MuelleOrderDetailPage />} />
        <Route path="/muelle/purchase-orders/:id/print" element={<MuelleOrderPrintPage />} />
        {/* Cotizaciones se retiró: los enlaces viejos llevan a Requisiciones. */}
        <Route path="/muelle/quotations/*" element={<Navigate to="/muelle/purchase-orders" replace />} />
        <Route path="/muelle/manuals" element={<MuelleManualsPage />} />
        <Route path="/muelle/admin" element={<MuelleAdminPage />} />
        <Route path="/muelle/suppliers" element={<MuelleSuppliersPage />} />
        <Route path="/muelle/directory" element={<MuelleDirectoryPage />} />
        <Route path="/muelle/calendar" element={<MuelleCalendarPage />} />
        <Route path="/muelle/surveys" element={<MuelleSurveysPage />} />
        <Route path="/muelle/surveys/:id" element={<MuelleSurveyDetailPage />} />
        <Route path="/muelle/support" element={<MuelleSupportPage />} />
        <Route path="/muelle/feedback" element={<MuelleFeedbackPage />} />
        <Route path="/muelle/feedback/inbox" element={<MuelleFeedbackInboxPage />} />
        <Route path="/dashboard" element={<HomePage />} />

        <Route
          path="/inventory"
          element={
            <RequiresPermission permission="devices.view">
              <DashboardPage />
            </RequiresPermission>
          }
        />
        <Route path="/inventory/audit/mismatches" element={<RequiresPermission permission="inventory.audit"><InventoryMismatchesPage /></RequiresPermission>} />
        <Route
          path="/inventory/devices"
          element={
            <RequiresPermission permission="devices.view">
              <DevicesPage />
            </RequiresPermission>
          }
        />
        {/* Carga masiva: el alta exige `devices.create` (la API lo revalida). */}
        <Route
          path="/inventory/devices/import"
          element={
            <RequiresPermission permission="devices.create">
              <DeviceImportPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/inventory/devices/new"
          element={
            <RequiresPermission permission="devices.view">
              <DeviceFormPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/inventory/devices/:id"
          element={
            <RequiresPermission permission="devices.view">
              <DeviceDetailPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/inventory/devices/:id/edit"
          element={
            <RequiresPermission permission="devices.view">
              <EditDevicePage />
            </RequiresPermission>
          }
        />
        <Route
          path="/inventory/device-types"
          element={
            <RequiresPermission permission="devices.view">
              <DeviceTypesPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/inventory/movements"
          element={
            <RequiresPermission permission="devices.view">
              <MovementsPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/inventory/movements/new"
          element={
            <RequiresPermission permission="devices.view">
              <NewMovementPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/inventory/loans"
          element={
            <RequiresPermission permission="loans.view">
              <LoansPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/inventory/loans/new"
          element={
            <RequiresPermission permission="loans.view">
              <NewLoanPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/inventory/loans/:id"
          element={
            <RequiresPermission permission="loans.view">
              <LoanDetailPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/inventory/loans/:id/edit"
          element={
            <RequiresPermission permission="loans.view">
              <EditLoanPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/inventory/returns"
          element={
            <RequiresPermission permission="loans.view">
              <ReturnsPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/inventory/returns/new"
          element={
            <RequiresPermission permission="loans.view">
              <NewLoanReturnPage />
            </RequiresPermission>
          }
        />

        <Route path="/tickets" element={<TicketsListPage />} />
        <Route path="/tickets/kanban" element={<KanbanPage />} />
        <Route path="/tickets/my-tasks" element={<MyTasksPage />} />
        <Route
          path="/tickets/tasks"
          element={
            <RequiresPermission permission="tasks.complete">
              <AdminTasksPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/tickets/new"
          element={
            <RequiresPermission permission="tickets.create">
              <NewTicketPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/tickets/:id/edit"
          element={
            <RequiresPermission permission="tickets.edit">
              <EditTicketPage />
            </RequiresPermission>
          }
        />
        <Route path="/tickets/:id" element={<TicketDetailPage />} />

        <Route path="/departments" element={<DepartmentsPage />} />
        <Route path="/departments/:id" element={<DepartmentDetailPage />} />
        <Route path="/subareas" element={<SubareasPage />} />
        <Route
          path="/employees"
          element={
            <RequiresPermission permission="hr.records">
              <EmployeesListPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/employees/sync"
          element={
            <RequiresPermission permission="users.create">
              <EmployeeSyncPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/employees/records"
          element={
            <RequiresPermission permission="hr.records">
              <EmployeeRecordsPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/employees/catalogs/documents"
          element={
            <RequiresPermission permission="hr.records">
              <DocumentCatalogPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/employees/:id/edit"
          element={
            <RequiresPermission permission="hr.records">
              <EmployeeProfileEditPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/employees/disciplinary-reports"
          element={
            <RequiresPermission permission="hr.records">
              <HrReportsPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/employees/disciplinary-reports/:id"
          element={
            <RequiresPermission permission="hr.records">
              <DisciplinaryReportDetailPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/employees/:id"
          element={
            <RequiresPermission permission="hr.records">
              <EmployeeDetailPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/reports"
          element={
            <RequiresPermission permission="reports.view">
              <ReportsPage />
            </RequiresPermission>
          }
        />
        <Route path="/users" element={<UsersListPage />} />
        <Route path="/users/new" element={<UserFormPage />} />
        {/* La edición es un diálogo sobre la lista; la ruta se conserva para que
            los enlaces directos (y el atajo del expediente) sigan abriéndolo. */}
        <Route path="/users/:id/edit" element={<UsersListPage />} />
        <Route path="/users/:id/history" element={<UserHistoryPage />} />
        <Route path="/users/import" element={<UserImportPage />} />
        <Route
          path="/catalogs"
          element={
            <RequiresPermission permission="catalogs.manage">
              <CatalogPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/roles"
          element={
            <RequiresPermission permission="roles.manage">
              <RolesPage />
            </RequiresPermission>
          }
        />
        <Route path="/notifications" element={<NotificationsPage />} />
        {/* Galería de la mascota (animaciones y escenarios): solo ADMIN. */}
        <Route
          path="/langostin"
          element={
            <RequiresPermission permission="system.configure">
              <LangostinPage />
            </RequiresPermission>
          }
        />

        <Route
          path="/access"
          element={
            <RequiresPermission permission="access.log">
              <AccessPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/access/report"
          element={
            <RequiresPermission permission="access.log">
              <AccessReportPage />
            </RequiresPermission>
          }
        />
        {/* Inicio de RH: pendiente del día, cierre de la semana y reportes. */}
        <Route
          path="/hr"
          element={
            <RequiresPermission permission="hr.records">
              <HrHomePage />
            </RequiresPermission>
          }
        />
        {/* Reloj checador Hikvision (solo lectura; ver TIME_CLOCK.md). */}
        <Route
          path="/hr/formats"
          element={
            <RequiresPermission permission="hr.records">
              <HrFormatsPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/hr/formats/employment-letter"
          element={
            <RequiresPermission permission="hr.records">
              <HrEmploymentLetterPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/hr/formats/warning-letter"
          element={
            <RequiresPermission permission="hr.records">
              <HrWarningLetterPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/hr/formats/daycare-letter"
          element={
            <RequiresPermission permission="hr.records">
              <HrDaycareLetterPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/hr/formats/purchase-request"
          element={
            <RequiresPermission permission="hr.records">
              <HrPurchaseRequestPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/hr/formats/quotation-request"
          element={<Navigate to="/hr/formats" replace />}
        />
        <Route
          path="/hr/time-clock"
          element={
            <RequiresPermission permission="time_clock.view">
              <TimeClockPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/hr/time-clock/entries-exits"
          element={
            <RequiresPermission permission="time_clock.view">
              <TimeClockReportPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/hr/time-clock/roster"
          element={
            <RequiresPermission permission="time_clock.view">
              <TimeClockRosterPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/hr/time-clock/employees"
          element={
            <RequiresPermission permission="time_clock.view">
              <TimeClockEmployeesPage />
            </RequiresPermission>
          }
        />
        {/* Conciliación en dos columnas: números del reloj contra personas del sistema. */}
        <Route
          path="/hr/time-clock/employees/differences"
          element={
            <RequiresPermission permission="time_clock.view">
              <TimeClockDifferencesPage />
            </RequiresPermission>
          }
        />
        {/* Dashboard del reloj (Configuración): estado, alertas y checadas de hoy. */}
        <Route
          path="/time-clocks/dashboard"
          element={
            <RequiresPermission permission="time_clocks.manage">
              <TimeClockDashboardPage />
            </RequiresPermission>
          }
        />
        {/* Personas y tarjetas del reloj (Configuración): CRUD; escribe en el reloj. */}
        <Route
          path="/time-clocks/people"
          element={
            <RequiresPermission permission="time_clocks.manage">
              <TimeClockPeoplePage />
            </RequiresPermission>
          }
        />
        {/* Lo que tiene el reloj (Configuración): personas, tarjetas y eventos del equipo, solo lectura. */}
        <Route
          path="/time-clocks/inspect"
          element={
            <RequiresPermission permission="time_clocks.manage">
              <TimeClockInspectPage />
            </RequiresPermission>
          }
        />
        {/* Relojes checadores (Configuración): alta, baja y configuración en vivo. */}
        <Route
          path="/time-clocks"
          element={
            <RequiresPermission permission="time_clocks.manage">
              <TimeClocksPage />
            </RequiresPermission>
          }
        />

        <Route
          path="/schedules"
          element={
            <RequiresPermission permission="schedules.view">
              <SchedulesPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/schedules/new"
          element={
            <RequiresPermission permission="schedules.view">
              <ScheduleFormPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/schedules/:id/edit"
          element={
            <RequiresPermission permission="schedules.view">
              <ScheduleFormPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/schedules/assign"
          element={
            <RequiresPermission permission="schedules.view">
              <AssignSchedulesPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/schedules/roster"
          element={
            <RequiresPermission permission="schedules.view">
              <ShiftRosterPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/schedules/overtime/approval"
          element={
            <RequiresPermission permission="overtime.view">
              <OvertimeApprovalPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/schedules/payroll"
          element={
            <RequiresPermission permission="payroll.view">
              <PayrollPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/schedules/payroll/history"
          element={
            <RequiresPermission permission="payroll.view">
              <PayrollHistoryPage />
            </RequiresPermission>
          }
        />

        <Route
          path="/linen"
          element={
            <RequiresPermission permission="hotel_linen.view">
              <LinenHomePage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/reports"
          element={
            <RequiresPermission permission="hotel_linen.reports">
              <LinenReportsPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/reports/guest-losses"
          element={
            <RequiresPermission permission="hotel_linen.reports">
              <LinenGuestLossesReportPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/reports/adjustments"
          element={
            <RequiresPermission permission="hotel_linen.reports">
              <LinenAdjustmentsReportPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/catalog"
          element={
            <RequiresPermission permission="hotel_linen.view">
              <LinenCatalogPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/areas"
          element={
            <RequiresPermission permission="hotel_linen.view">
              <LinenAreasPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/tablet"
          element={
            <RequiresPermission permission="hotel_linen.view">
              <LinenTabletPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/restock"
          element={
            <RequiresPermission permission="hotel_linen.request">
              <LinenRestockPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/flow"
          element={
            <RequiresPermission permission="hotel_linen.view">
              <LinenFlowPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/room-reviews"
          element={
            <RequiresPermission permission="hotel_linen.room_review">
              <LinenRoomReviewsPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/room-reviews/new"
          element={
            <RequiresPermission permission="hotel_linen.room_review">
              <LinenRoomReviewNewPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/room-reviews/:id"
          element={
            <RequiresPermission permission="hotel_linen.room_review">
              <LinenRoomReviewDetailPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/signoffs"
          element={
            <RequiresPermission permission="hotel_linen.transfer_signoff">
              <LinenSignoffsPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/signoffs/:id"
          element={
            <RequiresPermission permission="hotel_linen.transfer_signoff">
              <LinenSignoffDetailPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/amenity-deliveries"
          element={
            <RequiresPermission permission="hotel_linen.amenity_delivery">
              <LinenAmenityDeliveriesPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/amenity-deliveries/new"
          element={
            <RequiresPermission permission="hotel_linen.amenity_delivery">
              <LinenAmenityDeliveryNewPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/amenity-deliveries/:id"
          element={
            <RequiresPermission permission="hotel_linen.amenity_delivery">
              <LinenAmenityDeliveryDetailPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/room-par"
          element={
            <RequiresPermission permission="hotel_linen.view">
              <LinenRoomParPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/rooms"
          element={
            <RequiresPermission permission="hotel_rooms.view">
              <LinenRoomsPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/stock"
          element={
            <RequiresPermission permission="hotel_linen.view">
              <LinenStockPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/transfers"
          element={
            <RequiresPermission permission="hotel_linen.view">
              <LinenTransfersPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/transfers/new"
          element={
            <RequiresPermission permission="hotel_linen.transfer_send">
              <LinenTransferNewPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/amenities"
          element={
            <RequiresPermission permission="hotel_linen.view">
              <LinenAmenitiesPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/amenities/new"
          element={
            <RequiresPermission permission="hotel_linen.amenities_control">
              <LinenAmenityControlPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/amenities/:id"
          element={
            <RequiresPermission permission="hotel_linen.view">
              <LinenAmenityControlPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/transfers/:id"
          element={
            <RequiresPermission permission="hotel_linen.view">
              <LinenTransferDetailPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/purchases"
          element={
            <RequiresPermission permission="hotel_purchase.view">
              <LinenPurchasesPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/requests"
          element={
            <RequiresPermission permission="hotel_linen.view">
              <LinenRequestsPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/requests/new"
          element={
            <RequiresPermission permission="hotel_linen.request">
              <LinenRequestNewPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/requests/:id"
          element={
            <RequiresPermission permission="hotel_linen.view">
              <LinenRequestDetailPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/dirty"
          element={
            <RequiresPermission permission="hotel_linen.view">
              <LinenDirtyPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/dirty/new"
          element={
            <RequiresPermission permission="hotel_linen.dirty_receive">
              <LinenDirtyNewPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/dirty/:id"
          element={
            <RequiresPermission permission="hotel_linen.view">
              <LinenDirtyDetailPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/laundry"
          element={
            <RequiresPermission permission="hotel_linen.view">
              <LinenLaundryPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/reconciliation"
          element={
            <RequiresPermission permission="hotel_linen.view">
              <LinenReconciliationPage />
            </RequiresPermission>
          }
        />

        <Route
          path="/linen/writeoffs"
          element={
            <RequiresPermission permission="hotel_linen.view">
              <LinenWriteoffsPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/writeoffs/new"
          element={
            <RequiresPermission permission="hotel_linen.writeoff_request">
              <LinenWriteoffNewPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/writeoffs/guest-loss/new"
          element={
            <RequiresPermission permission="hotel_linen.writeoff_request">
              <LinenGuestLossNewPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/writeoffs/:id"
          element={
            <RequiresPermission permission="hotel_linen.view">
              <LinenWriteoffDetailPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/counts"
          element={
            <RequiresPermission permission="hotel_linen.count">
              <LinenCountsPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/counts/:id"
          element={
            <RequiresPermission permission="hotel_linen.count">
              <LinenCountDetailPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/loans"
          element={
            <RequiresPermission permission="hotel_linen.view">
              <LinenLoansPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/extras"
          element={
            <RequiresPermission permission="hotel_linen.view">
              <LinenExtrasPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/linen/equipment"
          element={
            <RequiresPermission permission="hotel_linen.view">
              <LinenEquipmentPage />
            </RequiresPermission>
          }
        />

        <Route
          path="/kitchen"
          element={
            <RequiresPermission permission="kitchen.view">
              <KitchenOverviewPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/kitchen/items"
          element={
            <RequiresPermission permission="kitchen.view">
              <KitchenItemsPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/kitchen/items/import"
          element={
            <RequiresPermission permission="kitchen.manage">
              <KitchenItemImportPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/kitchen/items/:id"
          element={
            <RequiresPermission permission="kitchen.view">
              <KitchenItemDetailPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/kitchen/lots"
          element={
            <RequiresPermission permission="kitchen.view">
              <KitchenLotsPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/kitchen/stock-in"
          element={
            <RequiresPermission permission="kitchen.stock_in">
              <KitchenStockInPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/kitchen/stock-out"
          element={
            <RequiresPermission permission="kitchen.stock_out">
              <KitchenStockOutPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/kitchen/movements"
          element={
            <RequiresPermission permission="kitchen.view">
              <KitchenLedgerPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/kitchen/count"
          element={
            <RequiresPermission permission="kitchen.adjust">
              <KitchenCountPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/kitchen/restock"
          element={
            <RequiresPermission permission="kitchen.view">
              <KitchenRestockPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/kitchen/catalog"
          element={
            <RequiresPermission permission="kitchen.manage">
              <KitchenCatalogPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/kitchen/purchase-orders"
          element={
            <RequiresPermission permission="purchase_orders.view">
              <KitchenPurchaseOrdersPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/kitchen/purchase-orders/new"
          element={
            <RequiresPermission permission="purchase_orders.create">
              <KitchenPurchaseOrderFormPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/kitchen/purchase-orders/:id/edit"
          element={
            <RequiresPermission permission="purchase_orders.create">
              <KitchenPurchaseOrderFormPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/kitchen/purchase-orders/:id"
          element={
            <RequiresPermission permission="purchase_orders.view">
              <KitchenPurchaseOrderDetailPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/kitchen/cost-centers"
          element={
            <RequiresPermission permission="purchase_orders.view">
              <KitchenCostCenterSpendingPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/kitchen/suppliers"
          element={
            <RequiresPermission permission="kitchen.view">
              <KitchenSuppliersPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/kitchen/suppliers/new"
          element={
            <RequiresPermission permission="kitchen.manage">
              <KitchenSupplierFormPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/kitchen/suppliers/:id/edit"
          element={
            <RequiresPermission permission="kitchen.manage">
              <KitchenSupplierFormPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/kitchen/suppliers/:id"
          element={
            <RequiresPermission permission="kitchen.view">
              <KitchenSupplierDetailPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/kitchen/invoices"
          element={
            <RequiresPermission permission="invoices.view">
              <KitchenInvoicesPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/kitchen/invoices/new"
          element={
            <RequiresPermission permission="invoices.register">
              <KitchenInvoiceFormPage />
            </RequiresPermission>
          }
        />
        <Route
          path="/kitchen/invoices/:id"
          element={
            <RequiresPermission permission="invoices.view">
              <KitchenInvoiceDetailPage />
            </RequiresPermission>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  );
}
