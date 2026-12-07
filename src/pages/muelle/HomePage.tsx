import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ITAlert, ITFlex, ITGrid, ITText } from "@axzydev/axzy_ui_system";
import {
  FaArrowRight,
  FaBook,
  FaBullhorn,
  FaCog,
  FaFileInvoiceDollar,
  FaInbox,
  FaPlus,
  FaRegCheckSquare,
  FaShoppingCart,
  FaTicketAlt,
} from "react-icons/fa";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { RootState } from "@app/store";
import { APP_SCREENS, isScreenVisible, type AppScreen } from "@entities/permission";
import { useCurrentRole, usePermissions } from "@entities/user";
import {
  muelleApi,
  type MuelleAnnouncement,
  type MuelleManual,
  type MuelleMe,
  type MuelleSummary,
} from "@entities/muelle";
import { dyn } from "@shared/i18n/dyn";
import {
  MuelleQuotationStatusBadge,
  MuelleStatusBadge,
  errorMessage,
  formatDate,
  money,
} from "./shared";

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

interface Tile {
  id: string;
  label: string;
  hint: string;
  icon: ReactNode;
  path: string;
  badge?: number;
}

/** Tarjeta blanca sobre el encabezado de color (accesos del portal). */
function HeroTile({ tile, onOpen }: { tile: Tile; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="relative flex h-full w-full cursor-pointer flex-col items-start gap-2 rounded-2xl bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[color:color-mix(in_srgb,var(--color-primary)_12%,white)] text-[color:var(--color-primary)]!">
        {tile.icon}
      </span>
      <span className="text-[13px] font-bold text-slate-800">{tile.label}</span>
      <span className="text-[11px] text-slate-500">{tile.hint}</span>
      {tile.badge ? (
        <span className="absolute right-3 top-3 rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-bold text-amber-950">
          {tile.badge}
        </span>
      ) : null}
    </button>
  );
}

function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <ITFlex justify="between" align="center" className="mb-3">
      <ITText className="font-serif text-[22px] text-slate-800!">{title}</ITText>
      {action && (
        <button
          type="button"
          onClick={onAction}
          className="cursor-pointer text-[12px] font-semibold text-[color:var(--color-primary)]! hover:underline"
        >
          {action}
        </button>
      )}
    </ITFlex>
  );
}

function AnnouncementCard({ row }: { row: MuelleAnnouncement }) {
  const { t, i18n } = useTranslation("muelle");
  return (
    <div
      className={`flex h-full flex-col gap-1.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm ${
        row.pinned ? "border-t-[3px] border-t-rose-700" : ""
      }`}
    >
      <ITText className="text-[10px] font-bold uppercase tracking-wider text-[color:var(--color-primary)]!">
        {row.pinned && <span className="text-rose-700">{t("home.important")} · </span>}
        {row.departmentName ?? t("home.allHotel")}
      </ITText>
      <ITText className="text-[14px] font-bold text-slate-800">{row.title}</ITText>
      <ITText className="line-clamp-3 text-[12px] text-slate-600">{row.body}</ITText>
      <ITText className="mt-auto text-[10px] text-slate-400">
        {row.authorName} · {formatDate(row.createdAt, i18n.language)}
      </ITText>
    </div>
  );
}

