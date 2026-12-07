import { useEffect, useMemo, useState } from "react";
import {
  ITAlert,
  ITButton,
  ITCard,
  ITFlex,
  ITGrid,
  ITText,
} from "@axzydev/axzy_ui_system";
import { FaArrowRight, FaRegBell, FaShip } from "react-icons/fa";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { RootState } from "@app/store";
import { APP_SCREENS, isScreenVisible, type AppScreen } from "@entities/permission";
import { useCurrentRole, usePermissions } from "@entities/user";
import { muelleApi, type MuelleMe, type MuelleSummary } from "@entities/muelle";
import { AppPage } from "@shared/ui/app-page";
import { PanelCard } from "@shared/ui/panel-card";
import { dyn } from "@shared/i18n/dyn";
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
}

/** Nombre del departamento sin acentos ni signos, para emparejar la "app" del área. */
const normalize = (value: string): string =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");

/** Módulo principal por área. Solo se usa si la persona tiene ese permiso. */
const AREA_ROUTES: { match: RegExp; path: string }[] = [
  { match: /RECEPCION/, path: "/reception" },
  { match: /RECURSOSHUMANOS|RH/, path: "/hr" },
  { match: /ALMACEN/, path: "/inventory" },
  { match: /MANTENIMIENTO/, path: "/inventory" },
  { match: /SISTEMAS/, path: "/tickets" },
  { match: /AYB|ALIMENTOS|RESTAURANTE/, path: "/kitchen" },
  { match: /DIRECCION|ADMINISTRACION|CONTABILIDAD/, path: "/muelle/purchase-orders" },
];

/** Hojas de una pantalla del menú, en orden, con su ruta. */
const leavesOf = (screen: AppScreen): AppScreen[] => {
  if (screen.children?.length) return screen.children.flatMap(leavesOf);
  return [screen];
};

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
  // la primera hoja visible del grupo como destino, así el acceso lleva a su
  // pantalla de inicio y no a una subpantalla cualquiera.
  const moduleCards = useMemo<AccessCard[]>(() => {
    const cards: AccessCard[] = [];
    for (const screen of APP_SCREENS) {
      if (screen.id === "muelle" || screen.id === "langostin") continue;
      if (!isScreenVisible(permissions, screen, role ?? undefined)) continue;
      const target = leavesOf(screen).find(
        (leaf) => leaf.path && isScreenVisible(permissions, leaf, role ?? undefined)
      );
      if (!target?.path) continue;
      cards.push({ id: screen.id, label: tr(`common:${screen.labelKey}`), path: target.path });
    }
    return cards;
  }, [permissions, role, tr]);

  const area = useMemo<AccessCard | null>(() => {
    const department = normalize(me?.person.departmentName ?? "");
    if (department) {
      const match = AREA_ROUTES.find((route) => route.match.test(department));
      if (match) {
        const card = moduleCards.find(
          (candidate) => candidate.path === match.path || candidate.path.startsWith(match.path)
        );
        if (card) return card;
      }
    }
    return moduleCards[0] ?? null;
  }, [me?.person.departmentName, moduleCards]);

  const muelleCards: AccessCard[] = [
    { id: "muelleAnnouncements", label: tr("common:nav.muelleAnnouncements"), path: "/muelle/announcements" },
    { id: "muelleOrders", label: tr("common:nav.muelleOrders"), path: "/muelle/purchase-orders" },
    { id: "muelleManuals", label: tr("common:nav.muelleManuals"), path: "/muelle/manuals" },
  ];

  const firstName = user?.name?.trim().split(/\s+/)[0] ?? "";
  const pending = summary?.toSign;

  return (
    <AppPage
      noPadding
      className={MUELLE_PAGE_CLASS}
      title={firstName ? t("home.greeting", { name: firstName }) : t("home.title")}
      description={`${t("home.subtitle")}${me?.person.departmentName ? ` · ${me.person.departmentName}` : ""}`}
      icon={<FaShip size={20} />}
    >
      <ITFlex direction="column" gap={4}>
        {error && (
          <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
            {error}
          </ITAlert>
        )}

        {!loading && !me?.permissions.canRequest && (
          <ITAlert variant="warning">{t("home.noDepartment")}</ITAlert>
        )}

        {/* Tu área: la app que le toca a esta persona, primero y en grande. */}
        {area && (
          <ITCard>
            <ITFlex justify="between" align="center" gap={3} wrap="wrap">
              <ITFlex direction="column" gap={1}>
                <ITText className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  {t("home.yourArea")}
                </ITText>
                <ITText className="text-[20px] font-bold text-slate-800">{area.label}</ITText>
                <ITText className="text-[12px] text-slate-500">{t("home.yourAreaHint")}</ITText>
              </ITFlex>
              <ITButton
                variant="filled"
                color="primary"
                icon={<FaArrowRight size={12} />}
                label={t("home.openArea", { area: area.label })}
                onClick={() => navigate(area.path)}
              />
            </ITFlex>
          </ITCard>
        )}

        <PanelCard title={t("home.quickAccess")} description={t("home.quickAccessHint")}>
          <ITGrid container columns={12} spacing={3}>
            {muelleCards.map((card) => (
              <ITGrid item xs={12} sm={6} md={3} key={card.id}>
                <ITButton
                  variant="outlined"
                  color="primary"
                  className="w-full justify-start"
                  label={card.label}
                  onClick={() => navigate(card.path)}
                />
              </ITGrid>
            ))}
            {moduleCards.map((card) => (
              <ITGrid item xs={12} sm={6} md={3} key={card.id}>
                <ITButton
                  variant="outlined"
                  color="secondary"
                  className="w-full justify-start"
                  label={card.label}
                  onClick={() => navigate(card.path)}
                />
              </ITGrid>
            ))}
            <ITGrid item xs={12} sm={6} md={3}>
              <ITButton
                variant="outlined"
                color="secondary"
                className="w-full justify-start"
                label={t("home.dashboard")}
                onClick={() => navigate("/dashboard")}
              />
            </ITGrid>
            {me?.roles.isAdmin && (
              <ITGrid item xs={12} sm={6} md={3}>
                <ITButton
                  variant="outlined"
                  color="secondary"
                  className="w-full justify-start"
                  label={t("admin.title")}
                  onClick={() => navigate("/muelle/admin")}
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
                <ITText className="text-[12px] text-slate-400">{t("home.emptyAnnouncements")}</ITText>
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
                        <ITText className="text-[10px] font-semibold uppercase text-amber-600">
                          {t("home.pinned")}
                        </ITText>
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
                {pending && pending.count > 0 && (
                  <ITText className="mb-2 block text-[12px] font-semibold text-amber-700">
                    {pending.count === 1
                      ? t("home.pendingOne")
                      : t("home.pendingMany", { count: pending.count })}
                  </ITText>
                )}
                {!pending || pending.count === 0 ? (
                  <ITText className="text-[12px] text-slate-400">{t("home.noPending")}</ITText>
                ) : (
                  <ITFlex direction="column" gap={2}>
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
                  <ITText className="text-[12px] text-slate-400">{t("home.emptyOrders")}</ITText>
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
