import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ITAlert, ITButton, ITDialog, ITGrid, ITInputNumber, ITSelect, ITText, ITTextarea } from "@axzydev/axzy_ui_system";
import { FaUndo } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { dyn } from "@shared/i18n/dyn";
import { useSuccessToast } from "@app/toast/useSuccessToast";
import { newId } from "@shared/lib/newId";
import { DialogHeader } from "@shared/ui/dialog-header";
import { DialogFooter } from "@shared/ui/dialog-footer";
import { receptionApi } from "../api/receptionApi";
import {
  CURRENCIES,
  PAYMENT_METHODS,
  type Currency,
  type PaymentMethod,
  type ReservationPaymentRow,
} from "../model/types";
import { errorCode, moneyIn, num, round2 } from "../lib";

interface Props {
  open: boolean;
  payment: ReservationPaymentRow | null;
  onClose: () => void;
  onDone: () => void;
}

/** Reembolso de un cobro (`reception.refund`); la clave de idempotencia nace al abrir. */
export default function RefundDialog({ open, payment, onClose, onDone }: Props) {
  const { t } = useTranslation("reception");
  const tt = dyn(t);
  const navigate = useNavigate();
  const notify = useSuccessToast();
  const [requestKey, setRequestKey] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("CASH");
  const [currency, setCurrency] = useState<Currency>("MXN");
  const [amount, setAmount] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsCash, setNeedsCash] = useState(false);

  // Lo ya reembolsado de este cobro, en la moneda en que entró.
  const refunded = (payment?.refunds ?? []).reduce((sum, refund) => sum + num(refund.amount), 0);
  const available = payment ? Math.max(0, round2(num(payment.amount) - refunded)) : 0;

  useEffect(() => {
    if (!open || !payment) return;
    setRequestKey(newId());
    setMethod(payment.method);
    setCurrency(payment.currency);
    setAmount(available > 0 ? available : null);
    setReason("");
    setError(null);
    setNeedsCash(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, payment]);

  const submit = async () => {
    if (!payment) return;
    if (!amount || amount <= 0) {
      setError(t("refund.validation.amount"));
      return;
    }
    if (!reason.trim()) {
      setError(t("refund.validation.reason"));
      return;
    }
    setBusy(true);
    setError(null);
    setNeedsCash(false);
    try {
      await receptionApi.refund(
        payment.id,
        { method, amount: round2(amount), currency, reason: reason.trim() },
        requestKey
      );
      notify(t("refund.done"));
      onDone();
    } catch (err) {
      const code = errorCode(err);
      if (code === "REFUND_EXCEEDS_PAYMENT") {
        setError(t("refund.exceeds"));
      } else if (code === "CASH_SESSION_REQUIRED") {
        setNeedsCash(true);
        setError(t("payment.cashRequired"));
      } else {
        setError((err as Error).message);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <ITDialog isOpen={open} onClose={onClose} className="max-w-xl" padded>
      <DialogHeader
        icon={<FaUndo />}
        tone="warning"
        title={t("refund.title")}
        subtitle={t("refund.subtitle", { folio: payment?.folio ?? "" })}
      />
      {error && (
        <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
          {error}
        </ITAlert>
      )}
      {needsCash && (
        <ITButton
          size="sm"
          variant="outlined"
          color="primary"
          label={t("payment.openCash")}
          className="mb-3"
          onClick={() => navigate("/reception/cash")}
        />
      )}
      {payment && (
        <ITText muted className="mb-3 !text-[12px]">
          {t("refund.available", { amount: moneyIn(available, payment.currency) })}
        </ITText>
      )}
      <ITGrid container columns={12} spacing={3}>
        <ITGrid item xs={12} md={4}>
          <ITSelect
            name="refundMethod"
            label={t("payment.method.label")}
            value={method}
            onChange={(event) => setMethod(event.target.value as PaymentMethod)}
            options={PAYMENT_METHODS.map((item) => ({ value: item, label: tt(`payment.method.${item}`) }))}
          />
        </ITGrid>
        <ITGrid item xs={12} md={4}>
          <ITSelect
            name="refundCurrency"
            label={t("payment.currency")}
            value={currency}
            onChange={(event) => setCurrency(event.target.value as Currency)}
            options={CURRENCIES.map((item) => ({ value: item, label: item }))}
          />
        </ITGrid>
        <ITGrid item xs={12} md={4}>
          <ITInputNumber
            name="refundAmount"
            label={t("payment.amount")}
            decimals={2}
            min={0}
            prefix="$"
            value={amount}
            onChange={(value) => setAmount(value ?? null)}
          />
        </ITGrid>
        <ITGrid item xs={12}>
          <ITTextarea name="refundReason" label={t("refund.reason")} rows={2} value={reason} onChange={setReason} />
        </ITGrid>
      </ITGrid>
      <DialogFooter onCancel={onClose} onConfirm={() => void submit()} confirmLabel={t("refund.confirm")} busy={busy} danger />
    </ITDialog>
  );
}
