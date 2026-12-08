import { api } from "@shared/api/client";
import type {
  MuelleAdminPerson,
  MuelleAnnouncement,
  MuelleCatalogItem,
  MuelleDepartment,
  MuelleFilePayload,
  MuelleManual,
  MuelleMe,
  MuelleOrderDetail,
  MuelleOrderInput,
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

/** Abre un blob en otra pestaña o lo descarga (los archivos van por la API). */
const openBlob = (blob: Blob, fileName: string, download = false): void => {
  const url = URL.createObjectURL(blob);
  if (download) {
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
  } else {
    window.open(url, "_blank", "noopener,noreferrer");
  }
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
};

export const muelleApi = {
  me: () => api.get<MuelleMe>("/muelle/me"),
  summary: () => api.get<MuelleSummary>("/muelle/summary"),
  publicPortal: () => api.get<MuellePublicPortal>("/muelle/public/portal"),
  /** `download`: guardar el archivo; si no, se abre en otra pestaña ("Ver"). */
  downloadPublicManual: async (id: string, fileName: string, download = false) => {
    const blob = await api.get<Blob>(`/muelle/public/manuals/${id}/file`, { responseType: "blob" });
    openBlob(blob, fileName, download);
  },

  announcements: () => api.get<MuelleAnnouncement[]>("/muelle/announcements"),
  createAnnouncement: (input: {
    title: string;
    body: string;
    pinned?: boolean;
    departmentId: string | null;
  }) => api.post<MuelleAnnouncement>("/muelle/announcements", input),
  updateAnnouncement: (
    id: string,
    input: Partial<{ title: string; body: string; pinned: boolean; departmentId: string | null }>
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
  /** `download`: guardar el archivo; si no, se abre en otra pestaña ("Ver"). */
  downloadManual: async (id: string, fileName: string, download = false) => {
    const blob = await api.get<Blob>(`/muelle/manuals/${id}/file`, { responseType: "blob" });
    openBlob(blob, fileName, download);
  },
  updateManual: (
    id: string,
    input: Partial<{ title: string; description: string | null; kind: string; isPublic: boolean }>
  ) => api.patch<MuelleManual>(`/muelle/manuals/${id}`, input),
  deleteManual: (id: string) => api.delete<{ ok: true }>(`/muelle/manuals/${id}`),

  orders: (view: "mine" | "to_sign" | "all", q?: string) =>
    api.get<MuelleOrderRow[]>(withQuery("/muelle/purchase-orders", { view, q })),
  order: (id: string) => api.get<MuelleOrderDetail>(`/muelle/purchase-orders/${id}`),
  createOrder: (input: MuelleOrderInput) =>
    api.post<MuelleOrderDetail>("/muelle/purchase-orders", input),
  approveOrder: (id: string, comment?: string) =>
    api.post<MuelleOrderDetail>(`/muelle/purchase-orders/${id}/approve`, { comment }),
  rejectOrder: (id: string, comment: string) =>
    api.post<MuelleOrderDetail>(`/muelle/purchase-orders/${id}/reject`, { comment }),
  fulfillOrder: (id: string, comment?: string) =>
    api.post<MuelleOrderDetail>(`/muelle/purchase-orders/${id}/fulfill`, { comment }),
  cancelOrder: (id: string, comment?: string) =>
    api.post<MuelleOrderDetail>(`/muelle/purchase-orders/${id}/cancel`, { comment }),
  downloadAttachment: async (orderId: string, attachmentId: string, fileName: string) => {
    const blob = await api.get<Blob>(
      `/muelle/purchase-orders/${orderId}/attachments/${attachmentId}`,
      { responseType: "blob" }
    );
    openBlob(blob, fileName);
  },

  quotations: (view: MuelleQuotationView) =>
    api.get<MuelleQuotation[]>(withQuery("/muelle/quotations", { view })),
  quotation: (id: string) => api.get<MuelleQuotation>(`/muelle/quotations/${id}`),
  createQuotation: (input: MuelleQuotationInput) =>
    api.post<MuelleQuotation>("/muelle/quotations", input),
  addQuotationOption: (id: string, input: MuelleQuotationOptionInput) =>
    api.post<MuelleQuotation>(`/muelle/quotations/${id}/options`, input),
  markQuotationReady: (id: string) =>
    api.post<MuelleQuotation>(`/muelle/quotations/${id}/ready`, {}),
  chooseQuotationOption: (id: string, optionId: string) =>
    api.post<MuelleQuotation>(`/muelle/quotations/${id}/choose`, { optionId }),
  cancelQuotation: (id: string) => api.post<MuelleQuotation>(`/muelle/quotations/${id}/cancel`, {}),
  downloadQuotationOption: async (id: string, optionId: string, fileName: string) => {
    const blob = await api.get<Blob>(`/muelle/quotations/${id}/options/${optionId}/file`, {
      responseType: "blob",
    });
    openBlob(blob, fileName);
  },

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
