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
  MuelleTopic,
  MuelleMe,
  MuelleOrderDetail,
  MuelleOrderInput,
  MuelleOrderRoute,
  MuelleOrderRow,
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
    topic: MuelleTopic;
    departmentId: string | null;
    isPublic: boolean;
    file: MuelleFilePayload;
  }) => api.post<MuelleManual>("/muelle/manuals", input),
  manualFile: (id: string) => getBlob(`/muelle/manuals/${id}/file`),
  updateManual: (
    id: string,
    input: Partial<{ title: string; description: string | null; kind: string; topic: MuelleTopic; isPublic: boolean }>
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
  /** Gerencia de Compras genera la orden de compra de una requisición autorizada. */
  fulfillOrder: (
    id: string,
    input: { purchaseOrderNumber: string; supplierName: string; total: number; comment?: string }
  ) => api.post<MuelleOrderDetail>(`/muelle/purchase-orders/${id}/fulfill`, input),
  requestProgress: (id: string) => api.post<MuelleOrderDetail>(`/muelle/purchase-orders/${id}/progress`, {}),
  cancelOrder: (id: string, comment?: string) =>
    api.post<MuelleOrderDetail>(`/muelle/purchase-orders/${id}/cancel`, { comment }),
  confirmReceipt: (id: string, comment?: string) =>
    api.post<MuelleOrderDetail>(`/muelle/purchase-orders/${id}/receipt`, { comment }),
  attachmentFile: (orderId: string, attachmentId: string) =>
    getBlob(`/muelle/purchase-orders/${orderId}/attachments/${attachmentId}`),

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
  updateDepartmentCostCenter: (departmentId: string, costCenter: string | null) =>
    api.put<MuelleDepartment>(`/muelle/admin/departments/${departmentId}/cost-center`, { costCenter }),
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
