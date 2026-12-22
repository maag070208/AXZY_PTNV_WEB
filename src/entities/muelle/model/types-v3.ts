/** Muelle v3: proveedores, calendario, encuestas, buzón y cumpleaños. Códigos en inglés; textos en i18n. */

export interface MuelleSupplier {
  id: string;
  name: string;
  category: string | null;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  taxId: string | null;
  paymentTerms: string | null;
  notes: string | null;
  active: boolean;
  purchasesCount: number;
  purchasedAmount: number;
  lastPurchaseAt: string | null;
  canEdit: boolean;
}

export type MuelleSupplierInput = Partial<Omit<MuelleSupplier, "id" | "purchasesCount" | "purchasedAmount" | "lastPurchaseAt" | "canEdit">> & { name: string };

export type MuelleEventType = "event" | "group" | "training" | "meeting" | "maintenance" | "other";

export interface MuelleCalendarEvent {
  id: string;
  title: string;
  type: MuelleEventType;
  startsAt: string;
  endsAt: string;
  allDay: boolean;
  location: string | null;
  departmentId: string | null;
  departmentName: string | null;
  description: string | null;
  authorId: string;
  authorName: string;
  canEdit: boolean;
  overlaps: { id: string; title: string; startsAt: string; endsAt: string }[];
}

export interface MuelleCalendarEventInput {
  title: string;
  type: MuelleEventType;
  startsAt: string;
  endsAt: string;
  allDay?: boolean;
  location?: string | null;
  departmentId?: string | null;
  description?: string | null;
}

export interface MuelleSurveyRow {
  id: string;
  title: string;
  description: string | null;
  departmentId: string | null;
  departmentName: string | null;
  anonymous: boolean;
  closesAt: string;
  status: "open" | "closed";
  answered: boolean;
  canAnswer: boolean;
  publicResults: boolean;
  canViewResults: boolean;
  canClose: boolean;
}

export interface MuelleSurveyQuestion {
  id: string;
  position: number;
  text: string;
  type: "scale" | "option" | "text";
  options: string[];
}

export interface MuelleSurveyDetail extends MuelleSurveyRow {
  questions: MuelleSurveyQuestion[];
}

export type MuelleSurveyResults = {
  responses: number;
  questions: (
    | { id: string; text: string; type: "scale"; average: number | null; counts: Record<string, number> }
    | { id: string; text: string; type: "option"; counts: Record<string, number> }
    | { id: string; text: string; type: "text"; comments: string[] }
  )[];
};

export interface MuelleSurveyCreateInput {
  title: string;
  description?: string | null;
  departmentId?: string | null;
  anonymous?: boolean;
  closesAt: string;
  questions: { text: string; type: "scale" | "option" | "text"; options?: string[] }[];
}

export type MuelleFeedbackKind = "complaint" | "suggestion" | "compliment";
export type MuelleFeedbackStatus = "new" | "in_review" | "resolved";

export interface MuelleFeedback {
  id: string;
  folio: string;
  kind: MuelleFeedbackKind;
  departmentId: string | null;
  departmentName: string | null;
  message: string;
  anonymous: boolean;
  senderName: string | null;
  status: MuelleFeedbackStatus;
  /** false = enviado cuando el buzón era privado; solo lo ve quien revisa. */
  isPublic: boolean;
  /** Solo lo lee Recursos Humanos (y quien lo mandó con su nombre). */
  hrOnly: boolean;
  canReply: boolean;
  reply: string | null;
  reviewedByName: string | null;
  createdAt: string;
  supports: number;
  supportedByMe: boolean;
}

export interface MuelleBirthday {
  id: string;
  name: string;
  departmentName: string | null;
  day: number;
}

export interface MuelleDirectoryRow {
  id: string;
  /** De la plantilla activa; `false` = externo o cuenta de sistema. */
  isStaff: boolean;
  name: string;
  jobTitle: string | null;
  departmentId: string | null;
  departmentName: string | null;
  birthMonthDay: string | null;
  phoneExtension: string | null;
  /** Celular del hotel; el personal no llega a la web desde aquí. */
  workPhone: string | null;
  workEmail: string | null;
  contactUpdatedAt: string | null;
  canEdit: boolean;
}

export interface MuelleContactInput {
  birthMonthDay?: string | null;
  phoneExtension: string;
  workPhone: string;
  workEmail: string;
}

export interface MuelleArea {
  id: string;
  name: string;
}

export interface MuelleHomeExtras {
  upcomingEvents: MuelleCalendarEvent[];
  birthdays: MuelleBirthday[];
  surveysPending: MuelleSurveyRow[];
  myBirthday: string | null;
  toReceive: { count: number; items: { id: string; folio: string; supplier: string | null; total: number }[] };
}
