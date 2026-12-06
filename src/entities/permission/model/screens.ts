import type { Permission, PermissionScope, UserRole } from "@entities/user";
import { FEATURES } from "@shared/config/features";

/**
 * Catálogo de pantallas de la app, en el mismo orden que el menú lateral.
 *
 * Es la **fuente única** de verdad: lo consumen `app/guards/PrivateRoutes.tsx`
 * (para armar el menú) y la pestaña "Qué ve cada rol" de `/roles` (para la
 * matriz de visibilidad). Si agregás una pantalla al menú, agregala aquí y
 * ambos lugares la respetan.
 *
 * Cada entrada requiere uno o más permisos (`requirement`) o una regla fija de
 * negocio (`fixedRole`, p. ej. "Mis Tareas" solo para EMPLEADO). Un grupo
 * (con `children`) es visible si lo es al menos uno de sus hijos. Dentro de un
 * grupo, un hijo con `children` es una **sección**: el menú la muestra como
 * encabezado de subítems (ITSidebar no tiene tercer nivel) y no navega.
 */

/** Requisito de visibilidad: cualquiera (`anyOf`) o todas (`allOf`) las claves. */
export type ScreenRequirement =
  | { readonly anyOf: readonly Permission[] }
  | { readonly allOf: readonly Permission[] };

/** Claves del menú en el namespace `common` (para tipar la i18n). */
export type NavLabelKey =
  | "nav.home"
  | "nav.tasks"
  | "nav.tickets"
  | "nav.adminTasks"
  | "nav.myTasks"
  | "nav.inventory"
  | "nav.inventoryOverview"
  | "nav.devices"
  | "nav.movements"
  | "nav.loans"
  | "nav.returns"
  | "nav.reports"
  | "nav.kitchen"
  | "nav.kitchenOverview"
  | "nav.kitchenItems"
  | "nav.kitchenLots"
  | "nav.kitchenMovements"
  | "nav.kitchenStockIn"
  | "nav.kitchenStockOut"
  | "nav.kitchenLedger"
  | "nav.kitchenCount"
  | "nav.kitchenPurchases"
  | "nav.kitchenRestock"
  | "nav.kitchenPurchaseOrders"
  | "nav.kitchenInvoices"
  | "nav.kitchenSuppliers"
  | "nav.kitchenCostCenters"
  | "nav.kitchenCatalog"
  | "nav.linen"
  | "nav.linenHome"
  | "nav.linenSectionWarehouse"
  | "nav.linenSectionLaundry"
  | "nav.linenSectionRooms"
  | "nav.linenSectionControl"
  | "nav.linenSectionPurchases"
  | "nav.linenSectionCatalogs"
  | "nav.linenSectionReports"
  | "nav.linenReports"
  | "nav.linenAdjustments"
  | "nav.linenRestock"
  | "nav.linenTablet"
  | "nav.linenFlow"
  | "nav.linenCatalog"
  | "nav.linenAreas"
  | "nav.linenRoomPar"
  | "nav.linenRoomReviews"
  | "nav.linenSignoffs"
  | "nav.linenAmenityDeliveries"
  | "nav.linenRooms"
  | "nav.linenStock"
  | "nav.linenTransfers"
  | "nav.linenAmenities"
  | "nav.linenRequests"
  | "nav.linenDirty"
  | "nav.linenLaundry"
  | "nav.linenReconciliation"
  | "nav.linenWriteoffs"
  | "nav.linenCounts"
  | "nav.linenLoans"
  | "nav.linenExtras"
  | "nav.linenEquipment"
  | "nav.linenPurchases"
  | "nav.reception"
  | "nav.receptionHome"
  | "nav.receptionReservations"
  | "nav.receptionCash"
  | "nav.receptionWaitlist"
  | "nav.receptionRates"
  | "nav.receptionAudit"
  | "nav.receptionReports"
  | "nav.access"
  | "nav.accessLog"
  | "nav.accessReport"
  | "nav.accessTimeClock"
  | "nav.accessTimeClockReport"
  | "nav.accessTimeClockEmployees"
  | "nav.clockDashboard"
  | "nav.clockAttendance"
  | "nav.timeClock"
  | "nav.schedules"
  | "nav.schedulesAdmin"
  | "nav.schedulesAssign"
  | "nav.overtime"
  | "nav.hr"
  | "nav.hrHome"
  | "nav.sectionPersonal"
  | "nav.sectionAttendance"
  | "nav.sectionPayroll"
  | "nav.accessGroup"
  | "nav.employees"
  | "nav.hrReports"
  | "nav.hrFormats"
  | "nav.departments"
  | "nav.subareas"
  | "nav.employeeRecords"
  | "nav.settings"
  | "nav.catalogs"
  | "nav.users"
  | "nav.clocks"
  | "nav.payroll"
  | "nav.roles"
  | "nav.langostin";

