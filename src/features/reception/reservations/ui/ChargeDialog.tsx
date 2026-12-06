import { useEffect, useState } from "react";
import { ITAlert, ITDialog, ITGrid, ITInput, ITInputNumber, ITSelect, ITText } from "@axzydev/axzy_ui_system";
import { FaPlusCircle } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { dyn } from "@shared/i18n/dyn";
import { useSuccessToast } from "@app/toast/useSuccessToast";
import { DialogHeader } from "@shared/ui/dialog-header";
import { DialogFooter } from "@shared/ui/dialog-footer";
import { receptionApi } from "../api/receptionApi";
import { CHARGE_TYPES, type ChargeType, type Currency } from "../model/types";
import { errorCode, moneyIn, round2 } from "../lib";

interface Props {
  open: boolean;
  reservationId: string;
  currency: Currency;
  onClose: () => void;
  onDone: () => void;
}

/** Agrega un cargo a la cuenta (el descuento se captura en positivo; el API lo guarda en negativo). */
export default function ChargeDialog({ open, reservationId, currency, onClose, onDone }: Props) {
  const { t } = useTranslation("reception");
  const tt = dyn(t);
  const notify = useSuccessToast();
  const [type, setType] = useState<ChargeType>("EXTRA");
  const [description, setDescription] = useState("");
  const [quantity, setQuantity] = useState<number | null>(1);
  const [unitAmount, setUnitAmount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setType("EXTRA");
    setDescription("");
    setQuantity(1);
    setUnitAmount(null);
    setError(null);
  }, [open]);

  const total = round2((quantity ?? 0) * (unitAmount ?? 0));

  const submit = async () => {
    if (!description.trim()) {
      setError(t("charge.validation.description"));
      return;
    }
    if (!unitAmount || unitAmount <= 0 || !quantity || quantity < 1) {
      setError(t("charge.validation.amount"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await receptionApi.addCharge(reservationId, {
        type,
        description: description.trim(),
        quantity,
        // El descuento va en negativo (contrato: `amount` de DISCOUNT es negativo).
        unitAmount: type === "DISCOUNT" ? -Math.abs(unitAmount) : unitAmount,
      });
      notify(t("charge.done"));
      onDone();
    } catch (err) {
      setError(errorCode(err) === "RESERVATION_LOCKED" ? t("charge.locked") : (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ITDialog isOpen={open} onClose={onClose} className="max-w-xl" padded>
      <DialogHeader
        icon={<FaPlusCircle />}
        tone="primary"
        title={t("charge.title")}
        subtitle={t("charge.subtitle", { currency })}
      />
      {error && (
        <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
          {error}
        </ITAlert>
      )}
      <ITGrid container columns={12} spacing={3}>
        <ITGrid item xs={12} md={5}>
          <ITSelect
            name="chargeType"
            label={t("charge.type")}
            value={type}
            onChange={(event) => setType(event.target.value as ChargeType)}
            options={CHARGE_TYPES.filter((item) => item !== "CANCELLATION").map((item) => ({ value: item, label: tt(`charge.types.${item}`) }))}
          />
        </ITGrid>
        <ITGrid item xs={12} md={7}>
          <ITInput
            name="chargeDescription"
            label={t("charge.description")}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </ITGrid>
        <ITGrid item xs={6} md={4}>
          <ITInputNumber
            name="chargeQuantity"
            label={t("charge.quantity")}
            decimals={0}
            min={1}
            value={quantity}
            onChange={(value) => setQuantity(value ?? null)}
          />
        </ITGrid>
        <ITGrid item xs={6} md={4}>
          <ITInputNumber
            name="chargeUnitAmount"
            label={t("charge.unitAmount")}
            decimals={2}
            min={0}
            prefix="$"
            value={unitAmount}
            onChange={(value) => setUnitAmount(value ?? null)}
          />
        </ITGrid>
      </ITGrid>
      <ITText className="mt-3 !text-[12.5px] font-semibold text-slate-700">
        {t("charge.total", { amount: moneyIn(type === "DISCOUNT" ? -total : total, currency) })}
      </ITText>
      <DialogFooter onCancel={onClose} onConfirm={() => void submit()} confirmLabel={t("charge.confirm")} busy={busy} />
    </ITDialog>
  );
}
