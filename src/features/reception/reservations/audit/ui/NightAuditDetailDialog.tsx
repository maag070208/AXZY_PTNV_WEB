import { useEffect, useState } from "react";
import { ITAlert, ITButton, ITDialog, ITFlex, ITText, ITTextarea } from "@axzydev/axzy_ui_system";
import { FaFilePdf, FaMoon, FaUndo } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { useSuccessToast } from "@app/toast/useSuccessToast";
import { dyn } from "@shared/i18n/dyn";
import { DialogHeader } from "@shared/ui/dialog-header";
import { DialogFooter } from "@shared/ui/dialog-footer";
import { PanelCard } from "@shared/ui/panel-card";
import {
  fmtDateTime,
  fmtDay,
  labelOf,
  moneyIn,
  receptionApi,
  refreshBusinessDay,
  type NightAuditDetail,
  type NightAuditPdfPayload,
} from "../../shared";
import MetricsTiles from "./MetricsTiles";
import PaymentsList from "./PaymentsList";

interface Props {
  open: boolean;
  auditId: string | null;
  canReopen: boolean;
  onClose: () => void;
  /** Se llamó a reabrir: la tabla y el precheck deben recargarse. */
  onChanged: () => void;
  onDownloadPdf?: (payload: NightAuditPdfPayload) => Promise<void>;
}

/** Detalle de un cierre: métricas, cajas del día, PDF y reapertura con motivo. */
export default function NightAuditDetailDialog({ open, auditId, canReopen, onClose, onChanged, onDownloadPdf }: Props) {
  const { t } = useTranslation("reception");
  const tt = dyn(t);
  const notify = useSuccessToast();
  const [detail, setDetail] = useState<NightAuditDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reopening, setReopening] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !auditId) return;
    let active = true;
    setDetail(null);
    setError(null);
    setReopening(false);
    setReason("");
    receptionApi
      .nightAuditGet(auditId)
      .then((value) => active && setDetail(value))
      .catch((err: Error) => active && setError(err.message));
    return () => {
      active = false;
    };
  }, [open, auditId]);

  const reopen = async () => {
    if (!detail) return;
    if (!reason.trim()) {
      setError(t("audit.reopen.reasonRequired"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const updated = await receptionApi.nightAuditReopen(detail.id, reason.trim());
      setDetail(updated);
      setReopening(false);
      notify(t("audit.reopen.done"));
      await refreshBusinessDay();
      onChanged();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ITDialog isOpen={open} onClose={onClose} className="max-w-4xl" padded>
      <DialogHeader
        icon={<FaMoon />}
        tone="primary"
        title={t("audit.detail.title", { folio: detail?.folio ?? "" })}
        subtitle={detail ? fmtDay(detail.businessDate) : ""}
      />
      {error && (
        <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
          {error}
        </ITAlert>
      )}
      {detail && (
        <ITFlex direction="column" gap={3}>
          <ITFlex align="center" justify="between" gap={3} wrap="wrap">
            <ITText className="!text-[12.5px]">
              {tt(`audit.status.${detail.status}`)} · {t("audit.detail.closedBy", { user: labelOf(detail.closedBy) || "—", date: fmtDateTime(detail.closedAt) })}
            </ITText>
            <ITFlex gap={2}>
              {onDownloadPdf && (
                <ITButton
                  size="sm"
                  variant="outlined"
                  color="gray"
                  icon={<FaFilePdf size={11} />}
                  label={t("audit.pdf.download")}
                  onClick={() => void onDownloadPdf({ detail })}
                />
              )}
              {canReopen && detail.status === "CLOSED" && !reopening && (
                <ITButton
                  size="sm"
                  variant="outlined"
                  color="danger"
                  icon={<FaUndo size={11} />}
                  label={t("audit.reopen.button")}
                  onClick={() => setReopening(true)}
                />
              )}
            </ITFlex>
          </ITFlex>
          {detail.notes && (
            <ITText muted className="!text-[12px]">
              {t("audit.detail.notes", { notes: detail.notes })}
            </ITText>
          )}
          {detail.reopenedAt && (
            <ITAlert variant="warning">
              {t("audit.detail.reopened", {
                user: labelOf(detail.reopenedBy) || "—",
                date: fmtDateTime(detail.reopenedAt),
                reason: detail.reopenReason ?? "—",
              })}
            </ITAlert>
          )}

          <MetricsTiles metrics={detail.metrics} />

          <PanelCard title={t("audit.sections.payments")}>
            <PaymentsList rows={detail.metrics.payments} empty={t("audit.noPayments")} />
          </PanelCard>

          <PanelCard title={t("audit.sections.cash")} description={t("audit.sections.cashHint")}>
            {detail.cashSessions.length === 0 ? (
              <ITText muted className="!text-[12.5px]">
                {t("audit.noCash")}
              </ITText>
            ) : (
              <ITFlex direction="column" gap={1}>
                {detail.cashSessions.map((session) => (
                  <ITFlex key={session.folio} justify="between" gap={3} wrap="wrap">
                    <ITText className="!text-[12.5px]">
                      <span className="font-mono font-bold">{session.folio}</span> · {labelOf(session.user)}
                    </ITText>
                    <ITText className="!text-[12px] tabular-nums">
                      {moneyIn(session.countedMxn, "MXN")} / {moneyIn(session.expectedMxn, "MXN")} · {moneyIn(session.countedUsd, "USD")} / {moneyIn(session.expectedUsd, "USD")}
                    </ITText>
                  </ITFlex>
                ))}
              </ITFlex>
            )}
          </PanelCard>

          {reopening && (
            <>
              <ITTextarea name="nightAuditReopenReason" label={t("audit.reopen.reason")} rows={3} value={reason} onChange={setReason} />
              <DialogFooter
                onCancel={() => setReopening(false)}
                onConfirm={() => void reopen()}
                confirmLabel={t("audit.reopen.confirm")}
                busy={busy}
                danger
              />
            </>
          )}
        </ITFlex>
      )}
      {!reopening && <DialogFooter onCancel={onClose} onConfirm={onClose} confirmLabel={t("audit.detail.close")} hideCancel />}
    </ITDialog>
  );
}