export interface AppScreen {
  readonly id: string;
  /** Clave i18n en el namespace `common` (p. ej. `nav.tickets`). */
  readonly labelKey: NavLabelKey;
  /** Ruta a la que navega el ítem del menú. */
  readonly path?: string;
  /** Modo de resaltado de la ruta. Por defecto `prefix`. */
  readonly match?: "exact" | "prefix";
  /** Rutas hijas que no deben resaltar este ítem (aunque empiecen igual). */
  readonly excludes?: readonly string[];
  /** Permiso(s) requeridos. Ausente = visible para cualquier sesión. */
  readonly requirement?: ScreenRequirement;
  /** Regla fija: solo este rol la ve, sin importar permisos. */
  readonly fixedRole?: UserRole;
  /**
   * Permisos de las acciones de la pantalla (botones). Si se omite, se derivan
   * del catálogo: los demás permisos del mismo recurso que el requisito
   * (`devices.view` → `devices.create/edit/delete`). Se declaran solo cuando la
   * pantalla usa permisos de otro recurso o no tiene requisito.
   */
  readonly actions?: readonly Permission[];
  readonly children?: readonly AppScreen[];
}

/**
 * Blancos: pantallas que la Auxiliar de piso no ve (existencias, pedidos, lavandería, préstamos, control,
 * bajas, flujo). Ella solo tiene ver/traspasos/adicionales/equipo, así que basta pedir cualquier otro
 * permiso de Blancos; coherente con el recorte por puesto del API (HOTEL_SCOPE_FLOOR_ASSISTANT).
 */
const LINEN_NOT_FLOOR = [
  "hotel_linen.request",
  "hotel_linen.fulfill",
  "hotel_linen.dirty_receive",
  "hotel_linen.process",
  "hotel_linen.writeoff_request",
  "hotel_linen.writeoff_review",
  "hotel_linen.writeoff_approve",
  "hotel_linen.count",
  "hotel_linen.loans",
  "hotel_linen.shift_close",
  "hotel_linen.deposits_review",
  "hotel_linen.amenities_control",
  "hotel_linen.transfer_signoff",
  "hotel_linen.amenity_delivery",
  "hotel_linen.equipment_manage",
  "hotel_linen.reports",
] as const;

/** Tablet de pedido de blancos: la ve quien pide (supervisora), surte (lavandería) o lleva (auxiliar de piso). */
const LINEN_TABLET = ["hotel_linen.request", "hotel_linen.fulfill", "hotel_linen.carry"] as const;

