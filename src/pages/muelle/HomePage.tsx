import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ITAlert, ITDialog } from "@axzydev/axzy_ui_system";
import {
  FaArrowRight,
  FaBook,
  FaBullhorn,
  FaCog,
  FaInbox,
  FaPen,
  FaRegCheckSquare,
  FaSearch,
  FaShoppingCart,
  FaSignInAlt,
  FaTh,
  FaTicketAlt,
} from "react-icons/fa";
import { useDispatch, useSelector } from "react-redux";
import { Navigate, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { AppDispatch, RootState } from "@app/store";
import { APP_SCREENS, isScreenVisible, type AppScreen } from "@entities/permission";
import { logout, useCurrentRole, usePermissions } from "@entities/user";
import { ticketsApi, type Ticket } from "@entities/ticket";
import {
  muelleApi,
  type MuelleAnnouncement,
  type MuelleManual,
  type MuelleMe,
  type MuelleSummary,
} from "@entities/muelle";
import { dyn } from "@shared/i18n/dyn";
import { blobatarDataUri } from "@shared/lib/blobatar";
import { isChristmasSeason, useSeason } from "@shared/lib/season";
import SeasonLayer from "@shared/ui/season-layer/SeasonLayer";
import { API_CONSTANTS } from "@shared/api/constants/API_CONSTANTS";
import {
  MuelleQuotationStatusBadge,
  MuelleStatusBadge,
  errorMessage,
  formatDate,
  money,
  AnnouncementImage,
} from "./shared";
import { MuelleFileViewer, type ViewerFile } from "./FileViewer";
import { HomeV3Panel } from "./HomeV3Panel";
import {
  ChristmasBanner,
  ChristmasGarland,
  ChristmasStar,
  ChristmasWave,
  HollyIcon,
  SnowCap,
} from "@shared/ui/christmas/ChristmasDecor";

/** Pastillas de color de los íconos de acceso en temporada (rojo, verde, dorado). */
const XMAS_PILLS = [
  "bg-[#fbe3df]! text-[#b0302b]!",
  "bg-[#e1f0e6]! text-[#2f7a4f]!",
  "bg-[#f8ecd0]! text-[#9a6a12]!",
];

/** Nombre del departamento sin acentos ni signos, para emparejar el módulo del área. */
const normalize = (value: string): string =>
  value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");

/** Módulo principal por área, en orden de preferencia ("Tu área" del portal). */
const AREA_ROUTES: { match: RegExp; paths: string[] }[] = [
  { match: /RECEPCION/, paths: ["/reception"] },
  { match: /RECURSOSHUMANOS|RH/, paths: ["/hr"] },
  { match: /ALMACEN/, paths: ["/inventory"] },
  { match: /MANTENIMIENTO/, paths: ["/inventory"] },
  { match: /SISTEMAS/, paths: ["/tickets"] },
  { match: /^AB$|ALIMENTOS|RESTAURANTE/, paths: ["/kitchen", "/tickets"] },
  { match: /OPERACIONES|HOTEL/, paths: ["/linen", "/inventory", "/tickets"] },
  { match: /BODAS|RESERVACIONES|CALLCENTER/, paths: ["/reception", "/tickets"] },
  { match: /DIRECCION|ADMINISTRACION|CONTABILIDAD/, paths: ["/muelle/purchase-orders"] },
];

const leavesOf = (screen: AppScreen): AppScreen[] =>
  screen.children?.length ? screen.children.flatMap(leavesOf) : [screen];

const greetingKey = (hour: number): string =>
  hour < 12 ? "home.goodMorning" : hour < 19 ? "home.goodAfternoon" : "home.goodEvening";

const matches = (query: string, ...values: (string | null | undefined)[]): boolean => {
  if (!query) return true;
  const needle = normalize(query);
  return values.some((value) => value && normalize(value).includes(needle));
};

/** Ancho del contenido del portal (barra, encabezado y secciones alineados). */
const CONTAINER = "mx-auto w-full max-w-[1200px] px-5 sm:px-8";

interface Tile {
  id: string;
  label: string;
  hint: string;
  icon: ReactNode;
  onOpen: () => void;
  badge?: number;
}

/** Marca del portal: icono oficial de Muelle (brand-kit/muelle). */
function MuelleMark() {
  return <img src="/brand/muelle/icon.svg" alt="" aria-hidden className="h-10 w-10 shrink-0 shadow-sm" />;
}

/** Tarjeta blanca sobre el encabezado de color (accesos del portal). */
function HeroTile({ tile, festive = false, index = 0 }: { tile: Tile; festive?: boolean; index?: number }) {
  return (
    <button
      type="button"
      onClick={tile.onOpen}
      className={`relative flex h-full w-full cursor-pointer flex-col items-start rounded-2xl p-5 text-left transition hover:-translate-y-0.5 ${
        festive
          ? "bg-[#fffdf8]! shadow-[0_8px_22px_rgba(0,0,0,0.18)]"
          : "bg-white! shadow-[0_6px_20px_-12px_rgba(0,0,0,0.45)] hover:shadow-[0_14px_30px_-14px_rgba(0,0,0,0.5)]"
      }`}
    >
      {festive && <SnowCap />}
      <span
        className={`mb-4 flex h-11 w-11 items-center justify-center rounded-xl ${
          festive ? XMAS_PILLS[index % XMAS_PILLS.length] : "bg-[#e6eef1]! text-[#244b5e]!"
        }`}
      >
        {tile.icon}
      </span>
      <span className="text-[16px] font-bold text-slate-900">{tile.label}</span>
      <span className="mt-1 text-[13px] text-slate-500">{tile.hint}</span>
      {tile.badge ? (
        <span className="absolute right-4 top-4 rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-bold text-amber-950">
          {tile.badge}
        </span>
      ) : null}
    </button>
  );
}

function SectionTitle({ id, title, action, onAction, festive = false }: { id?: string; title: string; action?: string; onAction?: () => void; festive?: boolean }) {
  return (
    <div id={id} className="mb-4 flex scroll-mt-6 items-end justify-between gap-3">
      <h2 className="flex items-center gap-2 font-serif text-[28px]! font-normal leading-none text-slate-900!">
        {festive && <HollyIcon />}
        {title}
      </h2>
      {action && (
        <button
          type="button"
          onClick={onAction}
          className="cursor-pointer text-[13px] font-semibold text-[#1f5a73]! hover:underline"
        >
          {action}
        </button>
      )}
    </div>
  );
}

function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border border-[#e7e3da]! bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] ${className}`}>
      {children}
    </div>
  );
}

