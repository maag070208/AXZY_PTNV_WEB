import { useEffect, useState } from "react";
import { ITAlert, ITDialog, ITGrid, ITInputNumber, ITStack, ITText, ITTextarea } from "@axzydev/axzy_ui_system";
import { FaLock } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { useSuccessToast } from "@app/toast/useSuccessToast";
import { DialogHeader } from "@shared/ui/dialog-header";
import { DialogFooter } from "@shared/ui/dialog-footer";
import { receptionApi } from "../api/receptionApi";
import type { CashSessionSummary } from "../model/types";
import { errorCode, expectedCash, moneyIn, round2 } from "../lib";

interface Props {
  open: boolean;
  session: CashSessionSummary | null;
  onClose: () => void;
  /** Recibe la caja ya cerrada (para ofrecer el PDF del corte). */
  onDone: (closed: CashSessionSummary) => void;
}

/** Cierre de caja: efectivo contado por moneda, diferencia en vivo y motivo si no cuadra. */
export default function CashCloseDialog({ open, session, onClose, onDone }: Props) {
  const { t } = useTranslation("reception");
  const notify = useSuccessToast();
  const [countedMxn, setCountedMxn] = useState<number | null>(null);
  const [countedUsd, setCountedUsd] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setCountedMxn(null);
    setCountedUsd(null);
    setReason("");
    setError(null);
  }, [open]);

  const expected = session ? expectedCash(session) : { mxn: 0, usd: 0 };
  const diffMxn = round2((countedMxn ?? 0) - expected.mxn);
  const diffUsd = round2((countedUsd ?? 0) - expected.usd);
  const differs = diffMxn !== 0 || diffUsd !== 0;

  const submit = async () => {
    if (!session) return;
    if (countedMxn === null || countedUsd === null) {
      setError(t("cash.close.validationCounted"));
      return;
    }
    if (differs && !reason.trim()) {
      setError(t("cash.close.reasonRequired"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const closed = await receptionApi.cashClose(session.id, {
        countedMxn,
        countedUsd,
        differenceReason: reason.trim() || null,
      });
      notify(t("cash.close.done"));
      onDone(closed);
    } catch (err) {
      setError(
        errorCode(err) === "CASH_DIFFERENCE_REASON_REQUIRED" ? t("cash.close.reasonRequired") : (err as Error).message
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <ITDialog isOpen={open} onClose={onClose} className="max-w-xl" padded>
      <DialogHeader
        icon={<FaLock />}
        tone="warning"
        title={t("cash.close.title")}
        subtitle={t("cash.close.subtitle", { folio: session?.folio ?? "" })}
      />
      {error && (
        <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
          {error}
        </ITAlert>
      )}
      <ITGrid container columns={12} spacing={3}>
        <ITGrid item xs={12} md={6}>
          <ITStack spacing={1}>
            <ITInputNumber
              name="cashCountedMxn"
              label={t("cash.close.countedMxn")}
              decimals={2}
              min={0}
              prefix="$"
              value={countedMxn}
              onChange={(value) => setCountedMxn(value ?? null)}
            />
            <ITText muted className="!text-[11.5px]">
              {t("cash.close.expected", { amount: moneyIn(expected.mxn, "MXN") })}
            </ITText>
            <ITText className={`!text-[12px] font-semibold ${diffMxn === 0 ? "text-emerald-700" : "text-rose-600"}`}>
              {t("cash.close.difference", { amount: moneyIn(diffMxn, "MXN") })}
            </ITText>
          </ITStack>
        </ITGrid>
        <ITGrid item xs={12} md={6}>
          <ITStack spacing={1}>
            <ITInputNumber
              name="cashCountedUsd"
              label={t("cash.close.countedUsd")}
              decimals={2}
              min={0}
              prefix="$"
              value={countedUsd}
              onChange={(value) => setCountedUsd(value ?? null)}
            />
            <ITText muted className="!text-[11.5px]">
              {t("cash.close.expected", { amount: moneyIn(expected.usd, "USD") })}
            </ITText>
            <ITText className={`!text-[12px] font-semibold ${diffUsd === 0 ? "text-emerald-700" : "text-rose-600"}`}>
              {t("cash.close.difference", { amount: moneyIn(diffUsd, "USD") })}
            </ITText>
          </ITStack>
        </ITGrid>
        {differs && (
          <ITGrid item xs={12}>
            <ITTextarea
              name="cashDifferenceReason"
              label={t("cash.close.reason")}
              rows={2}
              value={reason}
              onChange={setReason}
            />
          </ITGrid>
        )}
      </ITGrid>
      <DialogFooter onCancel={onClose} onConfirm={() => void submit()} confirmLabel={t("cash.close.confirm")} busy={busy} />
    </ITDialog>
  );
}