function ManualList({
  label,
  tone,
  rows,
  empty,
}: {
  label: string;
  tone: "primary" | "sand";
  rows: MuelleManual[];
  empty: string;
}) {
  const { t } = useTranslation("muelle");
  const tr = dyn(t);
  const pill =
    tone === "primary"
      ? "bg-[color:var(--color-primary)] text-white"
      : "bg-amber-100 text-amber-900";
  return (
    <div className="flex h-full flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <span className={`w-fit rounded-full px-2.5 py-0.5 text-[10px] font-bold ${pill}`}>{label}</span>
      {rows.length === 0 && <ITText className="text-[12px] text-slate-400">{empty}</ITText>}
      {rows.map((row) => (
        <button
          key={row.id}
          type="button"
          onClick={() => void muelleApi.downloadManual(row.id, row.fileName)}
          className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 text-left transition hover:border-slate-200 hover:bg-slate-50"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-[9px] font-bold text-slate-500 shadow-sm">
            PDF
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[12px] font-bold text-slate-800">{row.title}</span>
            <span className="block truncate text-[10px] text-slate-500">
              {tr(`kind.${row.kind}`)}
              {row.departmentName ? ` · ${row.departmentName}` : ""}
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}

function SideCard({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <ITFlex justify="between" align="center" className="mb-2">
        <ITText className="text-[14px] font-bold text-slate-800">{title}</ITText>
        {action}
      </ITFlex>
      {children}
    </div>
  );
}

export default function MuelleHomePage() {
  const { t, i18n } = useTranslation(["muelle", "common"]);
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
  const firstName = user?.name?.trim().split(/\s+/)[0] ?? me?.person.name.split(/\s+/)[0] ?? "";

  const roleLabel = useMemo(() => {
    if (!me) return "";
    const dept = departmentName ?? "";
    if (me.roles.isDirection) return t("home.roles.direction");
    if (me.roles.isManager) return t("home.roles.manager", { area: dept });
    if (me.roles.isPurchasing) return t("home.roles.purchasing");
    if (me.roles.isHead) return t("home.roles.head", { area: dept });
    return dept || t("home.noDepartment");
  }, [me, departmentName, t]);

  const tiles: Tile[] = [
    {
      id: "announcements",
      label: t("home.tiles.announcements"),
      hint: t("home.tiles.announcementsHint"),
      icon: <FaBullhorn size={14} />,
      path: "/muelle/announcements",
    },
    {
      id: "manuals",
      label: t("home.tiles.manuals"),
      hint: t("home.tiles.manualsHint"),
      icon: <FaBook size={14} />,
      path: "/muelle/manuals",
    },
    {
      id: "tickets",
      label: t("home.tiles.tickets"),
      hint: t("home.tiles.ticketsHint"),
      icon: <FaRegCheckSquare size={14} />,
      path: "/tickets",
    },
  ];
  if (perms?.canCreateOrder) {
    tiles.push({
      id: "newOrder",
      label: t("home.tiles.newOrder"),
      hint: t("home.tiles.newOrderHint"),
      icon: <FaShoppingCart size={14} />,
      path: "/muelle/purchase-orders/new",
    });
  }
  if (perms?.canRequestQuotation) {
    tiles.push({
      id: "quotation",
      label: t("home.tiles.quotation"),
      hint: t("home.tiles.quotationHint"),
      icon: <FaFileInvoiceDollar size={14} />,
      path: "/muelle/quotations/new",
    });
  }
  if (perms?.canAttendQuotation) {
    tiles.push({
      id: "toAttend",
      label: t("home.tiles.toAttend"),
      hint: t("home.tiles.toAttendHint"),
      icon: <FaInbox size={14} />,
      path: "/muelle/quotations?view=to_attend",
      badge: summary?.counts.toAttendQuotations ?? 0,
    });
  }
  if (perms?.canManage) {
    tiles.push({
      id: "config",
      label: t("home.tiles.config"),
      hint: t("home.tiles.configHint"),
      icon: <FaCog size={14} />,
      path: "/muelle/admin",
    });
  }

  const kpis = area
    ? [
        { value: area.toSign, label: t("home.toSign"), alert: area.toSign > 0, path: "/muelle/purchase-orders?view=to_sign" },
        { value: area.inProcess, label: t("home.inProcess"), alert: false, path: "/muelle/purchase-orders?view=all" },
        { value: area.quotations, label: t("home.quotations"), alert: false, path: "/muelle/quotations?view=all" },
      ]
    : [];

  return (
    <div className="min-w-full pb-12">
      {/* Encabezado de color: saludo, rol y accesos. */}
      <div className="bg-[linear-gradient(135deg,var(--color-primary),color-mix(in_srgb,var(--color-primary)_70%,black))] px-8 pb-8 pt-7 text-white">
        <ITFlex justify="between" align="start" gap={4} wrap="wrap" className="mb-6">
          <div>
            <h1 className="font-serif text-[32px] leading-tight text-white!">
              {firstName ? `${tr(greetingKey(new Date().getHours()))}, ${firstName}` : t("home.title")}
            </h1>
            <p className="mt-1 text-[13px] text-white/75">
              {roleLabel ? `${roleLabel} · ` : ""}
              {t("home.subtitle")}
            </p>
          </div>
          <ITFlex gap={2} wrap="wrap">
            {areaShortcut && (
              <button
                type="button"
                onClick={() => navigate(areaShortcut)}
                className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/30 px-4 py-2.5 text-[13px] font-semibold text-white! transition hover:bg-white/10"
              >
                {t("home.yourArea")} <FaArrowRight size={10} />
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate("/tickets")}
              className="flex cursor-pointer items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-[13px] font-semibold text-[color:var(--color-primary)]! shadow-sm transition hover:shadow-md"
            >
              <FaTicketAlt size={12} /> {t("home.raiseTicket")}
            </button>
          </ITFlex>
        </ITFlex>
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
          {tiles.map((tile) => (
            <HeroTile key={tile.id} tile={tile} onOpen={() => navigate(tile.path)} />
          ))}
        </div>
      </div>

      <div className="px-8 pt-6">
        {error && (
          <ITAlert variant="error" dismissible onDismiss={() => setError(null)} className="mb-4">
            {error}
          </ITAlert>
        )}
        {!loading && me && !me.person.departmentId && (
          <ITAlert variant="warning" className="mb-4">
            {t("home.noDepartmentHint")}
          </ITAlert>
        )}

        <ITGrid container columns={12} spacing={4}>
          <ITGrid item xs={12} lg={8}>
            <SectionTitle
              title={t("home.announcementsTitle")}
              action={t("home.seeAll")}
              onAction={() => navigate("/muelle/announcements")}
            />
            {loading && <ITText className="text-[12px] text-slate-400">{t("common:actions.loading")}</ITText>}
            {!loading && (summary?.announcements.length ?? 0) === 0 && (
              <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-[12px] text-slate-400">
                {t("home.emptyAnnouncements")}
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              {summary?.announcements.map((row) => (
                <AnnouncementCard key={row.id} row={row} />
              ))}
            </div>

            <div className="mt-8">
              <SectionTitle
                title={t("home.manualsTitle")}
                action={t("home.library")}
                onAction={() => navigate("/muelle/manuals")}
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <ManualList
                  label={t("home.forEveryone")}
                  tone="primary"
                  rows={summary?.manuals.public ?? []}
                  empty={t("home.noManuals")}
                />
                <ManualList
                  label={departmentName ? t("home.fromYourArea", { area: departmentName }) : t("home.fromYourAreaEmpty")}
                  tone="sand"
                  rows={summary?.manuals.area ?? []}
                  empty={departmentName ? t("home.noManuals") : t("home.noDepartmentHint")}
                />
              </div>
            </div>
          </ITGrid>

          <ITGrid item xs={12} lg={4}>
            <ITFlex direction="column" gap={3}>
              {area && (
                <div className="rounded-2xl bg-[linear-gradient(160deg,var(--color-primary),color-mix(in_srgb,var(--color-primary)_75%,black))] p-4 text-white shadow-sm">
                  <ITFlex justify="between" align="center" className="mb-3">
                    <span className="text-[14px] font-bold">{t("home.areaPurchases")}</span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-200">
                      {t("home.headsAndManagers")}
                    </span>
                  </ITFlex>
                  <div className="mb-3 grid grid-cols-3 gap-2">
                    {kpis.map((kpi) => (
                      <button
                        key={kpi.label}
                        type="button"
                        onClick={() => navigate(kpi.path)}
                        className={`cursor-pointer rounded-xl p-2.5 text-left text-white! transition hover:bg-white/15 ${
                          kpi.alert ? "bg-amber-300/25 ring-1 ring-amber-300/60" : "bg-white/10"
                        }`}
                      >
                        <span className="block text-[22px] font-bold leading-none">{kpi.value}</span>
                        <span className="mt-1 block text-[10px] text-white/75">{kpi.label}</span>
                      </button>
                    ))}
                  </div>
                  {area.items.length === 0 && (
                    <ITText className="py-2 text-[12px] text-white/70">{t("home.noAreaOrders")}</ITText>
                  )}
                  {area.items.map((order) => (
                    <button
                      key={order.id}
                      type="button"
                      onClick={() => navigate(`/muelle/purchase-orders/${order.id}`)}
                      className="flex w-full cursor-pointer items-center justify-between gap-2 border-t border-white/15 py-2.5 text-left text-white!"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-[12px] font-semibold">
                          {order.folio} · {order.firstProduct}
                        </span>
                        <span className="block text-[10px] text-white/65">{money(order.total, i18n.language)}</span>
                      </span>
                      {order.myTurn ? (
                        <span className="shrink-0 rounded-full bg-amber-300 px-2 py-0.5 text-[10px] font-bold text-amber-950">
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
                    className="mt-2 w-full cursor-pointer rounded-xl bg-amber-100 py-2.5 text-[13px] font-bold text-amber-950! transition hover:bg-amber-200"
                  >
                    + {t("home.tiles.newOrder")}
                  </button>
                </div>
              )}

              {perms?.canRequestQuotation && (
                <SideCard
                  title={t("home.myQuotations")}
                  action={
                    <button
                      type="button"
                      onClick={() => navigate("/muelle/quotations/new")}
                      className="flex cursor-pointer items-center gap-1 rounded-lg bg-[color:var(--color-primary)] px-2.5 py-1.5 text-[11px] font-bold text-white!"
                    >
                      <FaPlus size={8} /> {t("home.request")}
                    </button>
                  }
                >
                  {(summary?.myQuotations.length ?? 0) === 0 && (
                    <ITText className="text-[12px] text-slate-400">{t("home.noQuotations")}</ITText>
                  )}
                  {summary?.myQuotations.map((quotation) => (
                    <button
                      key={quotation.id}
                      type="button"
                      onClick={() => navigate(`/muelle/quotations/${quotation.id}`)}
                      className="flex w-full cursor-pointer items-center justify-between gap-2 border-t border-slate-100 py-2.5 text-left first:border-t-0"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-[12px] font-bold text-slate-800">{quotation.product}</span>
                        <span className="block text-[10px] text-slate-500">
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
                  <ITText className="text-[12px] text-slate-600">{t("home.needToBuyHint")}</ITText>
                </SideCard>
              )}

              <SideCard
                title={t("home.myTickets")}
                action={
                  <button
                    type="button"
                    onClick={() => navigate("/tickets")}
                    className="cursor-pointer text-[12px] font-semibold text-[color:var(--color-primary)]! hover:underline"
                  >
                    {t("home.open")}
                  </button>
                }
              >
                <ITText className="text-[12px] text-slate-500">{t("home.myTicketsHint")}</ITText>
              </SideCard>
            </ITFlex>
          </ITGrid>
        </ITGrid>
      </div>
    </div>
  );
}
