import { ITGrid, ITInput, ITInputNumber, ITSelect } from "@axzydev/axzy_ui_system";
import { useTranslation } from "react-i18next";
import { dyn } from "@shared/i18n/dyn";
import { CURRENCIES, PAYMENT_METHODS, type Currency, type PaymentMethod } from "../model/types";

export interface PaymentDraft {
  method: PaymentMethod;
  currency: Currency;
  amount: number | null;
  reference: string;
}

interface Props {
  /** Prefijo de los `name` de los campos (los E2E los localizan por `name`). */
  prefix: string;
  value: PaymentDraft;
  onChange: (next: PaymentDraft) => void;
}

/** Método, moneda, monto y referencia de un cobro (diálogo de cobro y walk-in). */
export default function PaymentFields({ prefix, value, onChange }: Props) {
  const { t } = useTranslation("reception");
  const tt = dyn(t);
  const set = <K extends keyof PaymentDraft>(key: K, next: PaymentDraft[K]) => onChange({ ...value, [key]: next });

  return (
    <ITGrid container columns={12} spacing={3}>
      <ITGrid item xs={12} md={6}>
        <ITSelect
          name={`${prefix}Method`}
          label={t("payment.method.label")}
          value={value.method}
          onChange={(event) => set("method", event.target.value as PaymentMethod)}
          options={PAYMENT_METHODS.map((method) => ({ value: method, label: tt(`payment.method.${method}`) }))}
        />
      </ITGrid>
      <ITGrid item xs={12} md={6}>
        <ITSelect
          name={`${prefix}Currency`}
          label={t("payment.currency")}
          value={value.currency}
          onChange={(event) => set("currency", event.target.value as Currency)}
          options={CURRENCIES.map((currency) => ({ value: currency, label: currency }))}
        />
      </ITGrid>
      <ITGrid item xs={12} md={6}>
        <ITInputNumber
          name={`${prefix}Amount`}
          label={t("payment.amount")}
          decimals={2}
          min={0}
          prefix="$"
          value={value.amount}
          onChange={(next) => set("amount", next ?? null)}
        />
      </ITGrid>
      <ITGrid item xs={12} md={6}>
        <ITInput
          name={`${prefix}Reference`}
          label={t("payment.reference")}
          value={value.reference}
          onChange={(event) => set("reference", event.target.value)}
        />
      </ITGrid>
    </ITGrid>
  );
}
