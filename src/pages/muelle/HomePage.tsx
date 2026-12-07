import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ITAlert,
  ITBadget,
  ITButton,
  ITCard,
  ITFlex,
  ITGrid,
  ITText,
} from "@axzydev/axzy_ui_system";
import {
  FaArrowRight,
  FaBook,
  FaBoxes,
  FaCalendarAlt,
  FaChevronRight,
  FaClock,
  FaCog,
  FaConciergeBell,
  FaDoorOpen,
  FaRegBell,
  FaRegCheckCircle,
  FaRegClock,
  FaShip,
  FaShoppingCart,
  FaTshirt,
  FaTicketAlt,
  FaUserTie,
  FaUtensils,
  FaFileInvoiceDollar,
} from "react-icons/fa";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { RootState } from "@app/store";
import { APP_SCREENS, isScreenVisible, type AppScreen } from "@entities/permission";
import { useCurrentRole, usePermissions } from "@entities/user";
import { muelleApi, type MuelleMe, type MuelleSummary } from "@entities/muelle";
import { AppPage } from "@shared/ui/app-page";
import { KpiTile } from "@shared/ui/kpi-tile";
import { PanelCard } from "@shared/ui/panel-card";
import { dyn } from "@shared/i18n/dyn";
import { formatLongDate } from "@shared/utils/dates";
import {
  MUELLE_PAGE_CLASS,
  MuelleStatusBadge,
  errorMessage,
  formatDate,
  formatDateTime,
  money,
} from "./shared";

interface AccessCard {
  id: string;
  label: string;
  path: string;
  icon: ReactNode;
  hint?: string;
}

/** Icono por módulo del menú (los grupos no traen icono propio en el catálogo). */
const MODULE_ICONS: Record<string, ReactNode> = {
  tasks: <FaTicketAlt size={15} />,
  inventory: <FaBoxes size={15} />,
  kitchen: <FaUtensils size={15} />,
  linen: <FaTshirt size={15} />,
  reception: <FaConciergeBell size={15} />,
  hr: <FaUserTie size={15} />,
  accessGroup: <FaDoorOpen size={15} />,
  settings: <FaCog size={15} />,
  schedules: <FaCalendarAlt size={15} />,
  overtime: <FaClock size={15} />,
  langostin: <FaCog size={15} />,
};

const MUELLE_ICONS = {
  announcements: <FaRegBell size={15} />,
  orders: <FaShoppingCart size={15} />,
  quotations: <FaFileInvoiceDollar size={15} />,
  manuals: <FaBook size={15} />,
};

/** Nombre del departamento sin acentos ni signos, para emparejar la "app" del área. */
const normalize = (value: string): string =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");

/**
 * Módulo principal por área, en orden de preferencia. Se usa la primera ruta
 * que exista y que la persona pueda ver; si no, cae a Mi tablero.
 */
const AREA_ROUTES: { match: RegExp; paths: string[] }[] = [
  { match: /RECEPCION/, paths: ["/reception"] },
  { match: /RECURSOSHUMANOS|RH/, paths: ["/hr"] },
  { match: /ALMACEN/, paths: ["/inventory"] },
  { match: /MANTENIMIENTO/, paths: ["/inventory"] },
  { match: /SISTEMAS/, paths: ["/tickets"] },
  { match: /^AB$|ALIMENTOS|RESTAURANTE/, paths: ["/kitchen", "/tickets"] },
  { match: /OPERACIONES|HOTEL/, paths: ["/linen", "/inventory", "/tickets"] },
  { match: /BODAS|RESERVACIONES|CALLCENTER/, paths: ["/reception", "/tickets"] },
  { match: /MARKETING|CABALLERIZAS|SPA/, paths: ["/dashboard"] },
  {
    match: /DIRECCION|ADMINISTRACION|CONTABILIDAD/,
    paths: ["/muelle/purchase-orders"],
  },
];