/** Tarjeta de un aviso: toda ella (o «Leer completo») abre el aviso entero. */
function AnnouncementCard({ row, onOpen }: { row: MuelleAnnouncement; onOpen: () => void }) {
  const { t, i18n } = useTranslation("muelle");
  return (
    <Card className={`relative flex h-full flex-col gap-2 ${row.pinned ? "border-t-[3px] border-t-[#8c2f2b]!" : ""}`}>
      <span
        className={`text-[11px] font-bold uppercase tracking-[0.08em] ${row.pinned ? "text-[#8c2f2b]" : "text-[#1f5a73]"}`}
      >
        {row.pinned && `${t("home.important")} · `}
        {row.departmentName ?? t("home.allHotel")}
      </span>
      <span className="text-[17px] font-bold leading-snug text-slate-900">{row.title}</span>
      {row.image && <AnnouncementImage image={row.image} title={row.title} maxHeightClass="max-h-56" />}
      <span className="line-clamp-3 whitespace-pre-line text-[14px] leading-relaxed text-slate-600">{row.body}</span>
      {/* El botón cubre la tarjeta (`after:inset-0`): un solo control, también con teclado. */}
      <button
        type="button"
        onClick={onOpen}
        aria-label={`${t("home.readMore")}: ${row.title}`}
        className="mt-auto flex min-h-11 cursor-pointer items-center self-start bg-transparent! p-0! text-[14px] font-bold text-[#1f5a73]! after:absolute after:inset-0 after:rounded-2xl hover:underline"
      >
        {t("home.readMore")}
      </button>
      <span className="text-[11px] text-slate-400">
        {row.authorName} · {formatDate(row.createdAt, i18n.language)}
      </span>
    </Card>
  );
}

/** Aviso completo desde Inicio: texto con sus saltos de línea e imagen. */
function AnnouncementDialog({ row, onClose }: { row: MuelleAnnouncement | null; onClose: () => void }) {
  const { t, i18n } = useTranslation("muelle");
  return (
    <ITDialog isOpen={row !== null} onClose={onClose} title={row?.title ?? ""} className="max-w-2xl">
      {row && (
        <div className="flex flex-col gap-4">
          <span className="text-[14px] text-slate-500">
            {row.departmentName ?? t("home.allHotel")} · {row.authorName} · {formatDate(row.createdAt, i18n.language)}
          </span>
          {row.image && <AnnouncementImage image={row.image} title={row.title} />}
          <p className="whitespace-pre-wrap break-words text-[16px] leading-relaxed text-slate-700">{row.body}</p>
        </div>
      )}
    </ITDialog>
  );
}

