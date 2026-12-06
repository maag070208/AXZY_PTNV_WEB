import { useEffect, useState } from "react";
import { ITAlert, ITButton, ITChip, ITDialog, ITFlex, ITStack, ITText } from "@axzydev/axzy_ui_system";
import { FaBan } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { useSuccessToast } from "@app/toast/useSuccessToast";
import { DialogHeader } from "@shared/ui/dialog-header";
import { DialogFooter } from "@shared/ui/dialog-footer";
import { receptionApi } from "../api/receptionApi";
import type { CancellationQuote } from "../model/types";
import { moneyIn } from "../lib";
import PolicyLine from "./PolicyLine";

interface Props {
  open: boolean;
  reservationId: string;
  folio: string;
  /** Hay cobros aplicados: se ofrece ir a Reembolsar (Fase 2). */
  hasPayments: boolean;
  onClose: () => void;
  /** `goRefund`: tras cancelar, llevar a la cuenta para reembolsar. */
  onDone: (goRefund: boolean) => void;
  /** Ir a la cuenta a reembolsar sin cancelar todavía. */
  onGoRefund: () => void;
}

/**
 * Cancelar una reserva mostrando antes lo que hará la política: si está dentro
 * de la ventana gratuita, la penalización que se cargará y el reembolso
 * sugerido. El reembolso nunca es automático: se hace desde la cuenta.
 */
export default function CancelDialog({ open, reservationId, folio, hasPayments, onClose, onDone, onGoRefund }: Props) {
  const { t } = useTranslation("reception");
  const notify = useSuccessToast();
  const [quote, setQuote] = useState<CancellationQuote | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setQuote(null);
    setError(null);
    setLoading(true);
    receptionApi
      .cancellationQuote(reservationId)
      .then((result) => active && setQuote(result))
      .catch((err: Error) => active && setError(err.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [open, reservationId]);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await receptionApi.cancel(reservationId, null);
      notify(t("detail.cancelDone"));
      onDone(hasPayments && (quote?.refundSuggested ?? 0) > 0);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ITDialog isOpen={open} onClose={onClose} className="max-w-lg" padded>
      <DialogHeader
        icon={<FaBan />}
        tone="danger"
        title={t("detail.cancelTitle")}
        subtitle={t("detail.cancelMessage", { folio })}
      />
      {error && (
        <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
          {error}
        </ITAlert>
      )}
      {loading && (
        <ITText muted className="!text-[12.5px]">
          {t("cancelQuote.loading")}
        </ITText>
      )}
      {quote && (
        <ITStack spacing={2}>
          {quote.policy ? (
            <>
              <PolicyLine policy={quote.policy} />
              <ITFlex align="center" gap={2}>
                <ITChip
                  size="sm"
                  variant="soft"
                  color={quote.withinFreeWindow ? "success" : "warning"}
                  label={quote.withinFreeWindow ? t("cancelQuote.within") : t("cancelQuote.outside")}
                />
              </ITFlex>
              <ITFlex justify="between" gap={2}>
                <ITText className="!text-[12.5px]">{t("cancelQuote.penalty")}</ITText>
                <ITText className="!text-[13px] font-bold tabular-nums" data-testid="cancel-penalty">
                  {moneyIn(quote.penaltyAmount, quote.currency)}
                </ITText>
              </ITFlex>
              <ITFlex justify="between" gap={2}>
                <ITText className="!text-[12.5px]">{t("cancelQuote.refund")}</ITText>
                <ITText className="!text-[13px] font-bold tabular-nums" data-testid="cancel-refund">
                  {moneyIn(quote.refundSuggested, quote.currency)}
                </ITText>
              </ITFlex>
              <ITText muted className="!text-[11.5px]">
                {t("cancelQuote.refundManual")}
              </ITText>
            </>
          ) : (
            <ITText muted className="!text-[12.5px]">
              {t("cancelQuote.noPolicy")}
            </ITText>
          )}
          {hasPayments && (
            <ITButton
              size="sm"
              variant="outlined"
              color="primary"
              label={t("cancelQuote.goRefund")}
              onClick={onGoRefund}
            />
          )}
        </ITStack>
      )}
      <DialogFooter
        onCancel={onClose}
        onConfirm={() => void submit()}
        confirmLabel={t("detail.cancelConfirm")}
        busy={busy}
        disabled={loading}
        danger
      />
    </ITDialog>
  );
}
