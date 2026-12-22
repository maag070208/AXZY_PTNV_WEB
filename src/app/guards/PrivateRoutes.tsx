import { ITLayout, ITSidebarProps, ITToast, type ITNavigationItem } from "@axzydev/axzy_ui_system";
import { Suspense, useEffect, useLayoutEffect, useRef, useState, useCallback, type ReactNode } from "react";
import {
  FaBoxes,
  FaDoorOpen,
  FaShip,
  FaTicketAlt,
  FaUserTie,
  FaCog,
  FaUtensils,
  FaTshirt,
  FaLaptopCode,
} from "react-icons/fa";
import { useDispatch, useSelector } from "react-redux";
import { Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { AppDispatch, RootState } from "@app/store";
import { logout, meThunk, setRolesCatalog } from "@entities/user";
import { APP_SCREENS, isScreenVisible, permissionApi, type AppScreen } from "@entities/permission";
import { fetchUnreadCount, markNotificationRead, notificationRoute } from "@entities/notification";
import { blobatarDataUri } from "@shared/lib/blobatar";
import { API_CONSTANTS } from "@shared/api/constants/API_CONSTANTS";
import { isChristmasSeason, useSeason } from "@shared/lib/season";
import SeasonLayer from "@shared/ui/season-layer/SeasonLayer";
import { ChristmasGarland, SnowCap } from "@shared/ui/christmas/ChristmasDecor";
import { desktop } from "@shared/lib/desktop";
import { useAblyNotifications, type LiveNotification } from "./useAblyNotifications";
import ForcePasswordChange from "./ForcePasswordChange";
import { canViewSuppliers, muelleApi } from "@entities/muelle";
import { PageLoader } from "@shared/ui/page-loader";
import { LangostinAssistant } from "@widgets/assistant";
import { NavigationTrailTracker, useNavigationTrail } from "@shared/lib/navigation-trail";
import logoUrl from "@shared/assets/puerto-nuevo-logo.svg";

/** Icono del menú por pantalla (el catálogo vive en `@entities/permission`). */
const NAV_ICONS: Record<string, ReactNode> = {
  muelle: <FaShip size={14} />,
  tasks: <FaTicketAlt size={14} />,
  inventory: <FaBoxes size={14} />,
  kitchen: <FaUtensils size={14} />,
  linen: <FaTshirt size={14} />,
  hr: <FaUserTie size={14} />,
  accessGroup: <FaDoorOpen size={14} />,
  settings: <FaCog size={14} />,
  langostin: <FaLaptopCode size={14} />,
};

/** Pantallas con letra mínima de 14 px y botones de 44 px también en computadora. */
const READABLE_PATHS = ["/hr", "/employees", "/departments", "/subareas", "/schedules", "/muelle", "/tickets"];

const isReadablePath = (path: string): boolean =>
  path === "/" || (!path.endsWith("/print") && READABLE_PATHS.some((base) => path === base || path.startsWith(`${base}/`)));

/** Un clic de menú abre un rastro nuevo. */
const NAV_ROOT = { state: { navRoot: true } } as const;

export default function PrivateRoutes() {
  const { t: tt, i18n } = useTranslation(["common"]);
  const navigate = useNavigate();
  const loggingOut = useRef(false);
  const location = useLocation();
  const dispatch = useDispatch<AppDispatch>();
  const { token, user } = useSelector((s: RootState) => s.auth);
  const unreadCount = useSelector((s: RootState) => s.notifications.unreadCount);
  const christmas = isChristmasSeason(useSeason());
  const [toast, setToast] = useState<string | null>(null);
  const { dispatch: dispatchTrail } = useNavigationTrail();

  // En `body`, no en el contenido: los diálogos se montan fuera de él.
  const readable = isReadablePath(location.pathname);
  useLayoutEffect(() => {
    document.body.toggleAttribute("data-readable", readable);
    return () => document.body.removeAttribute("data-readable");
  }, [readable]);

  // Al salir de la zona privada (logout) el rastro de navegación se borra.
  useEffect(() => () => dispatchTrail({ type: "CLEAR" }), [dispatchTrail]);

  // En la app de escritorio llega como notificación nativa del sistema; en el
  // navegador, como aviso dentro de la página.
  const handleNewNotification = useCallback(
    (n: LiveNotification) => {
      const title = n.title ?? i18n.t("notifications:newNotification");
      if (desktop) {
        desktop.notify({
          id: n.id,
          title,
          body: n.detail ?? undefined,
          route: notificationRoute(n) ?? "/notifications",
        });
        return;
      }
      setToast(title);
      setTimeout(() => setToast(null), 3000);
    },
    [i18n]
  );

  // Clic en una notificación nativa: la app ya se trajo al frente; se abre su
  // pantalla y se marca leída.
  useEffect(
    () =>
      desktop?.onNotificationClick(({ id, route }) => {
        if (id) void dispatch(markNotificationRead(id));
        if (route) navigate(route);
      }),
    [dispatch, navigate]
  );

  // Al abrir la app (o iniciar sesión) se refresca `/auth/me`: el usuario
  // guardado puede traer permisos o idioma viejos. Al volver a la ventana se
  // refresca otra vez para que un cambio aplique sin relogin.
  useEffect(() => {
    if (token) dispatch(meThunk());
  }, [token, dispatch]);

  // Catálogo de roles dinámico (nombres, `staff`, activo): la web lo usa para
  // etiquetas y selectores. Se refresca al volver a la ventana, igual que la
  // sesión, para que un rol nuevo o renombrado aplique sin relogin.
  useEffect(() => {
    if (!token) return undefined;
    const loadRoles = () => {
      void permissionApi
        .listRoles()
        .then(setRolesCatalog)
        .catch(() => undefined);
    };
    loadRoles();
    window.addEventListener("focus", loadRoles);
    return () => window.removeEventListener("focus", loadRoles);
  }, [token]);

  // Proveedores se muestra según el rol en Muelle (jefe, gerente, Compras…).
  const [showSuppliers, setShowSuppliers] = useState(false);
  const userId = user?.id;
  useEffect(() => {
    if (!token || !userId) return undefined;
    let active = true;
    muelleApi
      .me()
      .then((me) => active && setShowSuppliers(canViewSuppliers(me.roles)))
      .catch(() => active && setShowSuppliers(false));
    return () => {
      active = false;
    };
  }, [token, userId]);

  // La interfaz sigue el idioma del sistema que trae la sesión.
  useEffect(() => {
    if (user?.language && user.language !== i18n.language) {
      void i18n.changeLanguage(user.language);
    }
  }, [user, i18n]);

  useEffect(() => {
    if (token) {
      dispatch(fetchUnreadCount());
    }
    if (!token) return undefined;
    const refreshSession = () => dispatch(meThunk());
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") dispatch(meThunk());
    };
    window.addEventListener("focus", refreshSession);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("focus", refreshSession);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [token, user, dispatch]);

  useAblyNotifications(user?.id, handleNewNotification);

  if (!token) {
    // `replace`: "atrás" no debe devolver a la pantalla protegida.
    if (loggingOut.current) return <Navigate to="/" replace />;
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  // Contraseña provisional: no se monta la app hasta cambiarla (el diálogo no
  // se puede cerrar). Al guardarla, `/auth/me` refresca y esta marca baja.
  if (user?.mustChangePassword) {
    return <ForcePasswordChange />;
  }

  // El menú se arma desde el catálogo de pantallas (`APP_SCREENS`) y los
  // permisos efectivos (`GET /auth/me`); la web no reimplementa la matriz.
  const permissions = user?.permissions;

  const matchesPath = (
    path: string,
    match: "exact" | "prefix" | undefined,
    excludes: readonly string[] | undefined
  ): boolean => {
    const hit =
      match === "exact"
        ? location.pathname === path
        : location.pathname === path || location.pathname.startsWith(`${path}/`);
    if (!hit) return false;
    return !(excludes ?? []).some(
      (excluded) =>
        location.pathname === excluded || location.pathname.startsWith(`${excluded}/`)
    );
  };

  const isScreenActive = (screen: AppScreen): boolean => {
    if (screen.path && matchesPath(screen.path, screen.match, screen.excludes)) return true;
    return screen.children?.some((child) => isScreenActive(child)) ?? false;
  };

  // Proveedores depende del rol en Muelle, que no viene en los permisos del sistema.
  const canView = (screen: AppScreen): boolean =>
    screen.muelleRole ? showSuppliers : isScreenVisible(permissions, screen, user?.role);

  const toSubItem = (screen: AppScreen) => ({
    id: screen.id,
    label: tt(screen.labelKey),
    action: () => {
      if (screen.path) navigate(screen.path, NAV_ROOT);
    },
    isActive: isScreenActive(screen),
  });

  const toNavigationItem = (screen: AppScreen): ITNavigationItem | null => {
    if (!canView(screen)) return null;
    const children = (screen.children ?? []).filter((child) => canView(child));
    return {
      id: screen.id,
      label: tt(screen.labelKey),
      icon: NAV_ICONS[screen.id],
      ...(screen.path ? { action: () => navigate(screen.path!, NAV_ROOT) } : {}),
      isActive: isScreenActive(screen),
      ...(children.length > 0
        ? {
          // Una sección (hijo con hijos) va como grupo con título del ITSidebar.
          subitems: children.map((child) =>
            child.children?.length
              ? {
                id: child.id,
                label: tt(child.labelKey),
                items: child.children.filter((leaf) => canView(leaf)).map(toSubItem),
              }
              : toSubItem(child)
          ),
        }
        : {}),
    };
  };

  const navigationItems = APP_SCREENS.map(toNavigationItem).filter(
    (item): item is ITNavigationItem => item !== null
  );

  const handleLogout = () => {
    // Tras salir se vuelve a la intranet pública (Muelle), no a /login: el
    // guard de abajo lee esta marca al ver la sesión vacía.
    loggingOut.current = true;
    dispatch(logout());
  };

  const sidebar: ITSidebarProps = {
    navigationItems,
    isCollapsed: true,
    // Panel flotante con la persona al pie (mismo lenguaje bento del resto).
    variant: "bento",
    // La tarjeta flota separada del borde (el kit respeta el className desde 1.8.14).
    className: "p-2",
    profile: user
      ? {
          name: user.name ?? user.username,
          detail: unreadCount > 0 ? tt("nav.notifications", { count: unreadCount }) : user.username,
          image: user.photoUrl
            ? `${API_CONSTANTS.BASE_URL}${user.photoUrl}`
            : blobatarDataUri(user.name ?? user.username),
          label: tt("nav.accountMenu", { name: user.name ?? user.username }),
          // La tarjeta lleva a la cuenta de la persona (si puede editarla).
          onClick: (permissions?.["users.edit"] ?? "NONE") !== "NONE" ? () => navigate(`/users/${user.id}/edit`) : undefined,
        }
      : undefined,
  };

  const topBar = {
    variant: "bento" as const,
    logo: (
      <button type="button" className="cursor-pointer" onClick={() => navigate("/", NAV_ROOT)}>
        <img
          src={logoUrl}
          alt="Puerto Nuevo Hotel y Villas"
          className="h-12 w-auto object-contain"
        />
      </button>
    ),
    logoText: "Puerto Nuevo",
    userMenu: user
      ? {
        // En temporada, un abeto junto al nombre.
        userName: `${christmas ? "🎄 " : ""}${user.name ?? "—"}`,
        userEmail: user.username,
        // Foto del expediente si existe; si no, el mismo Blobatar del resto de
        // la app (la barra solo acepta una URL de imagen).
        userImage: user.photoUrl
          ? `${API_CONSTANTS.BASE_URL}${user.photoUrl}`
          : blobatarDataUri(user.name ?? user.username),
        menuItems: [
          { label: tt("nav.goToMuelle"), onClick: () => navigate("/") },
          {
            label:
              unreadCount > 0
                ? tt("nav.notifications", { count: unreadCount })
                : tt("nav.notifications"),
            onClick: () => navigate("/notifications"),
          },
          { label: tt("nav.logout"), onClick: handleLogout },
        ],
      }
      : undefined,
  };

  return (
    <>
      <ITLayout topBar={topBar} sidebar={sidebar} sidebarFullHeight contentClassName="max-w-screen! m-0! !px-2">
        {/* Franja navideña fina: reserva su propio alto, sin tapar contenido ni datos. */}
        {christmas && (
          <div aria-hidden className="christmas-strip pointer-events-none relative mb-1 h-7 overflow-hidden rounded-xl bg-[#173a44]">
            <SeasonLayer festive count={36} fall={40} />
            <ChristmasGarland className="absolute left-0 top-0 h-7 w-full" />
            <SnowCap inset={false} className="h-[7px]" />
          </div>
        )}
        {/* Nevada sobre toda la pantalla: fija, sin clics y por debajo de modales. */}
        {christmas && (
          <div aria-hidden className="pointer-events-none fixed inset-0 z-[5]">
            <SeasonLayer festive count={28} fall="105vh" className="season-layer--page" />
          </div>
        )}
        <NavigationTrailTracker />
        <Suspense fallback={<PageLoader />}>
          <Outlet />
        </Suspense>
        {/* Espacio al final para que el botón de Langostín no tape PDF, CSV ni la paginación. */}
        <div aria-hidden className="h-20 print:hidden" />
      </ITLayout>
      {/* Langostín de ayuda en todas las pantallas (se oculta donde ya hay chat). */}
      <LangostinAssistant />
      {toast && (
        <ITToast
          message={toast}
          type="info"
          position="top-right"
          duration={3000}
          onClose={() => setToast(null)}
        />
      )}
    </>
  );
}
