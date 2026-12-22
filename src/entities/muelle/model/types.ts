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
  canRequestQuotation: boolean;
  canAttendQuotation: boolean;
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
  person: MuellePerson & { costCenter: string | null; budget: number | null };
  roles: {
    isHead: boolean;
    isManager: boolean;
    isPurchasing: boolean;
    isDirection: boolean;
    isAdmin: boolean;
    isFeedbackReviewer: boolean;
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

export interface MuelleManual {
  id: string;
  title: string;
  description: string | null;
  kind: MuelleKind;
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
}

export interface MuelleOrderDetail extends MuelleOrderRow {
  justification: string;
  urgencyReason: string | null;
  costCenter: string | null;
  budget: number | null;
  items: MuelleOrderItem[];
  signatures: MuelleSignature[];
  attachments: MuelleAttachment[];
  canSign: boolean;
  canFulfill: boolean;
  canCancel: boolean;
  myStep: string | null;
  /** Cotización de la que nació la orden, si aplica. */
  quotation: { id: string; folio: string } | null;
  /** v3: cotizaciones que Compras captura dentro de la requisición. */
  purchaseQuotes: MuellePurchaseQuote[];
  /** v3: Nº de OC que captura Compras al comprar. */
  purchaseOrderNumber: string | null;
  receivedAt: string | null;
  canQuote: boolean;
  canConfirmReceipt: boolean;
}

export interface MuellePurchaseQuote {
  id: string;
  supplierName: string;
  totalPrice: number;
  deliveryDays: number | null;
  notes: string | null;
  chosen: boolean;
  fileName: string | null;
  createdAt: string;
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
  budget: number | null;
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
    myQuotations: number;
    toAttendQuotations: number;
  };
  myOrders: MuelleOrderRow[];
  toSign: { count: number; items: MuelleOrderRow[] };
  /** "Compras de tu área": solo para quien puede hacer órdenes. */
  area: {
    toSign: number;
    inProcess: number;
    quotations: number;
    items: (MuelleOrderRow & { myTurn: boolean })[];
  } | null;
  manuals: { public: MuelleManual[]; area: MuelleManual[] };
  myQuotations: MuelleQuotation[];
  permissions: MuellePermissions;
}

export type MuelleQuotationStatus = "requested" | "in_review" | "ready" | "ordered" | "cancelled";
export type MuelleQuotationView = "mine" | "to_attend" | "all";

/** Precio unitario de una opción para un renglón de la cotización. */
export interface MuelleQuotationOptionLine {
  quotationItemId: string;
  unitPrice: number | null;
  notes: string | null;
}

export interface MuelleQuotationOption {
  id: string;
  /** Desglose por renglón; vacío en opciones antiguas con solo total. */
  items: MuelleQuotationOptionLine[];
  supplier: string;
  totalPrice: number | null;
  deliveryDays: number | null;
  notes: string | null;
  hasFile: boolean;
  fileName: string | null;
  createdAt: string;
}

export interface MuelleQuotationItem {
  id: string;
  position: number;
  product: string;
  quantity: number | null;
  unit: string;
  notes: string | null;
}

export interface MuelleQuotationItemInput {
  product: string;
  quantity: number;
  unit: string;
  notes: string | null;
}

export interface MuelleQuotation {
  id: string;
  folio: string;
  requesterId: string;
  requesterName: string;
  departmentId: string;
  departmentName: string;
  product: string;
  quantity: number | null;
  unit: string;
  /** Renglones pedidos; `product` es solo el primero (resumen para listas). */
  items: MuelleQuotationItem[];
  itemsCount: number;
  neededBy: string | null;
  details: string | null;
  suggestedSupplier: string | null;
  status: MuelleQuotationStatus;
  purchaseOrderId: string | null;
  chosenOptionId: string | null;
  createdAt: string;
  updatedAt: string;
  options: MuelleQuotationOption[];
}

export interface MuelleQuotationInput {
  items: MuelleQuotationItemInput[];
  neededBy: string | null;
  details: string | null;
  suggestedSupplier: string | null;
}

export interface MuelleQuotationOptionInput {
  supplier: string;
  /** Con `items` el servidor calcula el total. */
  totalPrice?: number;
  items?: { quotationItemId: string; unitPrice: number; notes?: string | null }[];
  deliveryDays: number | null;
  notes: string | null;
  file: MuelleFilePayload | null;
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
  quotationId?: string | null;
  items: {
    product: string;
    sku: string | null;
    quantity: number;
    unit: string;
    unitPrice: number | null;
  }[];
  attachments: MuelleFilePayload[];
}
