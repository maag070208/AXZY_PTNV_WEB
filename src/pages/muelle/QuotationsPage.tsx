import { useEffect, useState } from "react";
import { ITAlert, ITButton, ITCard, ITFlex, ITText } from "@axzydev/axzy_ui_system";
import { FaFileInvoiceDollar, FaPlus } from "react-icons/fa";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  muelleApi,
  type MuelleMe,
  type MuelleQuotation,
  type MuelleQuotationView,
} from "@entities/muelle";
import { AppPage } from "@shared/ui/app-page";
import { dyn } from "@shared/i18n/dyn";
import {
  MUELLE_PAGE_CLASS,
  MuelleQuotationStatusBadge,
  errorMessage,
  formatDate,
} from "./shared";

const VIEWS: MuelleQuotationView[] = ["mine", "to_attend", "all"];

export default function QuotationsPage() {
  const { t, i18n } = useTranslation(["muelle", "common"]);
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const requested = params.get("view");
  const [view, setView] = useState<MuelleQuotationView>(
    requested && (VIEWS as string[]).includes(requested) ? (requested as MuelleQuotationView) : "mine"
  );
  const [me, setMe] = useState<MuelleMe | null>(null);
  const [rows, setRows] = useState<MuelleQuotation[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const tr = dyn(t);

  useEffect(() => {
    muelleApi.me().then(setMe).catch((err) => setError(errorMessage(err)));
  }, []);

  useEffect(() => {
    setLoading(true);
    setError(null);
    muelleApi
      .quotations(view)
      .then(setRows)
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false));
  }, [view]);

  const visibleViews = VIEWS.filter((option) => option !== "to_attend" || me?.permissions.canAttendQuotation);

  const changeView = (next: MuelleQuotationView) => {
    setView(next);
    setParams(next === "mine" ? {} : { view: next }, { replace: true });
  };

  return (
    <AppPage
      noPadding
      className={MUELLE_PAGE_CLASS}
      title={t("quotations.title")}
      description={t("quotations.description")}
      icon={<FaFileInvoiceDollar size={20} />}
    >
      <ITFlex direction="column" gap={4}>
        {error && (
          <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
            {error}
          </ITAlert>
        )}

        <ITFlex justify="between" align="center" gap={3} wrap="wrap">
          <ITFlex gap={2} wrap="wrap">
            {visibleViews.map((option) => (
              <ITButton
                key={option}
                variant={view === option ? "filled" : "outlined"}
                color={view === option ? "primary" : "secondary"}
                size="sm"
                label={tr(`quotations.views.${option}`)}
                onClick={() => changeView(option)}
              />
            ))}
          </ITFlex>
          {me?.permissions.canRequestQuotation && (
            <ITButton
              variant="filled"
              color="primary"
              icon={<FaPlus size={11} />}
              label={t("quotations.new")}
              onClick={() => navigate("/muelle/quotations/new")}
            />
          )}
        </ITFlex>

        {loading && (
          <ITCard>
            <ITText className="text-[12px] text-slate-400">{t("common:actions.loading")}</ITText>
          </ITCard>
        )}

        {!loading && rows.length === 0 && (
          <ITCard>
            <ITText className="text-[12px] text-slate-400">{t("quotations.empty")}</ITText>
          </ITCard>
        )}

        <ITFlex direction="column" gap={3}>
          {rows.map((row) => (
            <ITCard key={row.id}>
              <ITFlex justify="between" align="center" gap={3} wrap="wrap">
                <ITFlex direction="column" gap={1} className="min-w-0 flex-1">
                  <ITFlex align="center" gap={2} wrap="wrap">
                    <ITText className="text-[14px] font-bold text-slate-800">{row.folio}</ITText>
                    <MuelleQuotationStatusBadge status={row.status} />
                  </ITFlex>
                  <ITText className="truncate text-[13px] text-slate-700">
                    {row.product}
                    {row.itemsCount > 1 ? ` +${row.itemsCount - 1}` : ` · ${row.quantity ?? "—"} ${row.unit}`}
                  </ITText>
                  <ITText className="text-[11px] text-slate-500">
                    {row.departmentName} · {row.requesterName} · {formatDate(row.createdAt, i18n.language)}
                    {` · ${t("quotations.optionsCount", { count: row.options.length })}`}
                  </ITText>
                </ITFlex>
                <ITButton
                  variant="outlined"
                  color="primary"
                  size="sm"
                  label={t("common:actions.view")}
                  onClick={() => navigate(`/muelle/quotations/${row.id}`)}
                />
              </ITFlex>
            </ITCard>
          ))}
        </ITFlex>
      </ITFlex>
    </AppPage>
  );
}
