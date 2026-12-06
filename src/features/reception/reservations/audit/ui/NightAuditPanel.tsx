import { useCallback, useEffect, useMemo, useState } from "react";
import { ITAlert, ITButton, ITCheckbox, ITChip, ITDataTable, ITFlex, ITText, ITTextarea } from "@axzydev/axzy_ui_system";
import type { Column } from "@axzydev/axzy_ui_system";
import { FaFilePdf, FaMoon } from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useSuccessToast } from "@app/toast/useSuccessToast";
import { useCan } from "@entities/user";
import { dyn } from "@shared/i18n/dyn";
import { ConfirmDialog } from "@shared/ui/confirm-dialog";
import { PanelCard } from "@shared/ui/panel-card";
import {
  DayField,
  errorCode,
  fmtDateTime,
  fmtDay,
  labelOf,
  moneyIn,
  pct,
  receptionApi,
  refreshBusinessDay,
  todayStr,
  type AuditIssue,
  type NightAuditDetail,
  type NightAuditPdfPayload,
  type NightAuditPrecheck,
  type NightAuditRow,
} from "../../shared";
import { useAuditTable } from "../model/useAuditTable";
import MetricsTiles from "./MetricsTiles";
import NightAuditDetailDialog from "./NightAuditDetailDialog";
import PaymentsList from "./PaymentsList";

interface Props {
  /** Generador del PDF de cierre (lo inyecta la página desde `@widgets/reports`). */
  onDownloadPdf?: (payload: NightAuditPdfPayload) => Promise<void>;
}

/** El bloqueo de llegadas sin check-in se puede resolver marcándolas como no-show al cerrar. */
const isArrivals = (issue: AuditIssue) => /ARRIVAL/i.test(issue.code);