/** Catálogo completo, apagados incluidos (el menú usa `APP_SCREENS`). */
const ALL_SCREENS: readonly AppScreen[] = [
  {
    id: "start",
    labelKey: "nav.home",
    path: "/",
    match: "exact",
  },
  {
    id: "tasks",
    labelKey: "nav.tasks",
    children: [
      { id: "tickets", labelKey: "nav.tickets", path: "/tickets", excludes: ["/tickets/tasks", "/tickets/my-tasks"], actions: ["tickets.create", "tickets.edit", "tickets.close", "tickets.delete"] },
      { id: "adminTasks", labelKey: "nav.adminTasks", path: "/tickets/tasks", requirement: { anyOf: ["tasks.complete"] } },
      { id: "myTasks", labelKey: "nav.myTasks", path: "/tickets/my-tasks", fixedRole: "EMPLOYEE" },
    ],
  },
  {
    id: "inventory",
    labelKey: "nav.inventory",
    children: [
      { id: "inventoryDashboard", labelKey: "nav.inventoryOverview", path: "/inventory", match: "exact", requirement: { anyOf: ["devices.view"] }, actions: ["inventory.audit"] },
      { id: "devices", labelKey: "nav.devices", path: "/inventory/devices", requirement: { anyOf: ["devices.view"] } },
      { id: "reports", labelKey: "nav.reports", path: "/reports", requirement: { anyOf: ["reports.view"] } },
      { id: "movements", labelKey: "nav.movements", path: "/inventory/movements", requirement: { anyOf: ["devices.view"] } },
      { id: "loans", labelKey: "nav.loans", path: "/inventory/loans", requirement: { anyOf: ["loans.view"] } },
      { id: "returns", labelKey: "nav.returns", path: "/inventory/returns", requirement: { anyOf: ["loans.view"] } },
    ],
  },
  {
    id: "kitchen",
    labelKey: "nav.kitchen",
    requirement: { anyOf: ["kitchen.view"] },
    children: [
      { id: "kitchenOverview", labelKey: "nav.kitchenOverview", path: "/kitchen", match: "exact" },
      { id: "kitchenItems", labelKey: "nav.kitchenItems", path: "/kitchen/items", excludes: ["/kitchen/items/new"], requirement: { anyOf: ["kitchen.view"] } },
      { id: "kitchenLots", labelKey: "nav.kitchenLots", path: "/kitchen/lots" },
      // Entradas, salidas/mermas y conteo se abren desde Artículos (botones), no desde el menú.
      { id: "kitchenLedger", labelKey: "nav.kitchenLedger", path: "/kitchen/movements" },
      {
        id: "kitchenPurchases",
        labelKey: "nav.kitchenPurchases",
        children: [
          { id: "kitchenRestock", labelKey: "nav.kitchenRestock", path: "/kitchen/restock" },
          { id: "kitchenPurchaseOrders", labelKey: "nav.kitchenPurchaseOrders", path: "/kitchen/purchase-orders", requirement: { anyOf: ["purchase_orders.view"] } },
          { id: "kitchenCostCenters", labelKey: "nav.kitchenCostCenters", path: "/kitchen/cost-centers", requirement: { anyOf: ["purchase_orders.view"] } },
          { id: "kitchenInvoices", labelKey: "nav.kitchenInvoices", path: "/kitchen/invoices", requirement: { anyOf: ["invoices.view"] } },
          { id: "kitchenSuppliers", labelKey: "nav.kitchenSuppliers", path: "/kitchen/suppliers" },
        ],
      },
      { id: "kitchenCatalog", labelKey: "nav.kitchenCatalog", path: "/kitchen/catalog", requirement: { anyOf: ["kitchen.manage"] }, actions: [] },
    ],
  },
  {
    // Blancos del hotel (submódulo de hotel-store). El grupo queda listo para
    // sumar pantallas (traspasos, lavandería, bajas, conteo, reportes).
    id: "linen",
    labelKey: "nav.linen",
    requirement: { anyOf: ["hotel_linen.view"] },
    // Secciones por etapa del proceso (solo agrupan en el menú; el título no navega).
    // Orden: inicio -> almacén/traspasos -> lavandería -> habitaciones -> control -> compras -> catálogos -> reportes.
    children: [
      { id: "linenHome", labelKey: "nav.linenHome", path: "/linen", match: "exact", actions: [] },
      { id: "linenTablet", labelKey: "nav.linenTablet", path: "/linen/tablet", requirement: { anyOf: LINEN_TABLET }, actions: [] },
      {
        id: "linenSectionWarehouse",
        labelKey: "nav.linenSectionWarehouse",
        children: [
          { id: "linenStock", labelKey: "nav.linenStock", path: "/linen/stock", requirement: { anyOf: LINEN_NOT_FLOOR }, actions: [] },
          { id: "linenTransfers", labelKey: "nav.linenTransfers", path: "/linen/transfers", actions: [] },
          { id: "linenRequests", labelKey: "nav.linenRequests", path: "/linen/requests", requirement: { anyOf: LINEN_NOT_FLOOR }, actions: [] },
        ],
      },
      {
        id: "linenSectionLaundry",
        labelKey: "nav.linenSectionLaundry",
        children: [
          { id: "linenDirty", labelKey: "nav.linenDirty", path: "/linen/dirty", requirement: { anyOf: LINEN_NOT_FLOOR }, actions: [] },
          { id: "linenLaundry", labelKey: "nav.linenLaundry", path: "/linen/laundry", requirement: { anyOf: LINEN_NOT_FLOOR }, actions: [] },
          { id: "linenReconciliation", labelKey: "nav.linenReconciliation", path: "/linen/reconciliation", requirement: { anyOf: LINEN_NOT_FLOOR }, actions: [] },
        ],
      },
      {
        id: "linenSectionRooms",
        labelKey: "nav.linenSectionRooms",
        children: [
          { id: "linenLoans", labelKey: "nav.linenLoans", path: "/linen/loans", requirement: { anyOf: LINEN_NOT_FLOOR }, actions: [] },
          { id: "linenExtras", labelKey: "nav.linenExtras", path: "/linen/extras", actions: [] },
          { id: "linenEquipment", labelKey: "nav.linenEquipment", path: "/linen/equipment", actions: [] },
        ],
      },
      {
        id: "linenSectionControl",
        labelKey: "nav.linenSectionControl",
        children: [
          { id: "linenAmenities", labelKey: "nav.linenAmenities", path: "/linen/amenities", requirement: { anyOf: LINEN_NOT_FLOOR }, actions: [] },
          { id: "linenCounts", labelKey: "nav.linenCounts", path: "/linen/counts", requirement: { anyOf: ["hotel_linen.count"] }, actions: [] },
          { id: "linenWriteoffs", labelKey: "nav.linenWriteoffs", path: "/linen/writeoffs", requirement: { anyOf: LINEN_NOT_FLOOR }, actions: [] },
          { id: "linenRoomReviews", labelKey: "nav.linenRoomReviews", path: "/linen/room-reviews", requirement: { anyOf: ["hotel_linen.room_review"] }, actions: [] },
          { id: "linenSignoffs", labelKey: "nav.linenSignoffs", path: "/linen/signoffs", requirement: { anyOf: ["hotel_linen.transfer_signoff"] }, actions: [] },
          { id: "linenAmenityDeliveries", labelKey: "nav.linenAmenityDeliveries", path: "/linen/amenity-deliveries", requirement: { anyOf: ["hotel_linen.amenity_delivery"] }, actions: [] },
        ],
      },
      {
        id: "linenSectionPurchases",
        labelKey: "nav.linenSectionPurchases",
        children: [
          { id: "linenPurchases", labelKey: "nav.linenPurchases", path: "/linen/purchases", requirement: { anyOf: ["hotel_purchase.view"] }, actions: [] },
        ],
      },
      {
        id: "linenSectionCatalogs",
        labelKey: "nav.linenSectionCatalogs",
        children: [
          { id: "linenCatalog", labelKey: "nav.linenCatalog", path: "/linen/catalog", actions: [] },
          { id: "linenAreas", labelKey: "nav.linenAreas", path: "/linen/areas", actions: [] },
          { id: "linenRoomPar", labelKey: "nav.linenRoomPar", path: "/linen/room-par", actions: [] },
          { id: "linenRooms", labelKey: "nav.linenRooms", path: "/linen/rooms", requirement: { anyOf: ["hotel_rooms.view"] }, actions: [] },
        ],
      },
      {
        id: "linenSectionReports",
        labelKey: "nav.linenSectionReports",
        children: [
          { id: "linenRestock", labelKey: "nav.linenRestock", path: "/linen/restock", requirement: { anyOf: ["hotel_linen.request"] }, actions: [] },
          { id: "linenFlow", labelKey: "nav.linenFlow", path: "/linen/flow", requirement: { anyOf: LINEN_NOT_FLOOR }, actions: [] },
          { id: "linenReports", labelKey: "nav.linenReports", path: "/linen/reports", requirement: { anyOf: ["hotel_linen.reports"] }, actions: [] },
          { id: "linenAdjustments", labelKey: "nav.linenAdjustments", path: "/linen/reports/adjustments", requirement: { anyOf: ["hotel_linen.reports"] }, actions: [] },
        ],
      },
    ],
  },
  {
    // Recepción: tablero del día y lista de reservas. Las acciones (check-in,
    // check-out, alta y edición) exigen `reception.manage`.
    id: "reception",
    labelKey: "nav.reception",
    requirement: { anyOf: ["reception.view"] },
    children: [
      {
        id: "receptionHome",
        labelKey: "nav.receptionHome",
        path: "/reception",
        match: "exact",
        requirement: { anyOf: ["reception.view"] },
        actions: ["reception.manage"],
      },
      {
        id: "receptionReservations",
        labelKey: "nav.receptionReservations",
        path: "/reception/reservations",
        requirement: { anyOf: ["reception.view"] },
        actions: ["reception.manage"],
      },
      {
        // Caja del cajero: cobros, apertura/cierre y cortes. Reembolsar exige `reception.refund`.
        id: "receptionCash",
        labelKey: "nav.receptionCash",
        path: "/reception/cash",
        requirement: { anyOf: ["reception.manage"] },
        actions: ["reception.refund"],
      },
      {
        // Lista de espera por tipo y fechas; alta y cancelar exigen `reception.manage`.
        id: "receptionWaitlist",
        labelKey: "nav.receptionWaitlist",
        path: "/reception/waitlist",
        requirement: { anyOf: ["reception.view"] },
        actions: ["reception.manage"],
      },
      {
        // Tarifas, paquetes, políticas de cancelación, cupos y ajustes.
        id: "receptionRates",
        labelKey: "nav.receptionRates",
        path: "/reception/rates",
        requirement: { anyOf: ["reception.rates"] },
        actions: [],
      },
      {
        // Cierre del día (night audit): precheck, cierre, reapertura e historial.
        id: "receptionAudit",
        labelKey: "nav.receptionAudit",
        path: "/reception/night-audit",
        requirement: { anyOf: ["reception.audit"] },
        actions: [],
      },
      {
        // Reportes de Recepción (KPIs, PDF/CSV) e historial del huésped.
        id: "receptionReports",
        labelKey: "nav.receptionReports",
        path: "/reception/reports",
        requirement: { anyOf: ["reception.reports"] },
        actions: [],
      },
    ],
  },
  {
    // RH agrupado por tarea, en el orden en que trabaja RH: primero la persona
    // y su expediente, luego su asistencia de la semana y al final el cierre de
    // nómina. Las secciones solo agrupan en el menú (no navegan) y desaparecen
    // si no hay permiso en ninguna de sus pantallas.
    id: "hr",
    labelKey: "nav.hr",
    children: [
      // Primero el inicio de RH (lo pendiente del día y el cierre de la semana).
      { id: "hrHome", labelKey: "nav.hrHome", path: "/hr", match: "exact", requirement: { anyOf: ["hr.records"] } },
      {
        id: "hrPersonal",
        labelKey: "nav.sectionPersonal",
        children: [
          { id: "employees", labelKey: "nav.employees", path: "/employees", excludes: ["/employees/disciplinary-reports", "/employees/records"], requirement: { anyOf: ["hr.records"] }, actions: ["users.create"] },
          { id: "employeeRecords", labelKey: "nav.employeeRecords", path: "/employees/records", requirement: { anyOf: ["hr.records"] }, actions: [] },
          { id: "hrReports", labelKey: "nav.hrReports", path: "/employees/disciplinary-reports", requirement: { anyOf: ["hr.records"] }, actions: ["hr.disciplinary_reports"] },
          { id: "hrFormats", labelKey: "nav.hrFormats", path: "/hr/formats", requirement: { anyOf: ["hr.records"] }, actions: ["hr.disciplinary_reports"] },
          { id: "hrDepartments", labelKey: "nav.departments", path: "/departments", requirement: { anyOf: ["departments.manage"] }, actions: [] },
          { id: "hrSubareas", labelKey: "nav.subareas", path: "/subareas", requirement: { anyOf: ["departments.manage"] }, actions: [] },
        ],
      },
      {
        id: "hrAttendance",
        labelKey: "nav.sectionAttendance",
        children: [
          { id: "schedulesAdmin", labelKey: "nav.schedulesAdmin", path: "/schedules", match: "exact", requirement: { anyOf: ["schedules.view"] } },
          { id: "schedulesAssign", labelKey: "nav.schedulesAssign", path: "/schedules/assign", requirement: { anyOf: ["schedules.view"] } },
          { id: "accessTimeClockReport", labelKey: "nav.accessTimeClockReport", path: "/hr/time-clock/entries-exits", requirement: { anyOf: ["time_clock.view"] }, actions: [] },
          { id: "overtime", labelKey: "nav.overtime", path: "/schedules/overtime/approval", requirement: { anyOf: ["overtime.view"] } },
        ],
      },
      {
        id: "hrPayroll",
        labelKey: "nav.sectionPayroll",
        children: [
          { id: "payroll", labelKey: "nav.payroll", path: "/schedules/payroll", requirement: { anyOf: ["payroll.view"] } },
        ],
      },
    ],
  },
  {
    // Portería: la bitácora y el reporte de entradas/salidas son del GUARDIA
    // (las puertas), no de RH. Van como grupo propio para que el guardia no
    // tenga que entrar a "Recursos Humanos" y el resto de RH no mezcle puertas
    // con checadas del reloj.
    id: "accessGroup",
    labelKey: "nav.accessGroup",
    children: [
      { id: "accessLog", labelKey: "nav.accessLog", path: "/access", excludes: ["/access/report"], requirement: { anyOf: ["access.log"] }, actions: ["access.void"] },
      { id: "accessReport", labelKey: "nav.accessReport", path: "/access/report", requirement: { anyOf: ["access.log"] }, actions: [] },
    ],
  },
  {
    id: "settings",
    labelKey: "nav.settings",
    children: [
      { id: "catalogs", labelKey: "nav.catalogs", path: "/catalogs", requirement: { anyOf: ["catalogs.manage"] } },
      { id: "users", labelKey: "nav.users", path: "/users", requirement: { anyOf: ["users.view"] } },
      // Todo lo del checador, junto y con su título.
      {
        id: "timeClock",
        labelKey: "nav.timeClock",
        children: [
          { id: "clockDashboard", labelKey: "nav.clockDashboard", path: "/time-clocks/dashboard", match: "exact", requirement: { anyOf: ["time_clocks.manage"] } },
        ],
      },
      { id: "roles", labelKey: "nav.roles", path: "/roles", requirement: { anyOf: ["roles.manage"] } },
    ],
  },
  {
    // Galería de la mascota: animaciones y escenarios. Solo ADMIN
    // (`system.configure` no lo tiene nadie más).
    id: "langostin",
    labelKey: "nav.langostin",
    path: "/langostin",
    match: "exact",
    requirement: { anyOf: ["system.configure"] },
    actions: [],
  },
];