function ManualList({
  label,
  detail,
  tone,
  rows,
  empty,
  onOpen,
}: {
  label: string;
  detail: string;
  tone: "primary" | "sand";
  rows: MuelleManual[];
  empty: string;
  onOpen: (row: MuelleManual) => void;
}) {
  const { t } = useTranslation("muelle");
  const tr = dyn(t);
  const pill = tone === "primary" ? "bg-[#1f4b5f]! text-white" : "bg-[#f6e3cf] text-[#7a4a1d]";
  return (
    <Card className="flex h-full flex-col gap-3">
      <div className="flex items-center gap-2">
        <span className={`rounded-full px-3 py-1 text-[11px] font-bold ${pill}`}>{label}</span>
        <span className="text-[12px] text-slate-500">{detail}</span>
      </div>
      {rows.length === 0 && <span className="text-[13px] text-slate-400">{empty}</span>}
      {rows.map((row) => (
        <button
          key={row.id}
          type="button"
          onClick={() => onOpen(row)}
          className="flex cursor-pointer items-center gap-3 rounded-xl bg-[#f6f4ef]! p-3 text-left transition hover:bg-[#efece4]!"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-[10px] font-bold text-slate-500 shadow-sm">
            {(row.fileName.split(".").pop() ?? "PDF").toUpperCase().slice(0, 4)}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[14px] font-bold text-slate-800">{row.title}</span>
            <span className="block truncate text-[12px] text-slate-500">
              {tr(`kind.${row.kind}`)}
              {row.departmentName ? ` · ${row.departmentName}` : ""}
            </span>
          </span>
        </button>
      ))}
    </Card>
  );
}

function SideCard({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <Card>
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-[16px] font-bold text-slate-900">{title}</span>
        {action}
      </div>
      {children}
    </Card>
  );
}

const TICKET_TONE: Record<Ticket["status"], string> = {
  OPEN: "bg-amber-100 text-amber-800",
  IN_PROGRESS: "bg-[#e3edf2] text-[#1f5a73]",
  CLOSED: "bg-emerald-100 text-emerald-800",
};

/**
 * Portal de Muelle: la página principal de la intranet. Sin sesión muestra los
 * avisos y manuales para todo el hotel; con sesión agrega lo de la persona
 * (compras de su área, cotizaciones, tickets y accesos según sus roles).
 */
