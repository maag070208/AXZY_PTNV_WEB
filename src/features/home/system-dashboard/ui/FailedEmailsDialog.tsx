import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ITAlert, ITButton, ITDialog, ITFlex, ITText } from "@axzydev/axzy_ui_system";
import { FaEnvelopeOpenText } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { dashboardApi, type FailedEmailSummary } from "@entities/dashboard";
import { dyn } from "@shared/i18n/dyn";
import { formatDateTime } from "@shared/utils/dates";
import { ConfirmDialog } from "@shared/ui/confirm-dialog";
import { DialogHeader } from "@shared/ui/dialog-header";

interface Props {
  open: boolean;
  onClose: () => void;
  /** Se llama tras borrar para recargar los números del tablero. */
  onDeleted: () => void;
}

/**
 * Resumen de por qué fallaron los correos + borrado masivo de los fallidos.
 * Solo se monta para quien tiene `system.configure` (lo decide el tablero).
 */
export default function FailedEmailsDialog({ open, onClose, onDeleted }: Props) {
  const { t: tt } = useTranslation("dashboard");
  const t = dyn(tt);
  const [summary, setSummary] = useState<FailedEmailSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setError(null);
    dashboardApi
      .failedEmailSummary()
      .then((res) => active && setSummary(res))
      .catch(() => active && setError(t("system.failedLoadError")));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const total = summary?.total ?? 0;

  const doDelete = async () => {
    setBusy(true);
    setError(null);
    try {
      await dashboardApi.deleteFailedEmails();
      setConfirming(false);
      setSummary({ total: 0, reasons: [] });
      onDeleted();
    } catch {
      setConfirming(false);
      setError(t("system.failedDeleteError"));
    } finally {
      setBusy(false);
    }
  };

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <>
      <ITDialog isOpen={open} onClose={onClose} className="max-w-3xl">
        <DialogHeader
          icon={<FaEnvelopeOpenText />}
          tone="danger"
          title={t("system.failedDialogTitle")}
          subtitle={t("system.failedDialogSubtitle")}
        />
        <ITFlex direction="column" gap={3}>
          <ITAlert variant="info">{t("system.failedNotResent")}</ITAlert>
          {error && <ITAlert variant="error">{error}</ITAlert>}
          {summary && (
            <ITText className="text-[13px] font-semibold text-slate-700">
              {total === 0 ? t("system.failedNone") : t("system.failedTotal", { count: total })}
            </ITText>
          )}
          {summary && summary.reasons.length > 0 && (
            <div className="max-h-[50vh] overflow-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-[12.5px]">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="p-2">{t("system.failedReason")}</th>
                    <th className="p-2">{t("system.failedCount")}</th>
                    <th className="p-2">{t("system.failedLast")}</th>
                    <th className="p-2">{t("system.failedExample")}</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.reasons.map((r) => (
                    <tr key={r.reason} className="border-t border-slate-100 align-top">
                      <td className="p-2 break-words text-slate-800">{r.reason}</td>
                      <td className="p-2 font-bold">{r.count}</td>
                      <td className="p-2 whitespace-nowrap">{formatDateTime(r.lastAt)}</td>
                      <td className="p-2 break-words text-slate-600">
                        {r.sampleSubject}
                        <br />
                        <span className="text-slate-500">{r.sampleTo}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {summary && summary.reasons.length >= 10 && (
            <ITText className="text-[12px] text-slate-500">{t("system.failedOtherReasons")}</ITText>
          )}
        </ITFlex>
        <ITFlex justify="end" gap={2} className="mt-4">
          <ITButton variant="outlined" color="gray" className="!rounded-full" disabled={busy} onClick={onClose}>
            <ITText className="!text-[12px] font-bold">{t("system.failedClose")}</ITText>
          </ITButton>
          <ITButton
            variant="rounded"
            color="danger"
            disabled={busy || total === 0}
            onClick={() => setConfirming(true)}
          >
            <ITText className="!text-[12px] font-bold">
              {busy ? t("system.failedDeleting") : t("system.failedDelete")}
            </ITText>
          </ITButton>
        </ITFlex>
      </ITDialog>
      <ConfirmDialog
        isOpen={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={doDelete}
        title={t("system.failedDeleteTitle")}
        message={t("system.failedDeleteMessage", { count: total })}
        confirmLabel={t("system.failedDeleteConfirm")}
        cancelLabel={t("system.failedDeleteCancel")}
        variant="danger"
        loading={busy}
      />
    </>,
    document.body
  );
}
