import { api } from "@shared/api/client";
import type {
  SupportAction,
  SupportActionInput,
  SupportAreaRow,
  SupportGoal,
  SupportGoalInput,
  SupportRecord,
  SupportSettings,
  SupportSubmitInput,
  SupportTeam,
} from "../model/types-support";

/** Apoyo al personal. La API decide qué ve cada quien: lo suyo, su equipo o todos (RH). */
export const supportApi = {
  mine: () => api.get<SupportRecord>("/muelle/support/me"),
  person: (userId: string) => api.get<SupportRecord>(`/muelle/support/people/${userId}`),
  team: () => api.get<SupportTeam>("/muelle/support/team"),
  report: () => api.get<SupportAreaRow[]>("/muelle/support/report"),
  saveSettings: (input: SupportSettings) => api.put<SupportSettings>("/muelle/support/settings", input),
  goals: () => api.get<SupportGoal[]>("/muelle/support/goals"),
  createGoal: (input: SupportGoalInput) => api.post<SupportGoal>("/muelle/support/goals", input),
  removeGoal: (id: string) => api.delete<void>(`/muelle/support/goals/${id}`),
  createAction: (input: SupportActionInput) => api.post<SupportAction>("/muelle/support/actions", input),
  removeAction: (id: string) => api.delete<void>(`/muelle/support/actions/${id}`),
  submit: (id: string, input: SupportSubmitInput) => api.post<SupportAction>(`/muelle/support/actions/${id}/submit`, input),
  review: (id: string, input: { approve: boolean; comment: string | null }) =>
    api.post<SupportAction>(`/muelle/support/actions/${id}/review`, input),
  evidence: (id: string) => api.get<Blob>(`/muelle/support/actions/${id}/evidence`, { responseType: "blob" }),
  adjust: (userId: string, input: { points: number; reason: string }) =>
    api.post<SupportRecord>(`/muelle/support/people/${userId}/adjustments`, input),
};
