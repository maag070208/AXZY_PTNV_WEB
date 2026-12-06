import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ITAlert, ITButton, ITDialog, ITText } from "@axzydev/axzy_ui_system";
import { FaCashRegister } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { useSuccessToast } from "@app/toast/useSuccessToast";
import { newId } from "@shared/lib/newId";
import { DialogHeader } from "@shared/ui/dialog-header";
import { DialogFooter } from "@shared/ui/dialog-footer";
import { receptionApi } from "../api/receptionApi";
import type { CashSessionSummary, Currency, ReservationAccount } from "../model/types";
import { convertAmount, errorCode, moneyIn, num, round2 } from "../lib";
import PaymentFields, { type PaymentDraft } from "./PaymentFields";

interface Props {
  open: boolean;
  reservationId: string;
  folio: string;
  account: ReservationAccount | null;
  onClose: () => void;
  onDone: () => void;
}

/**
 * Cobro de mostrador. La clave de idempotencia nace al abrir el diálogo
 * (`newId`, seguro fuera de contexto seguro) y se conserva en los reintentos:
 * un doble clic o un reintento tras un corte no duplica el cobro.
 */
export default function PaymentDialog({ open, reservationId, folio, account, onClose, onDone }: Props) {
  const { t } = useTranslation("reception");
  const navigate = useNavigate();
  const notify = useSuccessToast();
  const reservationCurrency: Currency = account?.currency ?? "MXN";
  const balance = Math.max(0, num(account?.totals.balance));
  const [requestKey, setRequestKey] = useState("");
  const [cash, setCash] = useState<CashSessionSummary | null>(null);
  const [draft, setDraft] = useState<PaymentDraft>({ method: "CASH", currency: "MXN", amount: null, reference: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsCash, setNeedsCash] = useState(false);

  const usdRate = num(cash?.usdRate);

  // Al abrir: clave nueva, moneda de la reserva y la caja abierta (tipo de cambio).
  useEffect(() => {
    if (!open) return;
    setRequestKey(newId());
    setError(null);
    setNeedsCash(false);
    setCash(null);
    setDraft({ method: "CASH", currency: reservationCurrency, amount: balance > 0 ? balance : null, reference: "" });
    let active = true;
    receptionApi
      .cashCurrent()
      .then((session) => active && setCash(session ?? null))
      .catch(() => undefined);
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const change = (next: PaymentDraft) => {
    // Al cambiar de moneda, el monto sugerido se reconvierte con el tipo de cambio de la caja.
    if (next.currency !== draft.currency && balance > 0) {
      next = { ...next, amount: convertAmount(balance, reservationCurrency, next.currency, usdRate) };
    }
    setDraft(next);
  };

  const amount = draft.amount ?? 0;
  const applied = convertAmount(amount, draft.currency, reservationCurrency, usdRate);
  const crossCurrency = draft.currency !== reservationCurrency;
  const blockedByCash = (draft.method === "CASH" || draft.currency === "USD") && !cash;

  const submit = async () => {
    if (amount <= 0) {
      setError(t("payment.validation.amount"));
      return;
    }
    setBusy(true);
    setError(null);
    setNeedsCash(false);
    try {
      await receptionApi.pay(
        reservationId,
        {
          method: draft.method,
          amount: round2(amount),
          currency: draft.currency,
          reference: draft.reference.trim() || null,
        },
        requestKey
      );
      notify(t("payment.done"));
      onDone();
    } catch (err) {
      const code = errorCode(err);
      if (code === "CASH_SESSION_REQUIRED") {
        setNeedsCash(true);
        setError(t("payment.cashRequired"));
      } else if (code === "PAYMENT_INVALID_AMOUNT") {
        setError(t("payment.validation.amount"));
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
        icon={<FaCashRegister />}
        tone="success"
        title={t("payment.title")}
        subtitle={t("payment.subtitle", { folio })}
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

      <ITText className="mb-3 !text-[12.5px] font-semibold text-slate-700">
        {t("payment.balance", { amount: moneyIn(balance, reservationCurrency) })}
      </ITText>

      <PaymentFields prefix="payment" value={draft} onChange={change} />

      {cash && (
        <ITText muted className="mt-3 !text-[11.5px]">
          {t("payment.cashInfo", { folio: cash.folio, rate: cash.usdRate })}
        </ITText>
      )}
      {!cash && (
        <ITText muted className="mt-3 !text-[11.5px]">
          {blockedByCash ? t("payment.cashWarning") : t("payment.noCash")}
        </ITText>
      )}
      {crossCurrency && cash && (
        <ITText className="mt-2 !text-[12px] font-semibold text-slate-700">
          {t("payment.applied", { amount: moneyIn(applied, reservationCurrency) })}
        </ITText>
      )}

      <DialogFooter
        onCancel={onClose}
        onConfirm={() => void submit()}
        confirmLabel={t("payment.confirm")}
        busy={busy}
      />
    </ITDialog>
  );
}