/**
 * Menú y resúmenes de pantallas. Un módulo apagado en `FEATURES` desaparece de
 * aquí (menú, resumen por rol y consola de roles); sus rutas también se apagan
 * en `App.tsx`.
 */
export const APP_SCREENS: readonly AppScreen[] = FEATURES.kitchen
  ? ALL_SCREENS
  : ALL_SCREENS.filter((screen) => screen.id !== "kitchen");

/** Mapa clave → alcance tal como lo entrega `/auth/me` (solo los ≠ NONE). */
export type PermissionMap = Partial<Record<Permission, PermissionScope>>;

/** ¿La sesión tiene la clave con cualquier alcance distinto de NONE? */
export const screenHasPermission = (
  permissions: PermissionMap | undefined,
  permission: Permission
): boolean => (permissions?.[permission] ?? "NONE") !== "NONE";

/** Alcance efectivo de una clave para la sesión (NONE si no aplica). */
export const screenScopeOf = (
  permissions: PermissionMap | undefined,
  permission: Permission
): PermissionScope => permissions?.[permission] ?? "NONE";

/**
 * ¿La pantalla es visible para un mapa de permisos y un rol? Respeta el
 * requisito (anyOf/allOf), la regla fija (`fixedRole`) y, en grupos, la
 * visibilidad de sus hijos.
 */