/** Cierre del día: precheck, vista previa, cierre con PDF e historial con reapertura. */
export default function NightAuditPanel({ onDownloadPdf }: Props) {
  const { t } = useTranslation("reception");
  const tt = dyn(t);
  const navigate = useNavigate();
  const notify = useSuccessToast();
  const canAudit = useCan("reception.audit");
  const { fetchData } = useAuditTable();
  const [date, setDate] = useState(todayStr());
  const [precheck, setPrecheck] = useState<NightAuditPrecheck | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [markNoShows, setMarkNoShows] = useState(false);
  const [notes, setNotes] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [closed, setClosed] = useState<NightAuditPdfPayload | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [tableKey, setTableKey] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setPrecheck(null);
    receptionApi
      .nightAuditPrecheck(date, markNoShows)
      .then((value) => active && setPrecheck(value))
      .catch((err: Error) => active && setError(err.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [date, reloadKey, markNoShows]);

  useEffect(() => {
    setMarkNoShows(false);
    setClosed(null);
  }, [date]);

  const refresh = useCallback(() => {
    setReloadKey((key) => key + 1);
    setTableKey((key) => key + 1);
  }, []);

  const arrivalBlockers = precheck?.blockers.filter(isArrivals) ?? [];
  // Las llegadas solo dejan de bloquear si se marcan como no-show; cualquier otro bloqueo sigue.
  // Con `markNoShows` el precheck ya no cuenta las llegadas como bloqueo: manda `canClose` del API.
  const canClose = canAudit && !!precheck?.canClose;

  const close = async () => {
    if (!precheck) return;
    setBusy(true);
    setError(null);
    try {
      const detail: NightAuditDetail = await receptionApi.nightAuditClose({
        date,
        notes: notes.trim() || undefined,
        markNoShows: markNoShows || undefined,
      });
      notify(t("audit.close.done"));
      setConfirmOpen(false);
      setClosed({ detail, pending: precheck.warnings.map(({ code, count }) => ({ code, count })) });
      setNotes("");
      await refreshBusinessDay();
      refresh();
    } catch (err) {
      setConfirmOpen(false);
      const code = errorCode(err);
      setError(code === "AUDIT_CASH_OPEN" || code === "AUDIT_PREVIOUS_OPEN" || code === "AUDIT_ARRIVALS_PENDING" ? t(`audit.errors.${code}`) : (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const renderItems = (issue: AuditIssue) => (
    <ITFlex direction="column" gap={1} className="mt-1">
      {issue.items.map((item) => (
        <ITFlex key={item.reservationId ?? item.cashSessionId ?? item.folio} align="center" justify="between" gap={2}>
          <ITText className="!text-[12px]">
            <span className="font-mono font-bold">{item.folio}</span>
            {item.guestName ? ` · ${item.guestName}` : ""}
            {item.roomNumber ? ` · ${t("home.room", { number: item.roomNumber })}` : ""}
            {item.user ? ` · ${labelOf(item.user)}` : ""}
            {item.balance !== undefined ? ` · ${moneyIn(item.balance, item.currency ?? "MXN")}` : ""}
          </ITText>
          {item.cashSessionId && (
            <ITButton size="sm" variant="outlined" color="gray" label={t("audit.goCash")} onClick={() => navigate("/reception/cash")} />
          )}
          {item.reservationId && (
            <ITButton
              size="sm"
              variant="outlined"
              color="gray"
              label={t("home.view")}
              onClick={() => navigate(`/reception/reservations/${item.reservationId}`)}
            />
          )}
        </ITFlex>
      ))}
    </ITFlex>
  );

  const issueTitle = (issue: AuditIssue) =>
    `${tt(`audit.codes.${issue.code}`, { defaultValue: issue.code, count: issue.count })}${issue.date ? ` · ${fmtDay(issue.date)}` : ""}`;

  const columns: Column<NightAuditRow>[] = useMemo(
    () => [
      {
        key: "folio",
        label: t("audit.columns.folio"),
        type: "string",
        width: 130,
        filter: true,
        sortable: true,
        render: (row) => <ITText className="font-mono !text-[12px] font-bold">{row.folio}</ITText>,
      },
      {
        key: "businessDate",
        label: t("audit.columns.date"),
        type: "date",
        width: 130,
        filter: "date-range",
        sortable: true,
        render: (row) => <ITText className="!text-[12px] tabular-nums">{fmtDay(row.businessDate)}</ITText>,
      },
      {
        key: "status",
        label: t("audit.columns.status"),
        type: "catalog",
        width: 120,
        filter: "catalog",
        sortable: true,
        catalogOptions: { data: (["CLOSED", "REOPENED"] as const).map((status) => ({ id: status, name: tt(`audit.status.${status}`) })) },
        render: (row) => (
          <ITChip size="sm" variant="soft" color={row.status === "CLOSED" ? "success" : "warning"} label={tt(`audit.status.${row.status}`)} />
        ),
      },
      {
        key: "closedBy",
        label: t("audit.columns.closedBy"),
        type: "string",
        width: 160,
        sortable: false,
        render: (row) => <ITText className="!text-[12px]">{labelOf(row.closedBy) || "—"}</ITText>,
      },
      {
        key: "closedAt",
        label: t("audit.columns.closedAt"),
        type: "date",
        width: 150,
        sortable: false,
        render: (row) => <ITText className="!text-[12px] tabular-nums">{fmtDateTime(row.closedAt)}</ITText>,
      },
      {
        key: "roomsSold",
        label: t("audit.columns.occupancy"),
        type: "string",
        width: 130,
        sortable: false,
        render: (row) => (
          <ITText className="!text-[12px] tabular-nums">
            {row.roomsSold === null || row.occupancy === null ? "—" : `${row.roomsSold} · ${pct(row.occupancy)}`}
          </ITText>
        ),
      },
      {
        key: "roomRevenue",
        label: t("audit.columns.roomRevenue"),
        type: "string",
        width: 140,
        sortable: false,
        render: (row) => <ITText className="!text-[12px] tabular-nums">{row.roomRevenue === null ? "—" : moneyIn(row.roomRevenue, "MXN")}</ITText>,
      },
      {
        key: "totalPayments",
        label: t("audit.columns.payments"),
        type: "string",
        width: 140,
        sortable: false,
        render: (row) => <ITText className="!text-[12px] tabular-nums">{row.totalPayments === null ? "—" : moneyIn(row.totalPayments, "MXN")}</ITText>,
      },
    ],
    [t, tt]
  );

  return (
    <ITFlex direction="column" gap={4}>
      {error && (
        <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
          {error}
        </ITAlert>
      )}

      {closed && (
        <ITAlert variant="success">
          <ITFlex align="center" justify="between" gap={3} wrap="wrap">
            <ITText className="!text-[12.5px]">{t("audit.close.closedBanner", { folio: closed.detail.folio, date: fmtDay(closed.detail.businessDate) })}</ITText>
            {onDownloadPdf && (
              <ITButton
                size="sm"
                variant="filled"
                color="success"
                icon={<FaFilePdf size={11} />}
                label={t("audit.pdf.download")}
                onClick={() => void onDownloadPdf(closed)}
              />
            )}
          </ITFlex>
        </ITAlert>
      )}

      <PanelCard title={t("audit.precheck.title")} description={t("audit.precheck.description")} icon={<FaMoon size={14} />}>
        <ITFlex direction="column" gap={3}>
          <div className="max-w-[220px]">
            <DayField name="nightAuditDate" label={t("audit.date")} value={date} onChange={(value) => value && setDate(value)} />
          </div>

          {loading && (
            <ITText muted className="!text-[12.5px]">
              {t("audit.precheck.loading")}
            </ITText>
          )}

          {precheck && (
            <>
              {precheck.blockers.length === 0 && (
                <ITAlert variant="success">{t("audit.precheck.ready")}</ITAlert>
              )}
              {precheck.blockers.map((issue) => (
                <ITAlert key={issue.code} variant="error">
                  <ITText className="!text-[12.5px] font-bold" data-testid={`audit-blocker-${issue.code}`}>
                    {issueTitle(issue)}
                  </ITText>
                  {renderItems(issue)}
                </ITAlert>
              ))}
              {arrivalBlockers.length > 0 && (
                <ITCheckbox
                  checked={markNoShows}
                  onChange={() => setMarkNoShows((value) => !value)}
                  label={t("audit.precheck.markNoShows")}
                />
              )}
              {precheck.warnings.map((issue) => (
                <ITAlert key={issue.code} variant="warning">
                  <ITText className="!text-[12.5px] font-bold">{issueTitle(issue)}</ITText>
                  {renderItems(issue)}
                </ITAlert>
              ))}
            </>
          )}
        </ITFlex>
      </PanelCard>

      {precheck && (
        <>
          <PanelCard title={t("audit.preview.title")} description={t("audit.preview.description", { date: fmtDay(precheck.date) })}>
            <ITFlex direction="column" gap={4}>
              <MetricsTiles metrics={precheck.metrics} />
              <PaymentsList rows={precheck.metrics.payments} empty={t("audit.noPayments")} />
            </ITFlex>
          </PanelCard>

          {canAudit && (
            <PanelCard title={t("audit.close.title")} description={t("audit.close.description")}>
              <ITFlex direction="column" gap={3}>
                <ITTextarea name="nightAuditNotes" label={t("audit.close.notes")} rows={2} value={notes} onChange={setNotes} />
                <ITFlex justify="end">
                  <ITButton
                    variant="filled"
                    color="primary"
                    icon={<FaMoon size={12} />}
                    label={t("audit.close.button")}
                    disabled={!canClose || busy}
                    onClick={() => setConfirmOpen(true)}
                  />
                </ITFlex>
              </ITFlex>
            </PanelCard>
          )}
        </>
      )}

      <PanelCard title={t("audit.history.title")} description={t("audit.history.description")}>
        <ITDataTable
          showViewToggle={false}
          columns={columns as unknown as Column<Record<string, unknown>>[]}
          fetchData={fetchData as never}
          reloadTrigger={tableKey}
          onRowClick={(row) => setDetailId(String((row as unknown as NightAuditRow).id))}
          size="lg"
          defaultItemsPerPage={25}
          itemsPerPageOptions={[25, 50, 100]}
          layout="fixed"
          density="compact"
          rowHeight={56}
        />
      </PanelCard>

      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => void close()}
        title={t("audit.close.confirmTitle")}
        message={
          precheck
            ? t("audit.close.confirmMessage", {
                date: fmtDay(precheck.date),
                sold: precheck.metrics.roomsSold,
                occupancy: pct(precheck.metrics.occupancy),
                revenue: moneyIn(precheck.metrics.roomRevenue + precheck.metrics.otherRevenue, "MXN"),
                noShows: markNoShows ? arrivalBlockers.reduce((sum, issue) => sum + issue.count, 0) : 0,
              })
            : ""
        }
        confirmLabel={t("audit.close.confirm")}
        loading={busy}
      />

      <NightAuditDetailDialog
        open={detailId !== null}
        auditId={detailId}
        canReopen={canAudit}
        onClose={() => setDetailId(null)}
        onChanged={refresh}
        onDownloadPdf={onDownloadPdf}
      />
    </ITFlex>
  );
}
