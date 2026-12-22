import { api } from "@shared/api/client";
import { tableQuery, tableRequest, type ITDataTableFetchParamsPost } from "@shared/api/table";
import type {
  AssignmentRow,
  AssignedPerson,
  CurrentScheduleRow,
  OvertimeResponse,
  PayrollClosureRow,
  PayrollReviewState,
  RosterEntry,
  RosterImportPreview,
  RosterImportResult,
  RosterQuery,
  RosterWeek,
  Schedule,
  ScheduleInput,
  PrePayroll,
  WeeklyAttendanceQuery,
  WeeklyAttendanceReport,
} from "../model/types";

export const scheduleApi = {
  list: (includeInactive?: boolean) =>
    api.get<Schedule[]>(`/schedules${includeInactive ? "?includeInactive=true" : ""}`),
  create: (input: ScheduleInput) => api.post<Schedule>(`/schedules`, input),
  update: (id: string, input: Partial<ScheduleInput> & { active?: boolean }) =>
    api.patch<Schedule>(`/schedules/${id}`, input),
  remove: (id: string) =>
    api.delete<{ soft: boolean; data: Schedule }>(`/schedules/${id}`),

  /** Asignación masiva: un horario → N personas desde una fecha. */
  assign: (data: { scheduleId: string; userIds: string[]; from: string }) =>
    api.post<{ assigned: number; schedule: string; from: string }>(
      `/schedules/assignments`,
      data
    ),

  assignmentsTable: (params: ITDataTableFetchParamsPost) =>
    tableRequest<AssignmentRow>(`/schedules/assignments/query`, params),

  /** Personas con asignación vigente de un horario. */
  scheduleAssignees: (id: string) =>
    api.get<AssignedPerson[]>(`/schedules/${id}/assignees`),

  /** Toda la plantilla activa con el horario que tiene hoy. */
  currentAssignments: () => api.get<CurrentScheduleRow[]>(`/schedules/assignments/current`),

  /** Quita (cierra la vigencia) la asignación de varias personas. */
  removeAssignments: (data: { scheduleId: string; userIds: string[] }) =>
    api.post<{ removed: number }>(`/schedules/assignments/remove`, data),

  // ── Rol semanal: turno por fecha que anula el horario base ───────────────

  rosterQuery: (query: RosterQuery) => api.post<RosterWeek>(`/schedules/roster/query`, query),
  rosterSave: (entries: RosterEntry[]) =>
    api.put<{ saved: number; cleared: number }>(`/schedules/roster`, { entries }),
  /** Plantilla Excel del rol (personas del alcance, 7 días de la semana, INCIDENCIAS). */
  rosterTemplate: (weekDate: string, departmentId?: string) =>
    api.get<Blob>(
      `/schedules/roster/template?weekDate=${weekDate}${departmentId ? `&departmentId=${departmentId}` : ""}`,
      { responseType: "blob" }
    ),
  /** Carga del rol, paso 1: qué haría el archivo (no escribe nada). */
  rosterImportPreview: (file: File, weekDate: string) => {
    const form = new FormData();
    form.append("file", file);
    form.append("weekDate", weekDate);
    return api.post<RosterImportPreview>(`/schedules/roster/import/preview`, form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
  /** Paso 2: la carga real (vuelve a resolver el archivo en el servidor). */
  rosterImport: (file: File, weekDate: string) => {
    const form = new FormData();
    form.append("file", file);
    form.append("weekDate", weekDate);
    return api.post<RosterImportResult>(`/schedules/roster/import`, form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
  /** INCIDENCIAS por persona y semana (texto vacío la borra). */
  rosterSaveWeekNotes: (weekNotes: { userId: string; weekDate: string; text: string }[]) =>
    api.put<{ saved: number; cleared: number }>(`/schedules/roster`, { entries: [], weekNotes }),
  rosterCopyWeek: (data: { fromWeekDate: string; toWeekDate: string; userIds?: string[] }) =>
    api.post<{ copied: number }>(`/schedules/roster/copy-week`, data),

  /** Reporte semanal de asistencia de un departamento (RH). */
  weeklyAttendance: (query: WeeklyAttendanceQuery, signal?: AbortSignal) =>
    api.post<WeeklyAttendanceReport>(`/schedules/weekly-attendance`, query, { signal }),

  /** Excel de la pre-nómina (formato RH → México), lo genera la API. */
  weeklyAttendanceExcel: (query: WeeklyAttendanceQuery) =>
    api.post<Blob>(`/schedules/weekly-attendance/excel`, query, { responseType: "blob", timeout: 60_000 }),

  /** Pre-nómina en JSON (mismas reglas que el Excel) para el PDF. */
  weeklyAttendancePrePayroll: (query: WeeklyAttendanceQuery) =>
    api.post<PrePayroll>(`/schedules/weekly-attendance/pre-payroll`, query, { timeout: 60_000 }),

  /** Universo completo sin paginar, SOLO aprobado (para CSV/KPIs/PDF). */
  overtimeExport: (params: ITDataTableFetchParamsPost) =>
    tableQuery<OvertimeResponse>(`/schedules/overtime/export`, params),

  // ── Pre-nómina: revisión por departamento y cierre de la semana ──────────

  /** Estado de la semana: cierre (si existe) y revisiones por departamento. */
  payrollReviewState: (weekStart: string) =>
    api.get<PayrollReviewState>(`/schedules/payroll/review-state?weekStart=${weekStart}`),

  /** Marca o desmarca un departamento (revisión individual). */
  payrollSetReview: (data: { weekStart: string; departmentId: string | null; reviewed: boolean }) =>
    api.put<PayrollReviewState>(`/schedules/payroll/reviews`, data),

  /** «Marcar todo como revisado»: crea las revisiones que falten. */
  payrollReviewAll: (data: { weekStart: string; departmentIds: (string | null)[] }) =>
    api.post<PayrollReviewState>(`/schedules/payroll/reviews/mark-all`, data),

  /** Cierra la semana (exige todos los departamentos revisados). */
  payrollClose: (data: { weekStart: string; departmentIds: (string | null)[]; snapshot?: Record<string, unknown> }) =>
    api.post<PayrollReviewState>(`/schedules/payroll/close`, data),

  /** Reabre una semana cerrada. */
  payrollReopen: (weekStart: string) =>
    api.post<PayrollReviewState>(`/schedules/payroll/reopen`, { weekStart }),

  /** Historial de cierres: quién/cuándo/dónde revisó y quién cerró (más reciente primero). */
  payrollClosures: () => api.get<PayrollClosureRow[]>(`/schedules/payroll/closures`),
};
