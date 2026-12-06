import { ITGrid, ITStack, ITText } from "@axzydev/axzy_ui_system";
import { useTranslation } from "react-i18next";
import { KpiTile } from "@shared/ui/kpi-tile";
import type { CashSessionSummary } from "../model/types";
import { moneyIn } from "../lib";

interface Props {
  session: CashSessionSummary;
}

/** Totales de una caja por método y moneda, con esperado/contado/diferencia si ya cerró. */
export default function CashSummaryBody({ session }: Props) {
  const { t } = useTranslation("reception");
  const { totals } = session;
  return (
    <ITStack spacing={2}>
      <ITText muted className="!text-[12px]">
        {t("cash.rate", { rate: session.usdRate })} · {t("cash.opening", { mxn: moneyIn(session.openingMxn, "MXN"), usd: moneyIn(session.openingUsd, "USD") })}
      </ITText>
      <ITGrid container columns={12} spacing={3}>
        <ITGrid item xs={6} md={3}>
          <KpiTile size="sm" label={t("cash.totals.cash")} value={moneyIn(totals.cashMxn, "MXN")} hint={moneyIn(totals.cashUsd, "USD")} tone="emerald" />
        </ITGrid>
        <ITGrid item xs={6} md={3}>
          <KpiTile size="sm" label={t("cash.totals.card")} value={moneyIn(totals.cardMxn, "MXN")} hint={moneyIn(totals.cardUsd, "USD")} tone="sky" />
        </ITGrid>
        <ITGrid item xs={6} md={3}>
          <KpiTile size="sm" label={t("cash.totals.transfer")} value={moneyIn(totals.transferMxn, "MXN")} hint={moneyIn(totals.transferUsd, "USD")} tone="violet" />
        </ITGrid>
        <ITGrid item xs={6} md={3}>
          <KpiTile size="sm" label={t("cash.totals.refunds")} value={moneyIn(totals.refundsCashMxn, "MXN")} hint={moneyIn(totals.refundsCashUsd, "USD")} tone="rose" />
        </ITGrid>
      </ITGrid>
      {session.status === "CLOSED" && (
        <ITStack spacing={0.5}>
          <ITText className="!text-[12.5px] font-semibold text-slate-800">
            {t("cash.closedLine.mxn", {
              expected: moneyIn(session.expectedMxn, "MXN"),
              counted: moneyIn(session.countedMxn, "MXN"),
              difference: moneyIn(session.differenceMxn, "MXN"),
            })}
          </ITText>
          <ITText className="!text-[12.5px] font-semibold text-slate-800">
            {t("cash.closedLine.usd", {
              expected: moneyIn(session.expectedUsd, "USD"),
              counted: moneyIn(session.countedUsd, "USD"),
              difference: moneyIn(session.differenceUsd, "USD"),
            })}
          </ITText>
          {session.differenceReason && (
            <ITText muted className="!text-[12px]">
              {t("cash.differenceReason", { reason: session.differenceReason })}
            </ITText>
          )}
        </ITStack>
      )}
    </ITStack>
  );
}
