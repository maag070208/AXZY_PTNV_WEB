// API pública del widget "reports". Provee los generadores PDF; los tabs viven
// en @features/report y reciben el download por DI desde la página.
export { default as ReportPDF } from "./ui/ReportPDF";
export { default as DevicePDF } from "./ui/DevicePDF";
export { default as AssignedDevicesPdf } from "./ui/AssignedDevicesPdf";
export { default as MaterialOutputsPdf } from "./ui/MaterialOutputsPdf";
export { default as AccessReportPDF } from "./ui/AccessReportPDF";
export { default as OvertimePDF } from "./ui/OvertimePDF";
export { default as WeeklyAttendancePdf } from "./ui/WeeklyAttendancePdf";
export { default as HrReportPdf } from "./ui/HrReportPdf";
export { default as ReceiptPdf } from "./ui/ReceiptPdf";
export { default as CashClosePdf } from "./ui/CashClosePdf";
export { default as NightAuditPdf } from "./ui/NightAuditPdf";
export { default as ReceptionReportPdf } from "./ui/ReceptionReportPdf";
export {
  downloadReportPDF,
  downloadAssignedDevicesPdf,
  downloadDevicesPDF,
  downloadMaterialOutputsPdf,
  downloadAccessReportPDF,
  downloadTimeClockReportPdf,
  downloadOvertimePDF,
  downloadWeeklyAttendancePdf,
  downloadPrePayrollPdf,
  downloadHrReportPdf,
  downloadReceiptPdf,
  downloadCashClosePdf,
  downloadNightAuditPdf,
  downloadReceptionReportPdf,
} from "./model/pdf";