import { ITFlex, ITText } from "@axzydev/axzy_ui_system";
import { useTranslation } from "react-i18next";
import { dyn } from "@shared/i18n/dyn";
import { moneyIn, type MetricsPayment } from "../../shared";

/** Cobros o reembolsos agrupados por método y moneda. */
export default function PaymentsList({ rows, empty }: { rows: MetricsPayment[]; empty: string }) {
  const { t } = useTranslation("reception");
  const tt = dyn(t);
  if (rows.length === 0) {
    return (
      <ITText muted className="!text-[12.5px]">
        {empty}
      </ITText>
    );
  }
  return (
    <ITFlex direction="column" gap={1}>
      {rows.map((row) => (
        <ITFlex key={`${row.method}-${row.currency}`} justify="between" gap={3}>
          <ITText className="!text-[12.5px]">{tt(`payment.method.${row.method}`)}</ITText>
          <ITText className="!text-[12.5px] font-bold tabular-nums">{moneyIn(row.amount, row.currency)}</ITText>
        </ITFlex>
      ))}
    </ITFlex>
  );
}
