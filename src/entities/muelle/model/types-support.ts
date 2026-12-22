import type { MuelleFilePayload } from "./types";

/** Apoyo al personal: objetivos, acciones de mejora y puntos. */
export type SupportStatus = "pending" | "in_review" | "approved" | "returned";

export interface SupportSettings {
  /** `null` = RH todavía no define la meta. */
  quarterGoal: number | null;
  rewards: string | null;
}

export interface SupportPerson {
  id: string;
  name: string;
  jobTitle: string | null;
  departmentId: string | null;
  departmentName: string | null;
}

/** Días en `AAAA-MM-DD`. */
export interface SupportGoal {
  id: string;
  title: string;
  startsOn: string;
  endsOn: string;
  userId: string | null;
  targetName: string;
  approved: number;
  total: number;
}

export interface SupportAction {
  id: string;
  userId: string;
  userName: string;
  departmentName: string | null;
  goalId: string | null;
  goalTitle: string | null;
  description: string;
  points: number;
  dueOn: string | null;
  status: SupportStatus;
  evidenceNote: string | null;
  evidenceName: string | null;
  submittedAt: string | null;
  reviewComment: string | null;
  reviewedByName: string | null;
  reviewedAt: string | null;
  canSubmit: boolean;
  canReview: boolean;
  canDelete: boolean;
}

export interface SupportPoint {
  id: string;
  points: number;
  reason: string;
  isAdjustment: boolean;
  approvedByName: string;
  createdAt: string;
}

export interface SupportRecord {
  person: SupportPerson;
  settings: SupportSettings;
  quarterPoints: number;
  totalPoints: number;
  goals: SupportGoal[];
  actions: SupportAction[];
  points: SupportPoint[];
  canAdjust: boolean;
}

export interface SupportTeamRow extends SupportPerson {
  quarterPoints: number;
  totalPoints: number;
  pending: number;
  inReview: number;
  approved: number;
}

export interface SupportTeam {
  review: SupportAction[];
  people: SupportTeamRow[];
}

export interface SupportAreaRow {
  departmentName: string | null;
  people: number;
  assigned: number;
  approved: number;
  inReview: number;
  returned: number;
  pending: number;
  overdue: number;
  quarterPoints: number;
  totalPoints: number;
}

export interface SupportGoalInput {
  title: string;
  startsOn: string;
  endsOn: string;
  userId: string | null;
  departmentId: string | null;
}

export interface SupportActionInput {
  userId: string;
  goalId: string | null;
  description: string;
  points: number;
  dueOn: string | null;
}

export interface SupportSubmitInput {
  note: string | null;
  file: MuelleFilePayload | null;
}
