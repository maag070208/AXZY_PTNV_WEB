import { useEffect, useMemo, useState } from "react";
import {
  ITAlert,
  ITButton,
  ITCard,
  ITFlex,
  ITInput,
  ITText,
} from "@axzydev/axzy_ui_system";
import { FaPlus, FaShoppingCart } from "react-icons/fa";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { muelleApi, type MuelleMe, type MuelleOrderRow } from "@entities/muelle";
import { AppPage } from "@shared/ui/app-page";
import { dyn } from "@shared/i18n/dyn";
import {
  MUELLE_PAGE_CLASS,
  MuellePriorityBadge,
  MuelleStatusBadge,
  errorMessage,
  formatDate,
  money,
} from "./shared";

type View = "mine" | "to_sign" | "all";
const VIEWS: View[] = ["mine", "to_sign", "all"];

export default function OrdersPage() {
  const { t, i18n } = useTranslation(["muelle", "common"]);
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const requested = params.get("view");
  const [view, setView] = useState<View>(
    requested && (VIEWS as string[]).includes(requested) ? (requested as View) : "mine"
  );
  const [rows, setRows] = useState<MuelleOrderRow[]>([]);
  const [me, setMe] = useState<MuelleMe | null>(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const tr = dyn(t);

  useEffect(() => {
    muelleApi
      .me()
      .then((person) => {
        setMe(person);
        if (!requested && (person.permissions.canSignHead || person.permissions.canSignPurchasing || person.permissions.canSignDirection)) {
          setView("to_sign");
        }
      })
      .catch((err) => setError(errorMessage(err)));
    // `requested` solo decide el arranque; no debe recargar al cambiar la vista.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setLoading(true);
    setError(null);
    muelleApi
      .orders(view)
      .then(setRows)
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false));
  }, [view]);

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

  return (
    <AppPage
      noPadding
      className={MUELLE_PAGE_CLASS}
      title={t("orders.title")}
      description={t("orders.description")}
      icon={<FaShoppingCart size={20} />}
    >
      <ITFlex direction="column" gap={4}>
        {error && (
          <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
            {error}
          </ITAlert>
        )}

        <ITFlex justify="between" align="center" gap={3} wrap="wrap">
          <ITFlex gap={2} wrap="wrap">
            {VIEWS.map((option) => (
              <ITButton
                key={option}
                variant={view === option ? "filled" : "outlined"}
                color={view === option ? "primary" : "secondary"}
                size="sm"
                label={tr(`orders.views.${option}`)}
                onClick={() => changeView(option)}
              />
            ))}
          </ITFlex>
          <ITFlex gap={2} align="center" wrap="wrap">
            <ITInput
              name="muelleOrderSearch"
              value={query}
              placeholder={t("orders.search")}
              onChange={(e) => setQuery(e.target.value)}
              className="w-72"
            />
            {me?.permissions.canRequestQuotation && (
              <ITButton
                variant="outlined"
                color="primary"
                label={t("quotations.new")}
                onClick={() => navigate("/muelle/quotations/new")}
              />
            )}
            {me?.permissions.canCreateOrder && (
              <ITButton
                variant="filled"
                color="primary"
                icon={<FaPlus size={11} />}
                label={t("orders.new")}
                onClick={() => navigate("/muelle/purchase-orders/new")}
              />
            )}
          </ITFlex>
        </ITFlex>

        {loading && (
          <ITCard>
            <ITText className="text-[12px] text-slate-400">{t("common:actions.loading")}</ITText>
          </ITCard>
        )}

        {!loading && visible.length === 0 && (
          <ITCard>
            <ITText className="text-[12px] text-slate-400">
              {view === "to_sign" ? t("orders.emptyToSign") : t("orders.empty")}
            </ITText>
          </ITCard>
        )}

        <ITFlex direction="column" gap={3}>
          {visible.map((row) => (
            <ITCard key={row.id}>
              <ITFlex justify="between" align="center" gap={3} wrap="wrap">
                <ITFlex direction="column" gap={1} className="min-w-0 flex-1">
                  <ITFlex align="center" gap={2} wrap="wrap">
                    <ITText className="text-[14px] font-bold text-slate-800">{row.folio}</ITText>
                    <MuelleStatusBadge status={row.status} />
                    <MuellePriorityBadge priority={row.priority} />
                  </ITFlex>
                  <ITText className="truncate text-[13px] text-slate-700">
                    {row.firstProduct}
                    {row.itemsCount > 1 ? ` +${row.itemsCount - 1}` : ""}
                  </ITText>
                  <ITText className="text-[11px] text-slate-500">
                    {row.departmentName} · {row.requesterName} · {formatDate(row.createdAt, i18n.language)}
                  </ITText>
                </ITFlex>
                <ITFlex align="center" gap={3}>
                  <ITFlex direction="column" gap={0} className="text-right">
                    <ITText className="text-[10px] text-slate-400">{t("orders.columns.total")}</ITText>
                    <ITText className="text-[13px] font-bold text-slate-800">
                      {money(row.total, i18n.language)}
                    </ITText>
                  </ITFlex>
                  <ITButton
                    variant="outlined"
                    color="primary"
                    size="sm"
                    label={t("common:actions.view")}
                    onClick={() => navigate(`/muelle/purchase-orders/${row.id}`)}
                  />
                </ITFlex>
              </ITFlex>
            </ITCard>
          ))}
        </ITFlex>
      </ITFlex>
    </AppPage>
  );
}