export const isScreenVisible = (
  permissions: PermissionMap | undefined,
  screen: AppScreen,
  role?: string
): boolean => {
  if (screen.fixedRole) return role === screen.fixedRole;
  if (screen.requirement) {
    if ("allOf" in screen.requirement) {
      return screen.requirement.allOf.every((key) => screenHasPermission(permissions, key));
    }
    return screen.requirement.anyOf.some((key) => screenHasPermission(permissions, key));
  }
  if (screen.children?.length) {
    return screen.children.some((child) => isScreenVisible(permissions, child, role));
  }
  return true;
};

/**
 * Visibilidad efectiva de una pantalla **dentro** de su grupo: el grupo debe ser
 * visible y la pantalla también (en el menú real, un hijo oculto por su padre no
 * se muestra aunque tenga el permiso).
 */
export const isScreenVisibleInGroup = (
  permissions: PermissionMap | undefined,
  screen: AppScreen,
  parent: AppScreen | undefined,
  role?: string
): boolean => {
  if (parent && !isScreenVisible(permissions, parent, role)) return false;
  return isScreenVisible(permissions, screen, role);
};

/** Una pantalla "hoja" (sin hijos) con su grupo, para resúmenes y chips. */
export interface ScreenLeaf {
  readonly screen: AppScreen;
  readonly parent?: AppScreen;
}