/** Hojas de una pantalla del menú, en orden, con su ruta. */
const leavesOf = (screen: AppScreen): AppScreen[] => {
  if (screen.children?.length) return screen.children.flatMap(leavesOf);
  return [screen];
};

function AccessTile({ card, onOpen }: { card: AccessCard; onOpen: () => void }) {
  const { t } = useTranslation("muelle");
  return (
    <ITCard onClick={onOpen} className="h-full cursor-pointer transition hover:-translate-y-0.5">
      <ITFlex align="center" gap={3}>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-slate-600">
          {card.icon}
        </span>
        <ITFlex direction="column" gap={0} className="min-w-0 flex-1">
          <ITText className="truncate text-[13px] font-bold text-slate-800">{card.label}</ITText>
          <ITText className="truncate text-[10px] text-slate-400">{card.hint ?? t("home.open")}</ITText>
        </ITFlex>
        <FaChevronRight size={9} className="shrink-0 text-slate-300" />
      </ITFlex>
    </ITCard>
  );
}

export default function MuelleHomePage() {
  const { t } = useTranslation(["muelle", "common"]);
  const { i18n } = useTranslation();
  const navigate = useNavigate();
  const user = useSelector((s: RootState) => s.auth.user);
  const permissions = usePermissions();
  const role = useCurrentRole();
  const tr = dyn(t);

  const [summary, setSummary] = useState<MuelleSummary | null>(null);
  const [me, setMe] = useState<MuelleMe | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    Promise.all([muelleApi.summary(), muelleApi.me()])
      .then(([summaryData, meData]) => {
        if (!alive) return;
        setSummary(summaryData);
        setMe(meData);
      })
      .catch((err) => alive && setError(errorMessage(err)))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  // Una tarjeta por módulo visible (Inventario, RH, Recepción, Tickets…). Se usa
  // la primera hoja visible del grupo como destino: el acceso lleva a su inicio.
  const moduleCards = useMemo<AccessCard[]>(() => {
    const cards: AccessCard[] = [];
    for (const screen of APP_SCREENS) {
      if (screen.id === "muelle" || screen.id === "langostin") continue;
      if (!isScreenVisible(permissions, screen, role ?? undefined)) continue;
      const target = leavesOf(screen).find(
        (leaf) => leaf.path && isScreenVisible(permissions, leaf, role ?? undefined)
      );
      if (!target?.path) continue;
      cards.push({
        id: screen.id,
        label: tr(`common:${screen.labelKey}`),
        path: target.path,
        icon: MODULE_ICONS[screen.id] ?? <FaCog size={15} />,
      });
    }
    return cards;
  }, [permissions, role, tr]);

  const hasDepartment = Boolean(me?.person.departmentId);

  const dashboardArea = useMemo<AccessCard>(
    () => ({
      id: "dashboard",
      label: t("home.dashboard"),
      path: "/dashboard",
      icon: <FaRegClock size={15} />,
      hint: t("home.yourAreaHint"),
    }),
    [t]
  );

  const ordersArea = useMemo<AccessCard>(
    () => ({
      id: "orders",
      label: tr("common:nav.muelleOrders"),
      path: "/muelle/purchase-orders",
      icon: MUELLE_ICONS.orders,
      hint: t("home.hintOrders"),
    }),
    [t, tr]
  );

  const area = useMemo<AccessCard | null>(() => {
    if (!hasDepartment) return null;
    const department = normalize(me?.person.departmentName ?? "");
    const match = department
      ? AREA_ROUTES.find((route) => route.match.test(department))
      : undefined;

    for (const path of match?.paths ?? []) {
      if (path === "/dashboard") return dashboardArea;
      if (path === "/muelle/purchase-orders") return ordersArea;
      const card = moduleCards.find(
        (candidate) => candidate.path === path || candidate.path.startsWith(path)
      );
      if (card) return card;
    }
    return moduleCards[0] ?? dashboardArea;
  }, [hasDepartment, me?.person.departmentName, moduleCards, dashboardArea, ordersArea]);

  const muelleCards: AccessCard[] = [
    {
      id: "muelleAnnouncements",
      label: tr("common:nav.muelleAnnouncements"),
      path: "/muelle/announcements",
      icon: MUELLE_ICONS.announcements,
      hint: t("home.hintAnnouncements"),
    },
    {
      id: "muelleOrders",
      label: tr("common:nav.muelleOrders"),
      path: "/muelle/purchase-orders",
      icon: MUELLE_ICONS.orders,
      hint: t("home.hintOrders"),
    },
    {
      id: "muelleQuotations",
      label: tr("common:nav.muelleQuotations"),
      path: "/muelle/quotations",
      icon: MUELLE_ICONS.quotations,
      hint: t("home.hintQuotations"),
    },
    {
      id: "muelleManuals",
      label: tr("common:nav.muelleManuals"),
      path: "/muelle/manuals",
      icon: MUELLE_ICONS.manuals,
      hint: t("home.hintManuals"),
    },
  ];

  const firstName = user?.name?.trim().split(/\s+/)[0] ?? "";
  const today = formatLongDate(new Date(), i18n.language);
  const dateLabel = today.charAt(0).toUpperCase() + today.slice(1);
  const counts = summary?.counts;
  const pending = summary?.toSign;
  const canRequest = me?.permissions.canRequest ?? false;
  const canPublish = me?.permissions.canPublishArea ?? false;

  return (
    <AppPage
      noPadding
      className={MUELLE_PAGE_CLASS}
      title={t("home.title")}
      description={t("home.subtitle")}
      icon={<FaShip size={20} />}
    >
      <ITFlex direction="column" gap={4}>
        {error && (
          <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
            {error}
          </ITAlert>
        )}

        {/* Encabezado: saludo + el módulo del área, en una sola tarjeta. */}
        <ITCard>
          <ITFlex justify="between" align="center" gap={4} wrap="wrap">
            <ITFlex direction="column" gap={1} className="min-w-0">
              <ITText className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">
                {t("home.eyebrow")}
              </ITText>
              <ITText className="text-[26px] font-extrabold leading-tight text-slate-900">
                {firstName ? t("home.greeting", { name: firstName }) : t("home.title")}
              </ITText>
              <ITText className="text-[12px] text-slate-500">
                {dateLabel}
                {me?.person.departmentName ? ` · ${me.person.departmentName}` : ""}
              </ITText>
            </ITFlex>

            <ITFlex
              align="center"
              gap={3}
              className="rounded-2xl bg-slate-50 px-4 py-3"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-slate-600 shadow-sm">
                {area?.icon ?? <FaRegClock size={15} />}
              </span>
              <ITFlex direction="column" gap={0} className="min-w-0">
                <ITText className="text-[9px] font-semibold uppercase tracking-wide text-slate-400">
                  {area ? t("home.yourArea") : t("home.noArea")}
                </ITText>
                <ITText className="text-[15px] font-bold text-slate-800">
                  {area?.label ?? t("home.dashboard")}
                </ITText>
              </ITFlex>
              <ITButton
                variant="filled"
                color="primary"
                size="sm"
                icon={<FaArrowRight size={10} />}
                label={area ? t("home.openArea", { area: area.label }) : t("home.dashboard")}
                onClick={() => navigate(area?.path ?? "/dashboard")}
              />
            </ITFlex>
          </ITFlex>
        </ITCard>

        {!loading && me && !canRequest && (
          <ITAlert variant="warning">{t("home.noDepartment")}</ITAlert>
        )}

        {/* Indicadores reales del resumen. */}
        <ITGrid container columns={12} spacing={3}>
          <ITGrid item xs={12} sm={4}>
            <KpiTile
              label={t("home.pendingTitle")}
              value={counts?.toSign ?? 0}
              tone={(counts?.toSign ?? 0) > 0 ? "amber" : "emerald"}
              icon={<FaRegClock size={12} />}
              hint={t("home.seeAll")}
              onClick={() => navigate("/muelle/purchase-orders?view=to_sign")}
            />
          </ITGrid>
          <ITGrid item xs={12} sm={4}>
            <KpiTile
              label={t("home.announcements")}
              value={counts?.announcements ?? 0}
              tone="sky"
              icon={<FaRegBell size={12} />}
              hint={t("home.seeAll")}
              onClick={() => navigate("/muelle/announcements")}
            />
          </ITGrid>
          <ITGrid item xs={12} sm={4}>
            <KpiTile
              label={t("home.myOrders")}
              value={counts?.myOrders ?? 0}
              tone="neutral"
              icon={<FaShoppingCart size={12} />}
              hint={t("home.seeAll")}
              onClick={() => navigate("/muelle/purchase-orders")}
            />
          </ITGrid>
        </ITGrid>

        <PanelCard title={t("home.quickAccess")} description={t("home.quickAccessHint")}>
          <ITGrid container columns={12} spacing={3}>
            {muelleCards.map((card) => (
              <ITGrid item xs={12} sm={6} lg={3} key={card.id}>
                <AccessTile card={card} onOpen={() => navigate(card.path)} />
              </ITGrid>
            ))}
            {moduleCards.map((card) => (
              <ITGrid item xs={12} sm={6} lg={3} key={card.id}>
                <AccessTile card={card} onOpen={() => navigate(card.path)} />
              </ITGrid>
            ))}
            <ITGrid item xs={12} sm={6} lg={3}>
              <AccessTile card={dashboardArea} onOpen={() => navigate(dashboardArea.path)} />
            </ITGrid>
            {me?.roles.isAdmin && (
              <ITGrid item xs={12} sm={6} lg={3}>
                <AccessTile
                  card={{
                    id: "muelleAdmin",
                    label: t("admin.title"),
                    path: "/muelle/admin",
                    icon: <FaCog size={15} />,
                    hint: t("admin.description"),
                  }}
                  onOpen={() => navigate("/muelle/admin")}
                />
              </ITGrid>
            )}
          </ITGrid>
        </PanelCard>

        <ITGrid container columns={12} spacing={4}>
          <ITGrid item xs={12} lg={7}>
            <PanelCard
              title={t("home.announcements")}
              icon={<FaRegBell size={14} />}
              actions={
                <ITButton
                  variant="outlined"
                  color="secondary"
                  size="sm"
                  label={t("home.seeAll")}
                  onClick={() => navigate("/muelle/announcements")}
                />
              }
            >
              {loading && <ITText className="text-[12px] text-slate-400">{t("common:actions.loading")}</ITText>}
              {!loading && (summary?.announcements.length ?? 0) === 0 && (
                <ITFlex direction="column" align="center" gap={2} className="py-6">
                  <FaRegBell size={22} className="text-slate-300" />
                  <ITText className="text-[12px] text-slate-400">{t("home.emptyAnnouncements")}</ITText>
                  {canPublish && (
                    <ITButton
                      variant="outlined"
                      color="primary"
                      size="sm"
                      label={t("announcements.new")}
                      onClick={() => navigate("/muelle/announcements")}
                    />
                  )}
                </ITFlex>
              )}
              <ITFlex direction="column" gap={3}>
                {summary?.announcements.map((announcement) => (
                  <ITFlex
                    key={announcement.id}
                    direction="column"
                    gap={1}
                    className="rounded-xl bg-slate-50/70 p-3"
                  >
                    <ITFlex align="center" gap={2} wrap="wrap">
                      <ITText className="text-[13px] font-bold text-slate-800">{announcement.title}</ITText>
                      {announcement.pinned && (
                        <ITBadget color="warning" size="sm">
                          {t("home.pinned")}
                        </ITBadget>
                      )}
                      <ITText className="text-[11px] text-slate-500">
                        {announcement.departmentName ?? t("home.allHotel")}
                      </ITText>
                    </ITFlex>
                    <ITText className="text-[12px] text-slate-600">{announcement.body}</ITText>
                    <ITText className="text-[10px] text-slate-400">
                      {announcement.authorName} · {formatDateTime(announcement.createdAt, i18n.language)}
                    </ITText>
                  </ITFlex>
                ))}
              </ITFlex>
            </PanelCard>
          </ITGrid>

          <ITGrid item xs={12} lg={5}>
            <ITFlex direction="column" gap={4}>
              <PanelCard
                title={t("home.pendingTitle")}
                actions={
                  <ITButton
                    variant="outlined"
                    color="secondary"
                    size="sm"
                    label={t("home.seeAll")}
                    onClick={() => navigate("/muelle/purchase-orders?view=to_sign")}
                  />
                }
              >
                {!pending || pending.count === 0 ? (
                  <ITFlex direction="column" align="center" gap={2} className="py-5">
                    <FaRegCheckCircle size={22} className="text-emerald-400" />
                    <ITText className="text-[12px] font-semibold text-slate-500">
                      {t("home.allClear")}
                    </ITText>
                    <ITText className="text-[11px] text-slate-400">{t("home.noPending")}</ITText>
                  </ITFlex>
                ) : (
                  <ITFlex direction="column" gap={2}>
                    <ITText className="text-[12px] font-semibold text-amber-700">
                      {pending.count === 1
                        ? t("home.pendingOne")
                        : t("home.pendingMany", { count: pending.count })}
                    </ITText>
                    {pending.items.map((order) => (
                      <ITButton
                        key={order.id}
                        variant="outlined"
                        color="secondary"
                        className="w-full justify-between"
                        label={`${order.folio} · ${order.firstProduct}`}
                        onClick={() => navigate(`/muelle/purchase-orders/${order.id}`)}
                      />
                    ))}
                  </ITFlex>
                )}
              </PanelCard>

              <PanelCard
                title={t("home.myOrders")}
                actions={
                  <ITButton
                    variant="outlined"
                    color="secondary"
                    size="sm"
                    label={t("home.seeAll")}
                    onClick={() => navigate("/muelle/purchase-orders")}
                  />
                }
              >
                {!summary || summary.myOrders.length === 0 ? (
                  <ITFlex direction="column" align="center" gap={2} className="py-5">
                    <FaShoppingCart size={22} className="text-slate-300" />
                    <ITText className="text-[12px] text-slate-400">{t("home.emptyOrders")}</ITText>
                    {canRequest && (
                      <ITButton
                        variant="outlined"
                        color="primary"
                        size="sm"
                        label={t("orders.new")}
                        onClick={() => navigate("/muelle/purchase-orders/new")}
                      />
                    )}
                  </ITFlex>
                ) : (
                  <ITFlex direction="column" gap={2}>
                    {summary.myOrders.map((order) => (
                      <ITFlex
                        key={order.id}
                        justify="between"
                        align="center"
                        gap={2}
                        className="rounded-xl bg-slate-50/70 px-3 py-2"
                      >
                        <ITFlex direction="column" gap={0}>
                          <ITText className="text-[12px] font-bold text-slate-800">{order.folio}</ITText>
                          <ITText className="text-[11px] text-slate-500">
                            {order.firstProduct} · {money(order.total, i18n.language)}
                          </ITText>
                          <ITText className="text-[10px] text-slate-400">
                            {formatDate(order.createdAt, i18n.language)}
                          </ITText>
                        </ITFlex>
                        <MuelleStatusBadge status={order.status} />
                      </ITFlex>
                    ))}
                  </ITFlex>
                )}
              </PanelCard>
            </ITFlex>
          </ITGrid>
        </ITGrid>
      </ITFlex>
    </AppPage>
  );
}
