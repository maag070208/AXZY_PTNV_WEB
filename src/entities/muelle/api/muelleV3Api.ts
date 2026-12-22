import { api } from "@shared/api/client";
import type {
  MuelleArea,
  MuelleCalendarEvent,
  MuelleCalendarEventInput,
  MuelleContactInput,
  MuelleFeedback,
  MuelleFeedbackKind,
  MuelleDirectoryRow,
  MuelleHomeExtras,
  MuelleSupplier,
  MuelleSupplierInput,
  MuelleSurveyCreateInput,
  MuelleSurveyDetail,
  MuelleSurveyResults,
  MuelleSurveyRow,
} from "../model/types-v3";

export const muelleV3Api = {
  suppliers: (q?: string, all = false) =>
    api.get<MuelleSupplier[]>("/muelle/suppliers", { params: { q, all: all ? "1" : undefined } }),
  createSupplier: (input: MuelleSupplierInput) => api.post<MuelleSupplier>("/muelle/suppliers", input),
  updateSupplier: (id: string, input: Partial<MuelleSupplierInput>) =>
    api.put<MuelleSupplier>(`/muelle/suppliers/${id}`, input),

  events: (from: string, to: string) =>
    api.get<MuelleCalendarEvent[]>("/muelle/calendar-events", { params: { from, to } }),
  createEvent: (input: MuelleCalendarEventInput) => api.post<MuelleCalendarEvent>("/muelle/calendar-events", input),
  updateEvent: (id: string, input: MuelleCalendarEventInput) =>
    api.put<MuelleCalendarEvent>(`/muelle/calendar-events/${id}`, input),
  removeEvent: (id: string) => api.delete<void>(`/muelle/calendar-events/${id}`),

  surveys: () => api.get<MuelleSurveyRow[]>("/muelle/surveys"),
  createSurvey: (input: MuelleSurveyCreateInput) => api.post<MuelleSurveyDetail>("/muelle/surveys", input),
  survey: (id: string) => api.get<MuelleSurveyDetail>(`/muelle/surveys/${id}`),
  answerSurvey: (id: string, answers: Record<string, number | string>) =>
    api.post<{ ok: boolean }>(`/muelle/surveys/${id}/answers`, { answers }),
  surveyResults: (id: string) => api.get<MuelleSurveyResults>(`/muelle/surveys/${id}/results`),
  closeSurvey: (id: string) => api.post<{ ok: boolean }>(`/muelle/surveys/${id}/close`, {}),

  /** `hrOnly` va por su propia ruta: solo lo lee Recursos Humanos. */
  sendFeedback: (input: { kind: MuelleFeedbackKind; message: string; anonymous: boolean }, hrOnly: boolean) =>
    api.post<MuelleFeedback>(hrOnly ? "/muelle/feedback/hr" : "/muelle/feedback", input),
  /** Tablero: los públicos para todo el personal; quien revisa recibe además los privados. */
  feedbackInbox: (status = "all") => api.get<MuelleFeedback[]>("/muelle/feedback", { params: { status } }),
  reviewFeedback: (id: string, input: { status?: string; reply?: string | null }) =>
    api.patch<MuelleFeedback>(`/muelle/feedback/${id}`, input),
  supportFeedback: (id: string, supported: boolean) =>
    api.put<MuelleFeedback>(`/muelle/feedback/${id}/support`, { supported }),

  home: () => api.get<MuelleHomeExtras>("/muelle/home"),
  directory: () => api.get<MuelleDirectoryRow[]>("/muelle/directory"),
  updateContact: (userId: string, input: MuelleContactInput) =>
    api.put<MuelleDirectoryRow>(`/muelle/directory/${userId}/contact`, input),
  areas: () => api.get<MuelleArea[]>("/muelle/areas"),
};
