/** Códigos que ya usa la API (los textos visibles se traducen en la web). */
export type MuelleKind = "Manual" | "Procedimiento" | "Política" | "Guía" | "Formato";
export type MuellePriority = "Baja" | "Media" | "Alta" | "Urgente";
export type MuelleExpenseType = "Operativo" | "Capex" | "Mantenimiento";
export type MuelleStatus =
  | "pending_head"
  | "pending_purchasing"
  | "pending_direction"
  | "authorized"
  | "fulfilled"
  | "received"
  | "rejected"
  | "cancelled";

export interface MuellePermissions {
  canRequest: boolean;
  canCreateOrder: boolean;
  canPublishArea: boolean;
  canPublishAll: boolean;
  canSignHead: boolean;
  canSignPurchasing: boolean;
  canManage: boolean;
}

export interface MuellePerson {
  id: string;
  username: string;
  name: string;
  departmentId: string | null;
  departmentName: string | null;
}

export interface MuelleMe {
  person: MuellePerson & { costCenter: string | null };
  roles: {
    isHead: boolean;
    isManager: boolean;
    isPurchasing: boolean;
    isDirection: boolean;
    isAdmin: boolean;
    isFeedbackReviewer: boolean;
    /** Recursos Humanos: responde el buzón y edita contactos del directorio. */
    isHr: boolean;
  };
  permissions: MuellePermissions;
}

/** Nombres de quienes firmarían una requisición nueva del área de la persona. */
export interface MuelleOrderRoute {
  head: string[];
  purchasing: string[];
}

export interface MuelleAdminPerson extends MuellePerson {
  active: boolean;
  isHead: boolean;
  isManager: boolean;
  isPurchasing: boolean;
  isDirection: boolean;
  isAdmin: boolean;
  isFeedbackReviewer: boolean;
  /** ADMIN del sistema: siempre es admin de Muelle (no se puede quitar aquí). */
  isSystemAdmin: boolean;
}

export interface MuelleAnnouncement {
  id: string;
  title: string;
  body: string;
  pinned: boolean;
  departmentId: string | null;
  departmentName: string | null;
  authorId: string;
  authorName: string;
  createdAt: string;
  updatedAt: string;
  /** Imagen única del aviso. `url` puede ser absoluta (bucket) o una ruta del API (portal). */
  image: MuelleAnnouncementImage | null;
  canEdit: boolean;
  canDelete: boolean;
}

export interface MuelleAnnouncementImage {
  url: string;
  name: string;
  width: number | null;
  height: number | null;
}

/** Imagen a enviar: base64 sin prefijo `data:`. */
export interface MuelleAnnouncementImageInput {
  base64: string;
  name: string;
  mime: string;
  width?: number | null;
  height?: number | null;
}

export type MuelleAnnouncementScope = "all" | "pinned" | "hotel" | "mine";

export interface MuelleAnnouncementPage {
  items: MuelleAnnouncement[];
  total: number;
  page: number;
  pageSize: number;
  counts: Record<MuelleAnnouncementScope, number>;
  areas: { departmentId: string; name: string; count: number }[];
}

export type MuelleTopic =
  | "internet"
  | "computers"
  | "printers"
  | "systems"
  | "locks"
  | "devices"
  | "hr"
  | "operations"
  | "other";

export interface MuelleManual {
  id: string;
  title: string;
  description: string | null;
  kind: MuelleKind;
  topic: MuelleTopic;
  isPublic: boolean;
  departmentId: string | null;
  departmentName: string | null;
  fileName: string;
  mimeType: string | null;
  sizeBytes: number;
  authorId: string;
  authorName: string;
  createdAt: string;
  updatedAt: string;
  canDelete: boolean;
}

export interface MuelleOrderItem {
  id: string;
  product: string;
  sku: string | null;
  quantity: number;
  unit: string;
  unitPrice: number | null;
  amount: number | null;
}

export interface MuelleSignature {
  id: string;
  step: string;
  action: string;
  personId: string;
  personName: string;
  comment: string | null;
  createdAt: string;
}

export interface MuelleAttachment {
  id: string;
  fileName: string;
  mimeType: string | null;
  sizeBytes: number;
  createdAt: string;
}

export type MuellePendingStep = "head" | "purchasing" | "order" | "receipt";

export interface MuelleOrderRow {
  id: string;
  folio: string;
  requesterId: string;
  requesterName: string;
  departmentId: string;
  departmentName: string;
  priority: MuellePriority;
  expenseType: string;
  requiredDate: string | null;
  supplier: string | null;
  ticketRef: string | null;
  total: number;
  status: MuelleStatus;
  firstProduct: string;
  itemsCount: number;
  createdAt: string;
  /** Seguimiento: paso que falta, a quién le toca y desde cuándo. */
  pendingStep: MuellePendingStep | null;
  pendingWith: string[];
  stepSince: string;
}

export interface MuelleOrderDetail extends MuelleOrderRow {
  justification: string;
  urgencyReason: string | null;
  costCenter: string | null;
  items: MuelleOrderItem[];
  signatures: MuelleSignature[];
  attachments: MuelleAttachment[];
  canSign: boolean;
  canFulfill: boolean;
  canCancel: boolean;
  myStep: string | null;
  /** v3: Nº de OC que captura Compras al comprar. */
  purchaseOrderNumber: string | null;
  receivedAt: string | null;
  canConfirmReceipt: boolean;
  canRequestProgress: boolean;
}

export interface MuelleCatalogItem {
  id: string;
  product: string;
  sku: string | null;
  unit: string;
  supplier: string | null;
  unitPrice: number | null;
}

export interface MuelleDepartment {
  id: string;
  name: string;
  active: boolean;
  costCenter: string | null;
}

/** Portal sin sesión: avisos del hotel y manuales para todos. */
export interface MuellePublicPortal {
  announcements: MuelleAnnouncement[];
  manuals: MuelleManual[];
}

export interface MuelleSummary {
  announcements: MuelleAnnouncement[];
  counts: {
    announcements: number;
    /** Avisos de los últimos 7 días. */
    announcementsThisWeek: number;
    myOrders: number;
    toSign: number;
  };
  myOrders: MuelleOrderRow[];
  toSign: { count: number; items: MuelleOrderRow[] };
  /** "Compras de tu área": solo para quien puede hacer órdenes. */
  area: {
    toSign: number;
    inProcess: number;
    items: (MuelleOrderRow & { myTurn: boolean })[];
  } | null;
  manuals: { public: MuelleManual[]; area: MuelleManual[] };
  permissions: MuellePermissions;
}

export interface MuelleFilePayload {
  fileName: string;
  mimeType: string | null;
  base64: string;
}

export interface MuelleOrderInput {
  priority: MuellePriority;
  expenseType: MuelleExpenseType;
  requiredDate: string | null;
  supplier: string | null;
  justification: string;
  urgencyReason: string | null;
  ticketRef: string | null;
  items: {
    product: string;
    sku: string | null;
    quantity: number;
    unit: string;
    unitPrice: number | null;
  }[];
  attachments: MuelleFilePayload[];
}
