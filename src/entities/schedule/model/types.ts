export interface ScheduleDay {
  weekday: number; // 1..7 (1=Lunes)
  startTime: string | null;
  endTime: string | null;
  splitStartTime: string | null;
  splitEndTime: string | null;
  restDay: boolean;
}

export interface Schedule {
  id: string;
  name: string;
  active: boolean;
  entryToleranceMin: number;
  exitToleranceMin: number;
  mealBreakMin: number;
  minOvertimeMin: number;
  crossesMidnight: boolean;
  days: ScheduleDay[];
  assigned?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ScheduleDayInput {
  weekday: number;
  startTime?: string | null;
  endTime?: string | null;
  splitStartTime?: string | null;
  splitEndTime?: string | null;
  restDay?: boolean;
}

export interface ScheduleInput {
  name: string;
  entryToleranceMin?: number;
  exitToleranceMin?: number;
  mealBreakMin?: number;
  minOvertimeMin?: number;
  crossesMidnight?: boolean;
  days: ScheduleDayInput[];
}

export interface AssignmentRow {
  id: string;
  userId: string;
  employeeName: string;
  employeeNumber: string | null;
  departmentId: string | null;
  departmentName: string | null;
  scheduleId: string;
  scheduleName: string;
  from: string;
}

/** Persona con asignación vigente de un horario. */
export interface AssignedPerson {
  userId: string;
  employeeName: string;
  employeeNumber: string | null;
}

/** Persona de la plantilla activa con su horario vigente hoy (`null` = sin horario). */
export interface CurrentScheduleRow {
  userId: string;
  name: string;
  employeeNumber: string | null;
  jobTitle: string | null;
  departmentId: string | null;
  departmentName: string | null;
  scheduleId: string | null;
  scheduleName: string | null;
}

export interface OvertimeRow {
  userId: string;
  employeeName: string;
  employeeNumber: string | null;
  departmentId: string | null;
  departmentName: string | null;
  active: boolean;
  scheduleName: string | null;
  scheduledMin: number;
  workedMin: number;
  extraMin: number;
  missingMin: number;
  daysWithExtra: number;
  withoutSchedule: boolean;
  /** Minutos aprobados (lo contabilizado). */
  approvedMin: number;
  /** Minutos calculados aún sin decisión. */
  pendingMin: number;
  /** Minutos rechazados. */
  rejectedMin: number;
  approvedDays: number;
  pendingDays: number;
  rejectedDays: number;
}

export interface OvertimeSummary {
  peopleTotal: number;
  peopleWithExtra: number;
  totalExtraMinutes: number;
  totalWorkedMinutes: number;
  totalScheduledMinutes: number;
  /** Minutos aprobados (lo contabilizado). */
  totalApprovedMinutes: number;
  /** Minutos calculados aún sin decisión. */
  totalPendingMinutes: number;
  /** Minutos rechazados. */
  totalRejectedMinutes: number;
  range: { start: string; end: string; timezone: string; period: string };
}

export interface OvertimeResponse {
  data: OvertimeRow[];
  total: number;
  summary: OvertimeSummary;
}

/** Metadatos de la exportación a PDF (periodo de referencia, fecha y zona horaria). */
export interface OvertimePdfMeta {
  period: "DAY" | "WEEK" | "FORTNIGHT" | "MONTH";
  date: string;
  timezone: string;
}

// ── Reporte semanal de asistencia (RH) ─────────────────────────────────────

/** Estado del día (mismo contrato que `POST /schedules/weekly-attendance`). */
export type WeeklyAttendanceDayStatus =
  | "WORKED"
  | "OVERTIME"
  | "ABSENCE"
  | "INCOMPLETE"
  | "REST"
  | "REST_WORKED"
  | "VACATION"
  | "PERMISSION_PAID"
  | "PERMISSION_UNPAID"
  | "SICK"
  | "NO_INFO"
  | "FUTURE";

/** Decisión sobre el tiempo extra del día; PENDING = aún no aprobado. */
export type WeeklyAttendanceApproval = "APPROVED" | "REJECTED" | "PENDING";

export interface WeeklyAttendanceDay {
  date: string;
  status: WeeklyAttendanceDayStatus;
  entryAt: string | null;
  exitAt: string | null;
  sessions: Array<{ entryAt: string | null; exitAt: string | null; workedMinutes: number; incident: string | null }>;
  workedMin: number;
  scheduledMin: number;
  extraMin: number;
  missingMin: number;
  lateMin: number;
  shift: string | null;
  scheduledStartAt: string | null;
  approval: WeeklyAttendanceApproval | null;
  approvedExtraMin: number;
}

export interface WeeklyAttendanceTotals {
  workedMin: number;
  scheduledMin: number;
  extraMin: number;
  approvedExtraMin: number;
  pendingExtraMin: number;
  rejectedExtraMin: number;
  missingMin: number;
  absences: number;
  incompleteDays: number;
  vacationDays: number;
  permissionPaidDays: number;
  permissionUnpaidDays: number;
  sickDays: number;
  workedDays: number;
}

export interface WeeklyAttendanceRow {
  userId: string;
  employeeNumber: string | null;
  clockNumbers: string[];
  name: string;
  jobTitle: string | null;
  departmentId: string | null;
  departmentName: string | null;
  subareaId: string | null;
  subareaName: string | null;
  payrollType: "SALARIES" | "WAGE_LIST" | "EXTERNAL";
  active: boolean;
  linked: boolean;
  scheduleName: string | null;
  withoutSchedule: boolean;
  days: WeeklyAttendanceDay[];
  totals: WeeklyAttendanceTotals;
}

export interface WeeklyAttendanceReport {
  range: { start: string; end: string; timezone: string; days: string[] };
  rows: WeeklyAttendanceRow[];
  summary: WeeklyAttendanceTotals & { people: number; unlinked: number; withoutSchedule: number };
}

/** Una fila de la vista Detallada: una persona en un día concreto. */
export interface WeeklyAttendanceDetailRow {
  userId: string;
  /** Número(s) de reloj, o el número de empleado, o "—". */
  clock: string;
  name: string;
  departmentName: string | null;
  day: WeeklyAttendanceDay;
}

/** Vista de la tabla: resumen semanal por persona o detalle por día. */
export type WeeklyAttendanceMode = "SUMMARY" | "DETAIL";

/**
 * Carga del PDF de Nómina: el documento replica la tabla tal como se ve. En
 * RESUMIDA `rows` son `WeeklyAttendanceRow[]`; en DETALLADA, ya filtradas y
 * ordenadas, `WeeklyAttendanceDetailRow[]`.
 */
export interface WeeklyAttendancePdfPayload {
  report: WeeklyAttendanceReport;
  mode: WeeklyAttendanceMode;
  rows: WeeklyAttendanceRow[] | WeeklyAttendanceDetailRow[];
  meta: { departmentName: string | null };
}

export interface WeeklyAttendanceQuery {
  /** Cualquier día de la semana (`YYYY-MM-DD`). */
  date: string;
  departmentId?: string;
  q?: string;
}

// ── Pre-nómina: revisión por departamento y cierre de la semana ─────────────

/** Revisión vigente de un departamento (`departmentId` null = sin departamento). */
export interface PayrollReviewEntry {
  departmentId: string | null;
  /** Nombre del departamento revisado (null = grupo sin departamento). */
  departmentName: string | null;
  /** true = marcada con «Marcar todo como revisado»; false = una por una. */
  bulk: boolean;
  reviewedAt: string;
  reviewedBy: { id: string; name: string } | null;
}

/** Estado de la semana: el cierre (si existe) y las revisiones por departamento. */
export interface PayrollReviewState {
  weekStart: string;
  closed: boolean;
  closure: {
    closedAt: string;
    closedBy: { id: string; name: string } | null;
    reopenedAt: string | null;
    reopenedBy: { id: string; name: string } | null;
    snapshot: unknown;
  } | null;
  reviews: PayrollReviewEntry[];
}

/** Una revisión dentro de la fotografía del cierre (inmutable). */
export type PayrollClosureReview = PayrollReviewEntry;

/** Renglón del historial de cierres: quién/cuándo/dónde revisó y cerró. */
export interface PayrollClosureRow {
  weekStart: string;
  closed: boolean;
  closedAt: string;
  closedBy: { id: string; name: string } | null;
  reopenedAt: string | null;
  reopenedBy: { id: string; name: string } | null;
  snapshot: unknown;
  /** Revisiones vigentes de esa semana, con su sello. */
  reviews: PayrollClosureReview[];
}

// ── Rol semanal (turno por fecha que anula el horario base) ───────────────

export type RosterCellSource = "ROSTER" | "BASE" | "NONE";

/** Estado del día en el rol semanal (`ScheduleRosterEntry.dayType`). */
export type RosterDayType = "SHIFT" | "REST" | "VACATION" | "PERMISSION_PAID" | "PERMISSION_UNPAID" | "SICK" | "ABSENT";
/** Estados que no son turno (los que se pintan como estado). */
export type RosterStateType = Exclude<RosterDayType, "SHIFT">;
export const ROSTER_STATE_TYPES: RosterStateType[] = ["REST", "VACATION", "PERMISSION_PAID", "PERMISSION_UNPAID", "SICK", "ABSENT"];

export interface RosterCell {
  date: string; // YYYY-MM-DD
  source: RosterCellSource;
  scheduleId: string | null;
  scheduleName: string | null;
  restDay: boolean;
  /** `null` = sin entrada de rol (manda el horario base). */
  dayType: RosterDayType | "UNAVAILABLE" | null;
  note: string | null;
  startTime: string | null;
  endTime: string | null;
}

export interface RosterPerson {
  userId: string;
  employeeNumber: string | null;
  name: string;
  departmentId: string | null;
  departmentName: string | null;
  baseScheduleName: string | null;
  /** INCIDENCIAS de la semana. */
  weekNote: string | null;
  /** Dentro del alcance de `schedules.manage` de quien consulta (si no, solo lectura). */
  editable: boolean;
  cells: RosterCell[];
}

export interface RosterWeek {
  days: string[];
  closed: boolean;
  people: RosterPerson[];
}

export interface RosterQuery {
  weekDate: string;
  departmentId?: string;
}

/** Exactamente uno de scheduleId / restDay:true / dayType (estado) / clear:true por entrada. */
export interface RosterEntry {
  userId: string;
  date: string;
  scheduleId?: string | null;
  restDay?: boolean;
  dayType?: RosterStateType;
  note?: string | null;
  clear?: boolean;
}

/** Estado de una celda en la previsualización de la carga (antes / después). */
export interface RosterImportCellState {
  dayType: RosterDayType;
  scheduleName: string | null;
}

export type RosterImportCellErrorCode =
  | "SCHEDULE_NOT_FOUND"
  | "SCHEDULE_AMBIGUOUS"
  | "SCHEDULE_INACTIVE"
  | "ONE_SHIFT_PER_CELL";

export type RosterImportRowErrorCode =
  | "EMPLOYEE_NUMBER_MISSING"
  | "EMPLOYEE_NOT_FOUND"
  | "OUT_OF_SCOPE"
  | "DUPLICATE_EMPLOYEE";

export interface RosterImportCell {
  date: string;
  raw: string;
  action: "KEEP" | "SET" | "ERROR";
  before: RosterImportCellState | null;
  after: RosterImportCellState | null;
  unchanged: boolean;
  error: { code: RosterImportCellErrorCode; candidates?: string[] } | null;
  /** Aviso que no bloquea: «PERMISO» se tomó como con goce. */
  warning: "PERMISSION_ASSUMED_PAID" | null;
}

export interface RosterImportRow {
  row: number;
  employeeNumber: string;
  name: string;
  area: string;
  departmentName: string | null;
  rowError: { code: RosterImportRowErrorCode } | null;
  cells: RosterImportCell[];
  weekNote: string | null;
  valid: boolean;
}

export interface RosterImportPreview {
  rows: RosterImportRow[];
  summary: {
    rows: number;
    validRows: number;
    errorRows: number;
    outOfScopeRows: number;
    changedCells: number;
    unchangedCells: number;
    errorCells: number;
    warningCells: number;
  };
  week: { start: string; days: string[]; closed: boolean };
}

export interface RosterImportResult {
  week: string;
  rowsApplied: number;
  rowsSkipped: number;
  /** Cada fila no guardada con su día y motivo. */
  skipped: {
    row: number;
    employeeNumber: string;
    name: string;
    problems: { date: string | null; raw: string; code: RosterImportRowErrorCode | RosterImportCellErrorCode; candidates?: string[] }[];
  }[];
  cellsWritten: number;
  weekNotes: number;
}

/** Pre-nómina semanal en forma neutra (`POST /schedules/weekly-attendance/pre-payroll`). */
export interface PrePayroll {
  period: number;
  rangeLabel: string;
  range: { from: string; to: string };
  days: { date: string; weekday: number; dayOfMonth: number }[];
  groups: PrePayrollGroup[];
  totals: { salaries: number; wageList: number; total: number };
  /** Conteo de celdas por clave (X, D, F, DT...). */
  counts: Record<string, number>;
}

export interface PrePayrollGroup {
  department: string;
  subarea: string | null;
  rows: PrePayrollRow[];
}

export interface PrePayrollRow {
  index: number;
  employeeNumber: string | null;
  name: string;
  /** Una clave por día; `null` = sin dato. */
  codes: (string | null)[];
  worked: number;
}