/** Pantallas hoja del catálogo (en orden), con su grupo si lo tienen. */
export const screenLeaves = (): ScreenLeaf[] => {
  const out: ScreenLeaf[] = [];
  const walk = (screens: readonly AppScreen[], parent?: AppScreen): void => {
    for (const screen of screens) {
      // Una sección hereda el grupo de primer nivel: solo agrupa en el menú.
      if (screen.children?.length) walk(screen.children, parent ?? screen);
      else out.push({ screen, parent });
    }
  };
  walk(APP_SCREENS);
  return out;
};

/** Claves de permiso mencionadas por cualquier pantalla (para separar "acciones"). */
export const referencedPermissions = (): Set<Permission> => {
  const keys = new Set<Permission>();
  const walk = (screens: readonly AppScreen[]): void => {
    for (const screen of screens) {
      if (screen.requirement) {
        const list = "allOf" in screen.requirement ? screen.requirement.allOf : screen.requirement.anyOf;
        for (const key of list) keys.add(key);
      }
      if (screen.children) walk(screen.children);
    }
  };
  walk(APP_SCREENS);
  return keys;
};

/**
 * Permisos de las acciones de una pantalla: los declarados en `actions` o, si
 * no hay, los demás permisos del mismo recurso que su requisito, tomados del
 * catálogo (así un permiso nuevo como `devices.export` aparece solo).
 */
export const screenActions = (screen: AppScreen, catalogKeys: readonly Permission[]): Permission[] => {
  if (screen.actions) return [...screen.actions];
  if (!screen.requirement) return [];
  const required = "allOf" in screen.requirement ? screen.requirement.allOf : screen.requirement.anyOf;
  const resources = new Set(required.map((key) => key.slice(0, key.indexOf("."))));
  return catalogKeys.filter(
    (key) => !required.includes(key) && resources.has(key.slice(0, key.indexOf(".")))
  );
};

/** Permisos que exige ver la pantalla (vacío = cualquier sesión). */
export const screenRequirementKeys = (screen: AppScreen): Permission[] => {
  if (!screen.requirement) return [];
  return [...("allOf" in screen.requirement ? screen.requirement.allOf : screen.requirement.anyOf)];
};
