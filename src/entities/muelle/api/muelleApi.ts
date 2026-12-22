import { api } from "@shared/api/client";
import { API_CONSTANTS } from "@shared/api/constants/API_CONSTANTS";
import type {
  MuelleAdminPerson,
  MuelleAnnouncement,
  MuelleAnnouncementImageInput,
  MuelleAnnouncementPage,
  MuelleAnnouncementScope,
  MuelleCatalogItem,
  MuelleDepartment,
  MuelleFilePayload,
  MuelleManual,
  MuelleMe,
  MuelleOrderDetail,
  MuelleOrderInput,
  MuelleOrderRoute,
  MuelleOrderRow,
  MuelleQuotation,
  MuelleQuotationInput,
  MuelleQuotationOptionInput,
  MuelleQuotationView,
  MuellePublicPortal,
  MuelleSummary,
} from "../model/types";

const withQuery = (path: string, params: Record<string, string | undefined>): string => {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") query.set(key, value);
  }
  const suffix = query.toString();
  return suffix ? `${path}?${suffix}` : path;
};

/** Guarda un blob como archivo (los archivos van por la API con el token). */
export const saveBlob = (blob: Blob, fileName: string): void => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
};

const getBlob = (path: string) => api.get<Blob>(path, { responseType: "blob" });