export default function MuelleHomePage() {
  const { t, i18n } = useTranslation(["muelle", "common", "tickets"]);
  const christmas = isChristmasSeason(useSeason());
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  const { token, user } = useSelector((s: RootState) => s.auth);
  const permissions = usePermissions();
  const role = useCurrentRole();
  const tr = dyn(t);
  const signedIn = Boolean(token);

  const [summary, setSummary] = useState<MuelleSummary | null>(null);
  const [me, setMe] = useState<MuelleMe | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [openAnnouncement, setOpenAnnouncement] = useState<MuelleAnnouncement | null>(null);
  const [guest, setGuest] = useState<{ announcements: MuelleAnnouncement[]; manuals: MuelleManual[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [viewing, setViewing] = useState<ViewerFile | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    const load = signedIn
      ? Promise.all([
          muelleApi.summary(),
          muelleApi.me(),
          ticketsApi.list().catch(() => ({ data: [] as Ticket[], total: 0 })),
        ]).then(([summaryData, meData, ticketData]) => {
          if (!alive) return;
          setSummary(summaryData);
          setMe(meData);
          setTickets(ticketData.data);
        })
      : muelleApi.publicPortal().then((data) => {
          if (alive) setGuest(data);
        });
    load
      .catch((err) => alive && setError(errorMessage(err)))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [signedIn]);

  // "Tu área": el módulo principal del departamento que la persona puede ver.
  const areaShortcut = useMemo(() => {
    const department = normalize(me?.person.departmentName ?? "");
    const match = department ? AREA_ROUTES.find((route) => route.match.test(department)) : undefined;
    for (const path of match?.paths ?? []) {
      if (path.startsWith("/muelle")) return path;
      for (const screen of APP_SCREENS) {
        if (!isScreenVisible(permissions, screen, role ?? undefined)) continue;
        const hit = leavesOf(screen).find(
          (leaf) => leaf.path?.startsWith(path) && isScreenVisible(permissions, leaf, role ?? undefined)
        );
        if (hit?.path) return hit.path;
      }
    }
    return null;
  }, [me?.person.departmentName, permissions, role]);

  const perms = me?.permissions;
  const area = summary?.area ?? null;
  const departmentName = me?.person.departmentName ?? null;
  const displayName = user?.name ?? me?.person.name ?? "";
  const firstName = displayName.trim().split(/\s+/)[0] ?? "";

  const roleLabel = useMemo(() => {
    if (!me) return "";
    const dept = departmentName ?? "";
    if (me.roles.isDirection) return t("home.roles.direction");
    if (me.roles.isManager) return t("home.roles.manager", { area: dept });
    if (me.roles.isPurchasing) return t("home.roles.purchasing");
    if (me.roles.isHead) return t("home.roles.head", { area: dept });
    return dept || t("home.noDepartment");
  }, [me, departmentName, t]);

  const announcements = (signedIn ? summary?.announcements : guest?.announcements) ?? [];
  const publicManuals = (signedIn ? summary?.manuals.public : guest?.manuals) ?? [];
  const areaManuals = summary?.manuals.area ?? [];
  const shownAnnouncements = announcements.filter((row) => matches(query, row.title, row.body, row.departmentName));
  const shownPublic = publicManuals.filter((row) => matches(query, row.title, row.description, row.departmentName));
  const shownArea = areaManuals.filter((row) => matches(query, row.title, row.description));
  const mine = tickets.filter((ticket) => ticket.createdById === user?.id);
  const myTickets = mine.slice(0, 3);
  const openTickets = mine.filter((ticket) => ticket.status !== "CLOSED").length;
  const myOrders = (summary?.myOrders ?? []).slice(0, 3);

  // Contraseña provisional: el cambio obligatorio vive en la zona privada.
  if (signedIn && user?.mustChangePassword) return <Navigate to="/dashboard" replace />;

  const goLogin = () => navigate("/login");
  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  const requireLogin = (path: string) => () => (signedIn ? navigate(path) : goLogin());
  // Sin sesión solo se ven los manuales "para todos" (ruta pública).
  const openManual = (row: MuelleManual) =>
    setViewing({
      title: row.title,
      fileName: row.fileName,
      load: () => (signedIn ? muelleApi.manualFile(row.id) : muelleApi.publicManualFile(row.id)),
    });

  const tiles: Tile[] = [
    {
      id: "announcements",
      label: t("home.tiles.announcements"),
      hint: summary?.counts.announcementsThisWeek
        ? t("home.tiles.newThisWeek", { count: summary.counts.announcementsThisWeek })
        : t("home.tiles.announcementsHint"),
      icon: <FaBullhorn size={16} />,
      onOpen: signedIn ? () => navigate("/muelle/announcements") : () => scrollTo("portal-announcements"),
    },
    {
      id: "manuals",
      label: t("home.tiles.manuals"),
      hint: t("home.tiles.manualsHint"),
      icon: <FaBook size={16} />,
      onOpen: signedIn ? () => navigate("/muelle/manuals") : () => scrollTo("portal-manuals"),
    },
    {
      id: "tickets",
      label: t("home.tiles.tickets"),
      hint: !signedIn
        ? t("home.signInToSee")
        : openTickets > 0
          ? t("home.tiles.ticketsOpen", { count: openTickets })
          : t("home.tiles.ticketsHint"),
      icon: <FaRegCheckSquare size={16} />,
      onOpen: requireLogin("/tickets"),
    },
  ];
  if (perms?.canCreateOrder) {
    tiles.push({
      id: "newOrder",
      label: t("home.tiles.newOrder"),
      hint: t("home.tiles.newOrderHint"),
      icon: <FaShoppingCart size={16} />,
      onOpen: () => navigate("/muelle/purchase-orders/new"),
    });
  }
  if (perms?.canAttendQuotation) {
    tiles.push({
      id: "toAttend",
      label: t("home.tiles.toAttend"),
      hint: t("home.tiles.toAttendHint"),
      icon: <FaInbox size={16} />,
      onOpen: () => navigate("/muelle/quotations?view=to_attend"),
      badge: summary?.counts.toAttendQuotations ?? 0,
    });
  }
  if (perms?.canPublishArea) {
    tiles.push({
      id: "publish",
      label: t("home.tiles.publish"),
      hint: perms.canPublishAll ? t("home.tiles.publishHintAll") : t("home.tiles.publishHint"),
      icon: <FaPen size={15} />,
      onOpen: () => navigate("/muelle/announcements?new=1"),
    });
  }
  if (perms?.canManage) {
    tiles.push({
      id: "config",
      label: t("home.tiles.config"),
      hint: t("home.tiles.configHint"),
      icon: <FaCog size={16} />,
      onOpen: () => navigate("/muelle/admin"),
    });
  }

  const kpis = area
    ? [
        { value: area.toSign, label: t("home.toSign"), alert: area.toSign > 0, path: "/muelle/purchase-orders?view=to_sign" },
        { value: area.inProcess, label: t("home.inProcess"), alert: false, path: "/muelle/purchase-orders?view=all" },
        { value: area.quotations, label: t("home.quotations"), alert: false, path: "/muelle/quotations?view=all" },
      ]
    : [];

  const avatar = user?.photoUrl
    ? `${API_CONSTANTS.BASE_URL}${user.photoUrl}`
    : blobatarDataUri(displayName || user?.username || "?");

  const handleLogout = () => {
    setMenuOpen(false);
    dispatch(logout());
    setSummary(null);
    setMe(null);
    setTickets([]);
  };

  const greeting = christmas
    ? signedIn && firstName
      ? t("home.christmas.greeting", { name: firstName })
      : t("home.christmas.greetingGuest")
    : signedIn && firstName
      ? `${tr(greetingKey(new Date().getHours()))}, ${firstName}`
      : t("home.welcome");

  return (
    <div className={`min-h-screen pb-16 ${christmas ? "bg-[#f5f1ea]" : "bg-[#f4f2ed]"}`}>
      {/* En temporada, barra y encabezado comparten el fondo, la nieve, la guirnalda y la onda. */}
      <div className={christmas ? "relative overflow-hidden bg-[#173a44]" : "contents"}>
      {christmas && <SeasonLayer festive count={22} />}
      {/* Barra del portal: marca, búsqueda y sesión. */}
      <header className={christmas ? "relative" : "bg-[#173f52]"}>
        <div className={`${CONTAINER} flex flex-wrap items-center gap-x-6 gap-y-3 py-4`}>
          <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} className="flex cursor-pointer items-center gap-3 text-left">
            <MuelleMark />
            <span>
              <span className="block text-[22px] font-bold leading-none text-white">Muelle</span>
              <span className="mt-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-white/70">
                {t("home.brandTagline")}
              </span>
            </span>
          </button>

          <label className="order-3 flex w-full min-w-0 items-center gap-3 rounded-xl bg-white/10! px-4 py-2.5 text-white/60 ring-1 ring-white/10 focus-within:ring-white/40 md:order-none md:w-auto md:flex-1">
            <FaSearch size={13} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("home.searchPlaceholder")}
              aria-label={t("home.searchPlaceholder")}
              className="w-full bg-transparent text-[14px] text-white outline-none placeholder:text-white/50"
            />
          </label>

          <div className="ml-auto flex items-center gap-2">
            {signedIn ? (
              <>
                <button
                  type="button"
                  onClick={() => navigate("/dashboard")}
                  className="flex cursor-pointer items-center gap-2 rounded-full bg-[#f3e2c7]! px-4 py-2 text-[13px] font-bold text-[#5b3a12]! transition hover:bg-[#f7ead5]!"
                >
                  <FaTh size={11} /> {t("home.openSystem")}
                </button>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setMenuOpen((open) => !open)}
                    aria-label={t("common:nav.accountMenu", { name: displayName })}
                    aria-expanded={menuOpen}
                    className="flex cursor-pointer items-center gap-2 rounded-full p-0.5 ring-2 ring-white/20 transition hover:ring-white/50"
                  >
                    <img src={avatar} alt="" className="h-9 w-9 rounded-full bg-white object-cover" />
                  </button>
                  {menuOpen && (
                    <div className="absolute right-0 z-20 mt-2 w-56 overflow-hidden rounded-xl border border-slate-200! bg-white py-1 shadow-xl">
                      <div className="border-b border-slate-100! px-4 py-2.5">
                        <span className="block truncate text-[13px] font-bold text-slate-800">{displayName}</span>
                        <span className="block truncate text-[11px] text-slate-500">{user?.username}</span>
                      </div>
                      <button type="button" onClick={() => navigate("/notifications")} className="block w-full cursor-pointer px-4 py-2 text-left text-[13px] text-slate-700! hover:bg-slate-50!">
                        {t("common:nav.notifications")}
                      </button>
                      <button type="button" onClick={handleLogout} className="block w-full cursor-pointer px-4 py-2 text-left text-[13px] text-rose-700! hover:bg-rose-50!">
                        {t("common:nav.logout")}
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <button
                type="button"
                onClick={goLogin}
                className="flex cursor-pointer items-center gap-2 rounded-full bg-[#f3e2c7]! px-5 py-2.5 text-[13px] font-bold text-[#5b3a12]! transition hover:bg-[#f7ead5]!"
              >
                <FaSignInAlt size={12} /> {t("home.signIn")}
              </button>
            )}
          </div>
        </div>
      </header>
      {/* Guirnalda en el flujo, bajo la barra (que puede envolver): nunca tapa texto. */}
      {christmas && <ChristmasGarland className="block h-[50px] w-full" />}

      {/* Encabezado de color: saludo, rol y accesos. */}
      <section className={`relative overflow-hidden ${christmas ? "" : "bg-[linear-gradient(180deg,#23495d,#1f4357)]"}`}>
        <div className={`${CONTAINER} relative pb-10 ${christmas ? "pt-3" : "pt-12"}`}>
          <div className="mb-8 flex flex-wrap items-end justify-between gap-5">
            <div className="min-w-0">
              {christmas && (
                <p className="mb-1 flex items-center gap-2 text-[12px] font-bold tracking-[0.14em] text-[#f2c14e]">
                  <ChristmasStar />
                  {t("home.christmas.eyebrow")}
                </p>
              )}
              <h1 className="font-serif text-[34px]! font-normal leading-[1.1] text-white! sm:text-[46px]!">{greeting}</h1>
              <p className="mt-2 text-[16px] text-white/80">
                {signedIn && roleLabel ? `${roleLabel} · ` : ""}
                {signedIn ? t("home.subtitle") : t("home.guestSubtitle")}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {areaShortcut && (
                <button
                  type="button"
                  onClick={() => navigate(areaShortcut)}
                  className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/35! px-5 py-3 text-[14px] font-semibold text-white! transition hover:bg-white/10!"
                >
                  {t("home.yourArea")} <FaArrowRight size={11} />
                </button>
              )}
              <button
                type="button"
                onClick={requireLogin("/tickets")}
                className="flex cursor-pointer items-center gap-2.5 rounded-xl bg-white! px-5 py-3 text-[14px] font-bold text-[#173f52]! shadow-sm transition hover:shadow-md"
              >
                <FaTicketAlt size={14} /> {t("home.raiseTicket")}
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 sm:gap-4">
            {tiles.map((tile) => (
              <div key={tile.id} className="min-w-0 grow basis-[calc(50%-8px)] md:basis-[220px]">
                <HeroTile tile={tile} festive={christmas} index={tiles.indexOf(tile)} />
              </div>
            ))}
          </div>
        </div>
      </section>
      {christmas && <ChristmasWave />}
      </div>

      {christmas && (
        <div className={`${CONTAINER} mt-6`}>
          <ChristmasBanner title={t("home.christmas.bannerTitle")} message={t("home.christmas.bannerMessage")} />
        </div>
      )}

      <main className={`${CONTAINER} pt-10`}>
        {error && (
          <ITAlert variant="error" dismissible onDismiss={() => setError(null)} className="mb-6">
            {error}
          </ITAlert>
        )}
        {!loading && me && !me.person.departmentId && (
          <ITAlert variant="warning" className="mb-6">
            {t("home.noDepartmentHint")}
          </ITAlert>
        )}

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0">
            <SectionTitle
              id="portal-announcements"
              festive={christmas}
              title={t("home.announcementsTitle")}
              action={signedIn ? t("home.seeAll") : undefined}
              onAction={() => navigate("/muelle/announcements")}
            />
            {loading && <span className="text-[13px] text-slate-400">{t("common:actions.loading")}</span>}
            {!loading && shownAnnouncements.length === 0 && (
              <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-[13px] text-slate-400">
                {query ? t("home.noResults") : t("home.emptyAnnouncements")}
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              {shownAnnouncements.map((row) => (
                <AnnouncementCard key={row.id} row={row} onOpen={() => setOpenAnnouncement(row)} />
              ))}
            </div>

            <div className="mt-12">
              <SectionTitle
                id="portal-manuals"
                festive={christmas}
                title={t("home.manualsTitle")}
                action={signedIn ? t("home.library") : undefined}
                onAction={() => navigate("/muelle/manuals")}
              />
              <div className={`grid gap-4 ${signedIn ? "sm:grid-cols-2" : ""}`}>
                <ManualList
                  label={t("home.forEveryone")}
                  detail={t("home.publicDetail")}
                  tone="primary"
                  rows={shownPublic}
                  empty={query ? t("home.noResults") : t("home.noManuals")}
                  onOpen={openManual}
                />
                {signedIn && (
                  <ManualList
                    label={t("home.fromYourAreaEmpty")}
                    detail={departmentName ? t("home.onlyArea", { area: departmentName }) : t("home.noDepartment")}
                    tone="sand"
                    rows={shownArea}
                    empty={departmentName ? (query ? t("home.noResults") : t("home.noManuals")) : t("home.noDepartmentHint")}
                    onOpen={openManual}
                  />
                )}
              </div>
            </div>
          </div>

          <aside className="flex flex-col gap-4 lg:pt-[52px]">
            {!signedIn && (
              <div className="rounded-2xl bg-[linear-gradient(160deg,#23495d,#163a4b)] p-6 text-white shadow-sm">
                <span className="block text-[18px] font-bold">{t("home.guestCardTitle")}</span>
                <p className="mt-2 text-[14px] leading-relaxed text-white/80">{t("home.guestCardHint")}</p>
                <ul className="mt-4 space-y-2 text-[13px] text-white/90">
                  {(["guestPerk1", "guestPerk2", "guestPerk3"] as const).map((key) => (
                    <li key={key} className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#f3e2c7]!" /> {t(`home.${key}`)}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={goLogin}
                  className="mt-5 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#f3e2c7]! py-3 text-[14px] font-bold text-[#5b3a12]! transition hover:bg-[#f7ead5]!"
                >
                  <FaSignInAlt size={12} /> {t("home.signIn")}
                </button>
              </div>
            )}

            {area && (
              <div
                className={`relative overflow-hidden rounded-2xl p-5 text-white shadow-sm ${
                  christmas ? "bg-[#1f4a3f]" : "bg-[linear-gradient(160deg,#23495d,#163a4b)]"
                }`}
              >
                {christmas && <SnowCap inset={false} />}
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-[16px] font-bold">{t("home.areaPurchases")}</span>
                  <span className={`text-[10px] font-bold uppercase tracking-wider ${christmas ? "text-[#f2c14e]" : "text-[#f3e2c7]"}`}>
                    {t("home.headsAndManagers")}
                  </span>
                </div>
                <div className="mb-3 grid grid-cols-3 gap-2">
                  {kpis.map((kpi) => (
                    <button
                      key={kpi.label}
                      type="button"
                      onClick={() => navigate(kpi.path)}
                      className={`cursor-pointer rounded-xl p-3 text-left text-white! transition hover:bg-white/15! ${
                        kpi.alert ? "bg-amber-300/25! ring-1 ring-amber-300/60" : "bg-white/10!"
                      }`}
                    >
                      <span className="block text-[24px] font-bold leading-none">{kpi.value}</span>
                      <span className="mt-1 block text-[11px] text-white/75">{kpi.label}</span>
                    </button>
                  ))}
                </div>
                {area.items.length === 0 && (
                  <span className="block py-2 text-[13px] text-white/70">{t("home.noAreaOrders")}</span>
                )}
                {area.items.map((order) => (
                  <button
                    key={order.id}
                    type="button"
                    onClick={() => navigate(`/muelle/purchase-orders/${order.id}`)}
                    className="flex w-full cursor-pointer items-center justify-between gap-2 border-t border-white/15! py-2.5 text-left text-white!"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-semibold">
                        {order.folio} · {order.firstProduct}
                      </span>
                      <span className="block text-[11px] text-white/65">{money(order.total, i18n.language)}</span>
                    </span>
                    {order.myTurn ? (
                      <span className="shrink-0 rounded-full bg-[#f3e2c7]! px-2 py-0.5 text-[10px] font-bold text-[#5b3a12]">
                        {t("home.yourSignature")}
                      </span>
                    ) : (
                      <span className="shrink-0">
                        <MuelleStatusBadge status={order.status} />
                      </span>
                    )}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => navigate("/muelle/purchase-orders/new")}
                  className={`mt-2 w-full cursor-pointer rounded-xl py-2.5 text-[13px] font-bold text-[#5b3a12]! transition ${
                    christmas ? "bg-[#f2c14e]! hover:bg-[#f5cd6c]!" : "bg-[#f3e2c7]! hover:bg-[#f7ead5]!"
                  }`}
                >
                  + {t("home.tiles.newOrder")}
                </button>
              </div>
            )}

            {myOrders.length > 0 && (
              <SideCard
                title={t("home.myOrders")}
                action={
                  <button
                    type="button"
                    onClick={() => navigate("/muelle/purchase-orders")}
                    className="flex cursor-pointer items-center gap-1 text-[13px] font-semibold text-[#1f5a73]! hover:underline"
                  >
                    {t("home.seeAll")} <FaArrowRight size={9} />
                  </button>
                }
              >
                {myOrders.map((order) => (
                  <button
                    key={order.id}
                    type="button"
                    onClick={() => navigate(`/muelle/purchase-orders/${order.id}`)}
                    className="flex w-full cursor-pointer items-center justify-between gap-2 border-t border-slate-100! py-2.5 text-left first:border-t-0"
                  >
                    <span className="min-w-0 truncate text-[13px] text-slate-700">
                      <span className="font-semibold text-slate-900">{order.folio}</span> · {order.firstProduct}
                    </span>
                    <MuelleStatusBadge status={order.status} />
                  </button>
                ))}
              </SideCard>
            )}

            {signedIn && me && (
              <HomeV3Panel
                roles={{
                  isPurchasing: me.roles.isPurchasing,
                  isDirection: me.roles.isDirection,
                  isHead: me.roles.isHead,
                  isManager: me.roles.isManager,
                  isAdmin: me.roles.isAdmin,
                  isFeedbackReviewer: me.roles.isFeedbackReviewer,
                }}
              />
            )}

            {signedIn && (
              <SideCard
                title={t("home.myTickets")}
                action={
                  <button
                    type="button"
                    onClick={() => navigate("/tickets")}
                    className="flex cursor-pointer items-center gap-1 text-[13px] font-semibold text-[#1f5a73]! hover:underline"
                  >
                    {t("home.open")} <FaArrowRight size={9} />
                  </button>
                }
              >
                {myTickets.length === 0 && <span className="text-[13px] text-slate-500">{t("home.noTickets")}</span>}
                {myTickets.map((ticket) => (
                  <button
                    key={ticket.id}
                    type="button"
                    onClick={() => navigate(`/tickets/${ticket.id}`)}
                    className="flex w-full cursor-pointer items-center justify-between gap-2 border-t border-slate-100! py-2.5 text-left first:border-t-0"
                  >
                    <span className="min-w-0 truncate text-[13px] text-slate-700">{ticket.title}</span>
                    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${TICKET_TONE[ticket.status]}`}>
                      {t(`tickets:statusLabels.${ticket.status}`)}
                    </span>
                  </button>
                ))}
              </SideCard>
            )}

            {perms?.canRequestQuotation && (
              <SideCard
                title={t("home.myQuotations")}
                action={null}
              >
                {(summary?.myQuotations.length ?? 0) === 0 && (
                  <span className="text-[13px] text-slate-400">{t("home.noQuotations")}</span>
                )}
                {summary?.myQuotations.map((quotation) => (
                  <button
                    key={quotation.id}
                    type="button"
                    onClick={() => navigate(`/muelle/quotations/${quotation.id}`)}
                    className="flex w-full cursor-pointer items-center justify-between gap-2 border-t border-slate-100! py-2.5 text-left first:border-t-0"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-bold text-slate-800">{quotation.product}
                        {quotation.itemsCount > 1 ? ` +${quotation.itemsCount - 1}` : ""}
                      </span>
                      <span className="block text-[11px] text-slate-500">
                        {quotation.folio} · {t("quotations.optionsCount", { count: quotation.options.length })}
                      </span>
                    </span>
                    <MuelleQuotationStatusBadge status={quotation.status} />
                  </button>
                ))}
              </SideCard>
            )}

            {me && !perms?.canCreateOrder && (
              <SideCard title={t("home.needToBuy")}>
                <p className="text-[13px] leading-relaxed text-slate-600">{t("home.needToBuyHint")}</p>
              </SideCard>
            )}
          </aside>
        </div>
      </main>
      <AnnouncementDialog row={openAnnouncement} onClose={() => setOpenAnnouncement(null)} />
      <MuelleFileViewer file={viewing} onClose={() => setViewing(null)} />
    </div>
  );
}
