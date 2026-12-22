import { useEffect, useMemo, useState } from "react";
import { ITAlert } from "@axzydev/axzy_ui_system";
import { FaArrowRight, FaFilePdf, FaPlus, FaShoppingCart } from "react-icons/fa";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  muelleApi,
  type MuelleMe,
  type MuelleOrderDetail,
  type MuelleOrderRow,
} from "@entities/muelle";
import { AppPage } from "@shared/ui/app-page";
import { dyn } from "@shared/i18n/dyn";
import {
  MUELLE_PAGE_CLASS,
  MuellePriorityBadge,
  MuelleSearchBox,
  MuelleSignatureTimeline,
  MuelleStatusBadge,
  MuelleTurn,
  errorMessage,
  formatDate,
  money,
} from "./shared";

type View = "mine" | "to_sign" | "all";
const VIEWS: View[] = ["mine", "to_sign", "all"];

/** Encabezado de la tabla y su fila: mismas columnas. */
const ROW_GRID = "grid grid-cols-[90px_minmax(0,2fr)_minmax(0,1fr)_110px_200px] items-center gap-3";

export default function OrdersPage() {
  const { t, i18n } = useTranslation(["muelle", "common"]);
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const requested = params.get("view");
  const [view, setView] = useState<View>(
    requested && (VIEWS as string[]).includes(requested) ? (requested as View) : "mine"
  );
  const [rows, setRows] = useState<MuelleOrderRow[]>([]);
  const [toSignCount, setToSignCount] = useState<number | null>(null);
  const [me, setMe] = useState<MuelleMe | null>(null);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selected, setSelected] = useState<MuelleOrderDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const tr = dyn(t);

  useEffect(() => {
    muelleApi
      .me()
      .then((person) => {
        setMe(person);
        if (!requested && (person.permissions.canSignHead || person.permissions.canSignPurchasing)) {
          setView("to_sign");
        }
      })
      .catch((err) => setError(errorMessage(err)));
    // El conteo de "Por aprobar" va en la pestaña aunque se vea otra vista.
    muelleApi
      .orders("to_sign")
      .then((list) => setToSignCount(list.length))
      .catch(() => setToSignCount(null));
    // `requested` solo decide el arranque; no debe recargar al cambiar la vista.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    muelleApi
      .orders(view)
      .then((list) => {
        if (!alive) return;
        setRows(list);
        if (view === "to_sign") setToSignCount(list.length);
        // La primera requisición queda abierta en el panel, como en el diseño.
        setSelectedId((current) => (current && list.some((row) => row.id === current) ? current : list[0]?.id ?? null));
      })
      .catch((err) => alive && setError(errorMessage(err)))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [view]);

  useEffect(() => {
    if (!selectedId) {
      setSelected(null);
      return undefined;
    }
    let alive = true;
    muelleApi
      .order(selectedId)
      .then((detail) => alive && setSelected(detail))
      .catch((err) => alive && setError(errorMessage(err)));
    return () => {
      alive = false;
    };
  }, [selectedId]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) =>
      [row.folio, row.firstProduct, row.requesterName, row.departmentName, row.supplier ?? ""].some(
        (value) => value.toLowerCase().includes(q)
      )
    );
  }, [rows, query]);

  const changeView = (next: View) => {
    setView(next);
    setParams(next === "mine" ? {} : { view: next }, { replace: true });
  };

  const viewLabel = (option: View) =>
    option === "to_sign" && toSignCount
      ? `${tr(`orders.views.${option}`)} (${toSignCount})`
      : tr(`orders.views.${option}`);

  return (
    <AppPage
      noPadding
      className={MUELLE_PAGE_CLASS}
      title={t("orders.title")}
      description={t("orders.signaturePath")}
      icon={<FaShoppingCart size={20} />}
    >
      <div className="flex flex-col gap-4">
        {error && (
          <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
            {error}
          </ITAlert>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2" role="tablist">
            {VIEWS.map((option) => (
              <button
                key={option}
                type="button"
                role="tab"
                aria-selected={view === option}
                onClick={() => changeView(option)}
                className={`cursor-pointer rounded-full px-4 py-2 text-[13px] font-semibold transition ${
                  view === option
                    ? "bg-[#152b4a]! text-white!"
                    : "border border-slate-200! bg-white! text-slate-700! hover:bg-slate-50!"
                }`}
              >
                {viewLabel(option)}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <MuelleSearchBox
              name="muelleOrderSearch"
              value={query}
              placeholder={t("orders.search")}
              onChange={setQuery}
            />
            {me?.permissions.canCreateOrder && (
              <button
                type="button"
                onClick={() => navigate("/muelle/purchase-orders/new")}
                className="flex cursor-pointer items-center gap-2 rounded-xl bg-[#152b4a]! px-4 py-2.5 text-[13px] font-bold text-white! hover:opacity-90"
              >
                <FaPlus size={10} /> {t("orders.new")}
              </button>
            )}
          </div>
        </div>

        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
          {/* Tabla de requisiciones: un clic abre el resumen a la derecha. */}
          <div className="overflow-x-auto rounded-2xl border border-slate-200! bg-white">
            <div className="min-w-[720px]">
              <div className={`${ROW_GRID} border-b border-slate-100! px-4 py-3 text-[11px] font-semibold text-slate-500`}>
                <span>{t("orders.columns.folio")}</span>
                <span>{t("orders.columns.description")}</span>
                <span>{t("orders.columns.area")}</span>
                <span className="text-right">{t("orders.columns.total")}</span>
                <span>{t("orders.columns.status")}</span>
              </div>
              {loading && <p className="px-4 py-6 text-[13px] text-slate-400">{t("common:actions.loading")}</p>}
              {!loading && visible.length === 0 && (
                <p className="px-4 py-6 text-[13px] text-slate-400">
                  {view === "to_sign" ? t("orders.emptyToSign") : t("orders.empty")}
                </p>
              )}
              {!loading &&
                visible.map((row) => {
                  const active = row.id === selectedId;
                  return (
                    <button
                      key={row.id}
                      type="button"
                      onClick={() => setSelectedId(row.id)}
                      onDoubleClick={() => navigate(`/muelle/purchase-orders/${row.id}`)}
                      aria-pressed={active}
                      className={`${ROW_GRID} w-full cursor-pointer border-b border-slate-100! px-4 py-3 text-left text-[13px] last:border-b-0 ${
                        active ? "bg-[#eef4f6]!" : "bg-white! hover:bg-slate-50!"
                      }`}
                    >
                      <span className="font-bold text-slate-900">{row.folio}</span>
                      <span className="min-w-0">
                        <span className="block truncate text-slate-800">
                          {row.firstProduct}
                          {row.itemsCount > 1 ? ` +${row.itemsCount - 1}` : ""}
                        </span>
                        <span className="block truncate text-[11px] text-slate-500">
                          {row.requesterName} · {formatDate(row.createdAt, i18n.language)}
                        </span>
                      </span>
                      <span className="truncate text-slate-600">{row.departmentName}</span>
                      <span className="text-right font-semibold text-slate-800">{money(row.total, i18n.language)}</span>
                      <span className="flex min-w-0 flex-col items-start gap-1">
                        <MuelleStatusBadge status={row.status} />
                        <MuelleTurn order={row} />
                      </span>
                    </button>
                  );
                })}
            </div>
          </div>

          {/* Resumen de la requisición elegida: seguimiento y PDF. */}
          <aside className="rounded-2xl border border-slate-200! bg-white p-5 lg:sticky lg:top-4">
            {!selected && (
              <p className="text-[13px] text-slate-400">
                {loading || selectedId ? t("common:actions.loading") : t("orders.pickOne")}
              </p>
            )}
            {selected && (
              <>
                <span className="text-[11px] font-semibold text-slate-500">{selected.folio}</span>
                <h3 className="mt-0.5 text-[17px]! font-bold leading-snug text-slate-900!">
                  {selected.firstProduct}
                  {selected.itemsCount > 1 ? ` +${selected.itemsCount - 1}` : ""}
                </h3>
                <p className="mb-1 text-[12px] text-slate-500">
                  {selected.departmentName} · {money(selected.total, i18n.language)}
                </p>
                <div className="mb-4 flex flex-wrap gap-1.5">
                  <MuelleStatusBadge status={selected.status} />
                  <MuellePriorityBadge priority={selected.priority} />
                </div>
                <MuelleSignatureTimeline order={selected} />
                <div className="mt-5 flex flex-col gap-2 border-t border-slate-100! pt-4">
                  {selected.canFulfill && (
                    <button
                      type="button"
                      onClick={() => navigate(`/muelle/purchase-orders/${selected.id}`)}
                      className="cursor-pointer rounded-xl bg-[#152b4a]! py-2.5 text-[13px] font-bold text-white! hover:opacity-90"
                    >
                      {t("orders.detail.fulfill")}
                    </button>
                  )}
                  {selected.canSign && (
                    <button
                      type="button"
                      onClick={() => navigate(`/muelle/purchase-orders/${selected.id}`)}
                      className="cursor-pointer rounded-xl bg-[#f3e2c7]! py-2.5 text-[13px] font-bold text-[#5b3a12]! hover:bg-[#f7ead5]!"
                    >
                      {t("orders.signNow")}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => navigate(`/muelle/purchase-orders/${selected.id}/print`)}
                    className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200! bg-white! py-2.5 text-[13px] font-semibold text-slate-800! hover:bg-slate-50!"
                  >
                    <FaFilePdf size={12} /> {t("orders.viewPdf")}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`/muelle/purchase-orders/${selected.id}`)}
                    className="flex cursor-pointer items-center justify-center gap-1.5 py-1 text-[13px] font-semibold text-[#1f5a73]! hover:underline"
                  >
                    {t("orders.openDetail")} <FaArrowRight size={10} />
                  </button>
                </div>
              </>
            )}
          </aside>
        </div>
      </div>
    </AppPage>
  );
}