export const muelleApi = {
  me: () => api.get<MuelleMe>("/muelle/me"),
  summary: () => api.get<MuelleSummary>("/muelle/summary"),
  publicPortal: () => api.get<MuellePublicPortal>("/muelle/public/portal"),
  /** Archivo de un manual "para todos" sin sesión (para el visor o para guardarlo). */
  publicManualFile: (id: string) => getBlob(`/muelle/public/manuals/${id}/file`),

  announcements: (params: {
    q?: string;
    scope?: MuelleAnnouncementScope;
    departmentId?: string;
    page?: number;
    pageSize?: number;
  }) =>
    api.get<MuelleAnnouncementPage>(
      withQuery("/muelle/announcements", {
        q: params.q,
        scope: params.scope,
        departmentId: params.departmentId,
        page: params.page ? String(params.page) : undefined,
        pageSize: params.pageSize ? String(params.pageSize) : undefined,
      })
    ),
  createAnnouncement: (input: {
    title: string;
    body: string;
    pinned?: boolean;
    departmentId: string | null;
    image?: MuelleAnnouncementImageInput | null;
  }) => api.post<MuelleAnnouncement>("/muelle/announcements", input),
  updateAnnouncement: (
    id: string,
    input: Partial<{
      title: string;
      body: string;
      pinned: boolean;
      departmentId: string | null;
      /** Objeto = reemplaza; null = quita; ausente = no toca. */
      image: MuelleAnnouncementImageInput | null;
    }>
  ) => api.patch<MuelleAnnouncement>(`/muelle/announcements/${id}`, input),
  deleteAnnouncement: (id: string) => api.delete<{ ok: true }>(`/muelle/announcements/${id}`),

  manuals: () => api.get<MuelleManual[]>("/muelle/manuals"),
  uploadManual: (input: {
    title: string;
    description: string | null;
    kind: string;
    departmentId: string | null;
    isPublic: boolean;
    file: MuelleFilePayload;
  }) => api.post<MuelleManual>("/muelle/manuals", input),
  manualFile: (id: string) => getBlob(`/muelle/manuals/${id}/file`),
  updateManual: (
    id: string,
    input: Partial<{ title: string; description: string | null; kind: string; isPublic: boolean }>
  ) => api.patch<MuelleManual>(`/muelle/manuals/${id}`, input),
  deleteManual: (id: string) => api.delete<{ ok: true }>(`/muelle/manuals/${id}`),

  orders: (view: "mine" | "to_sign" | "all", q?: string) =>
    api.get<MuelleOrderRow[]>(withQuery("/muelle/purchase-orders", { view, q })),
  order: (id: string) => api.get<MuelleOrderDetail>(`/muelle/purchase-orders/${id}`),
  orderRoute: () => api.get<MuelleOrderRoute>("/muelle/purchase-orders/route"),
  createOrder: (input: MuelleOrderInput) =>
    api.post<MuelleOrderDetail>("/muelle/purchase-orders", input),
  approveOrder: (id: string, comment?: string) =>
    api.post<MuelleOrderDetail>(`/muelle/purchase-orders/${id}/approve`, { comment }),
  rejectOrder: (id: string, comment: string) =>
    api.post<MuelleOrderDetail>(`/muelle/purchase-orders/${id}/reject`, { comment }),
  fulfillOrder: (id: string, purchaseOrderNumber: string, comment?: string) =>
    api.post<MuelleOrderDetail>(`/muelle/purchase-orders/${id}/fulfill`, { purchaseOrderNumber, comment }),
  cancelOrder: (id: string, comment?: string) =>
    api.post<MuelleOrderDetail>(`/muelle/purchase-orders/${id}/cancel`, { comment }),
  // v3: cotizaciones dentro de la requisición (Compras) y recepción (área).
  addPurchaseQuote: (
    id: string,
    input: { supplierName: string; totalPrice: number; deliveryDays?: number | null; notes?: string }
  ) => api.post<MuelleOrderDetail>(`/muelle/purchase-orders/${id}/quotes`, input),
  choosePurchaseQuote: (id: string, quoteId: string) =>
    api.post<MuelleOrderDetail>(`/muelle/purchase-orders/${id}/quotes/${quoteId}/choose`, {}),
  removePurchaseQuote: (id: string, quoteId: string) =>
    api.delete<MuelleOrderDetail>(`/muelle/purchase-orders/${id}/quotes/${quoteId}`),
  confirmReceipt: (id: string, comment?: string) =>
    api.post<MuelleOrderDetail>(`/muelle/purchase-orders/${id}/receipt`, { comment }),
  attachmentFile: (orderId: string, attachmentId: string) =>
    getBlob(`/muelle/purchase-orders/${orderId}/attachments/${attachmentId}`),

  quotations: (view: MuelleQuotationView) =>
    api.get<MuelleQuotation[]>(withQuery("/muelle/quotations", { view })),
  quotation: (id: string) => api.get<MuelleQuotation>(`/muelle/quotations/${id}`),
  createQuotation: (input: MuelleQuotationInput) =>
    api.post<MuelleQuotation>("/muelle/quotations", input),
  addQuotationOption: (id: string, input: MuelleQuotationOptionInput) =>
    api.post<MuelleQuotation>(`/muelle/quotations/${id}/options`, input),
  updateQuotationOption: (id: string, optionId: string, input: MuelleQuotationOptionInput) =>
    api.patch<MuelleQuotation>(`/muelle/quotations/${id}/options/${optionId}`, input),
  markQuotationReady: (id: string) =>
    api.post<MuelleQuotation>(`/muelle/quotations/${id}/ready`, {}),
  chooseQuotationOption: (id: string, optionId: string) =>
    api.post<MuelleQuotation>(`/muelle/quotations/${id}/choose`, { optionId }),
  cancelQuotation: (id: string) => api.post<MuelleQuotation>(`/muelle/quotations/${id}/cancel`, {}),
  quotationOptionFile: (id: string, optionId: string) =>
    getBlob(`/muelle/quotations/${id}/options/${optionId}/file`),

  catalog: (q?: string) => api.get<MuelleCatalogItem[]>(withQuery("/muelle/catalog", { q })),

  adminPeople: () => api.get<MuelleAdminPerson[]>("/muelle/admin/people"),
  updatePersonRoles: (
    userId: string,
    input: Partial<{
      isHead: boolean;
      isManager: boolean;
      isPurchasing: boolean;
      isDirection: boolean;
      isAdmin: boolean;
      isFeedbackReviewer: boolean;
    }>
  ) => api.patch<MuelleAdminPerson>(`/muelle/admin/people/${userId}`, input),
  adminDepartments: () => api.get<MuelleDepartment[]>("/muelle/admin/departments"),
  updateDepartmentBudget: (
    departmentId: string,
    input: { costCenter: string | null; budget: number | null }
  ) => api.put<MuelleDepartment>(`/muelle/admin/departments/${departmentId}/budget`, input),
};

/** Lee un archivo como base64 sin el prefijo `data:` (lo que espera la API). */
export const fileToBase64 = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      resolve(result.split(",")[1] ?? "");
    };
    reader.onerror = () => reject(new Error("read-failed"));
    reader.readAsDataURL(file);
  });

export const toFilePayload = async (file: File): Promise<MuelleFilePayload> => ({
  fileName: file.name,
  mimeType: file.type || null,
  base64: await fileToBase64(file),
});

/** Las imágenes del portal vienen como ruta del API (`/muelle/public/...`): se completa con la base. */
export const resolveImageUrl = (url: string): string =>
  url.startsWith("/") ? `${API_CONSTANTS.BASE_URL}${url}` : url;
