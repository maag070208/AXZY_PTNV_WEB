import type { MuelleMe } from "./types";

type MuelleRoles = Pick<MuelleMe["roles"], "isPurchasing" | "isAdmin" | "isDirection" | "isHead" | "isManager">;

/** Quién consulta el catálogo de proveedores (misma regla que la API). */
export const canViewSuppliers = (roles: MuelleRoles): boolean =>
  roles.isPurchasing || roles.isAdmin || roles.isDirection || roles.isHead || roles.isManager;

/** Quién agrega eventos al calendario (misma regla que la API). */
export const canAddCalendarEvent = canViewSuppliers;
