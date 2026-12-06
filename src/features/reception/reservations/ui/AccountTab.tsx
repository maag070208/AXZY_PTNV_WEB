import { useState } from "react";
import { ITAlert, ITButton, ITChip, ITDivider, ITFlex, ITGrid, ITStack, ITText } from "@axzydev/axzy_ui_system";
import { FaBan, FaFileInvoice, FaPlusCircle, FaUndo } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { dyn } from "@shared/i18n/dyn";
import { KpiTile } from "@shared/ui/kpi-tile";
import { useDayClosed } from "../model/useBusinessDay";
import { PanelCard } from "@shared/ui/panel-card";
import type { ReservationAccount, ReservationChargeRow, ReservationPaymentRow } from "../model/types";
import { fmtDateTime, moneyIn, num } from "../lib";
import ChargeDialog from "./ChargeDialog";
import RefundDialog from "./RefundDialog";
import TaxProfileDialog from "./TaxProfileDialog";
import VoidChargeDialog from "./VoidChargeDialog";

/** Estados en los que la cuenta ya no admite cargos nuevos (409 `RESERVATION_LOCKED`). */
const LOCKED = ["CANCELLED", "EXPIRED", "CHECKED_OUT"];

interface Props {
  reservationId: string;
  status: string;
  account: ReservationAccount | null;
  error: string | null;
  canManage: boolean;
  canRefund: boolean;
  onChanged: () => void;
}

/**
 * Pestaña Cuenta: hospedaje, cargos (agregar / anular), pagos con sus
 * reembolsos, datos fiscales y saldo. Todas las cifras vienen de la cuenta del
 * API (una sola fórmula); aquí solo se muestran.
 */
export default function AccountTab({ reservationId, status, account, error, canManage, canRefund, onChanged }: Props) {
  const { t } = useTranslation("reception");
  const tt = dyn(t);
  const [chargeOpen, setChargeOpen] = useState(false);
  const [voiding, setVoiding] = useState<ReservationChargeRow | null>(null);
  const [refunding, setRefunding] = useState<ReservationPaymentRow | null>(null);
  const [taxOpen, setTaxOpen] = useState(false);
  const dayClosed = useDayClosed();
  const closedHint = dayClosed ? t("businessDay.disabledHint") : undefined;

  if (!account) {
    return error ? <ITAlert variant="error">{error}</ITAlert> : null;
  }

  const { currency, totals } = account;
  const balance = num(totals.balance);
  const locked = LOCKED.includes(status);

  return (
    <ITFlex direction="column" gap={3}>
      {error && <ITAlert variant="error">{error}</ITAlert>}

      <ITGrid container columns={12} spacing={3}>
        <ITGrid item xs={6} md={3}>
          <KpiTile label={t("account.lodging")} value={moneyIn(account.lodging, currency)} tone="sky" />
        </ITGrid>
        <ITGrid item xs={6} md={3}>
          <KpiTile label={t("account.charges")} value={moneyIn(totals.charges, currency)} tone="violet" />
        </ITGrid>
        <ITGrid item xs={6} md={3}>
          <KpiTile
            label={t("account.paid")}
            value={moneyIn(num(totals.paid) - num(totals.refunded), currency)}
            tone="emerald"
            hint={num(totals.refunded) > 0 ? t("account.refundedHint", { amount: moneyIn(totals.refunded, currency) }) : undefined}
          />
        </ITGrid>
        <ITGrid item xs={6} md={3}>
          <KpiTile
            label={t("account.balance")}
            value={moneyIn(balance, currency)}
            tone={balance > 0 ? "amber" : "emerald"}
            hint={balance > 0 ? t("account.balanceDue") : t("account.settled")}
          />
        </ITGrid>
      </ITGrid>

      <PanelCard
        title={t("account.chargesTitle")}
        description={t("account.chargesDescription")}
        actions={
          canManage && !locked ? (
            <ITButton
              size="sm"
              variant="outlined"
              color="primary"
              icon={<FaPlusCircle size={11} />}
              label={t("account.addCharge")}
              disabled={dayClosed}
              title={closedHint}
              onClick={() => setChargeOpen(true)}
            />
          ) : undefined
        }
      >
        {account.charges.length === 0 ? (
          <ITText muted className="!text-[12.5px]">
            {t("account.noCharges")}
          </ITText>
        ) : (
          <ITStack spacing={0} divider={<ITDivider />}>
            {account.charges.map((charge) => (
              <ITFlex key={charge.id} align="center" justify="between" gap={3} wrap="wrap" className="py-2.5">
                <ITStack spacing={0.5} className="min-w-0">
                  <ITText
                    className={`truncate !text-[13px] font-semibold ${charge.voidedAt ? "text-slate-400 line-through" : "text-slate-800"}`}
                  >
                    {charge.description}
                  </ITText>
                  <ITText muted className="truncate !text-[11.5px]">
                    {[
                      tt(`charge.types.${charge.type}`),
                      `${charge.quantity} × ${moneyIn(charge.unitAmount, currency)}`,
                      fmtDateTime(charge.createdAt),
                      charge.createdBy?.name,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </ITText>
                  {charge.voidedAt && (
                    <ITText muted className="!text-[11.5px]">
                      {t("account.voidedInfo", {
                        reason: charge.voidReason ?? "—",
                        by: charge.voidedBy?.name ?? "—",
                      })}
                    </ITText>
                  )}
                </ITStack>
                <ITFlex align="center" gap={2} className="shrink-0">
                  <ITText
                    className={`!text-[13px] font-bold tabular-nums ${charge.voidedAt ? "text-slate-400 line-through" : "text-slate-800"}`}
                  >
                    {moneyIn(charge.amount, currency)}
                  </ITText>
                  {charge.voidedAt ? (
                    <ITChip size="sm" variant="soft" color="gray" label={t("account.voided")} />
                  ) : (
                    canManage &&
                    !locked && (
                      <ITButton
                        size="sm"
                        variant="outlined"
                        color="danger"
                        icon={<FaBan size={11} />}
                        label={t("account.void")}
                        disabled={dayClosed}
                        title={closedHint}
                        onClick={() => setVoiding(charge)}
                      />
                    )
                  )}
                </ITFlex>
              </ITFlex>
            ))}
          </ITStack>
        )}
      </PanelCard>

      <PanelCard title={t("account.paymentsTitle")} description={t("account.paymentsDescription")}>
        {account.payments.length === 0 ? (
          <ITText muted className="!text-[12.5px]">
            {t("account.noPayments")}
          </ITText>
        ) : (
          <ITStack spacing={0} divider={<ITDivider />}>
            {account.payments.map((payment) => (
              <ITStack key={payment.id} spacing={1} className="py-2.5">
                <ITFlex align="center" justify="between" gap={3} wrap="wrap">
                  <ITStack spacing={0.5} className="min-w-0">
                    <ITFlex align="center" gap={2}>
                      <ITText className="font-mono !text-[12.5px] font-bold text-slate-800">{payment.folio}</ITText>
                      <ITChip size="sm" variant="soft" color="info" label={tt(`payment.method.${payment.method}`)} />
                    </ITFlex>
                    <ITText muted className="truncate !text-[11.5px]">
                      {[
                        fmtDateTime(payment.createdAt),
                        payment.createdBy?.name,
                        payment.cashSessionFolio ? t("account.cashSession", { folio: payment.cashSessionFolio }) : null,
                        payment.reference ? t("account.reference", { reference: payment.reference }) : null,
                        payment.currency !== currency
                          ? t("account.converted", {
                              amount: moneyIn(payment.amount, payment.currency),
                              rate: payment.exchangeRate,
                            })
                          : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </ITText>
                  </ITStack>
                  <ITFlex align="center" gap={2} className="shrink-0">
                    <ITText className="!text-[13px] font-bold tabular-nums text-slate-800">
                      {moneyIn(payment.appliedAmount, currency)}
                    </ITText>
                    {canRefund && (
                      <ITButton
                        size="sm"
                        variant="outlined"
                        color="danger"
                        icon={<FaUndo size={11} />}
                        label={t("account.refund")}
                        disabled={dayClosed}
                        title={closedHint}
                        onClick={() => setRefunding(payment)}
                      />
                    )}
                  </ITFlex>
                </ITFlex>
                {payment.refunds.map((refund) => (
                  <ITFlex key={refund.id} align="center" justify="between" gap={3} className="pl-4">
                    <ITText muted className="truncate !text-[11.5px]">
                      {t("account.refundLine", {
                        method: tt(`payment.method.${refund.method}`),
                        reason: refund.reason,
                        date: fmtDateTime(refund.createdAt),
                      })}
                    </ITText>
                    <ITText className="!text-[12px] font-semibold tabular-nums text-rose-600">
                      −{moneyIn(refund.appliedAmount, currency)}
                    </ITText>
                  </ITFlex>
                ))}
              </ITStack>
            ))}
          </ITStack>
        )}
      </PanelCard>

      <PanelCard
        title={t("taxProfile.title")}
        description={t("taxProfile.description")}
        icon={<FaFileInvoice size={14} />}
        actions={
          canManage ? (
            <ITButton
              size="sm"
              variant="outlined"
              color="primary"
              label={account.taxProfile ? t("taxProfile.edit") : t("taxProfile.add")}
              onClick={() => setTaxOpen(true)}
            />
          ) : undefined
        }
      >
        {account.taxProfile ? (
          <ITStack spacing={0.5}>
            <ITText className="!text-[13px] font-semibold text-slate-800">
              {account.taxProfile.rfc} · {account.taxProfile.legalName}
            </ITText>
            <ITText muted className="!text-[11.5px]">
              {[
                account.taxProfile.taxRegime,
                account.taxProfile.cfdiUse,
                account.taxProfile.zipCode,
                account.taxProfile.email,
              ]
                .filter(Boolean)
                .join(" · ")}
            </ITText>
          </ITStack>
        ) : (
          <ITText muted className="!text-[12.5px]">
            {t("taxProfile.empty")}
          </ITText>
        )}
      </PanelCard>

      <ChargeDialog
        open={chargeOpen}
        reservationId={reservationId}
        currency={currency}
        onClose={() => setChargeOpen(false)}
        onDone={() => {
          setChargeOpen(false);
          onChanged();
        }}
      />
      <VoidChargeDialog
        open={voiding !== null}
        charge={voiding}
        onClose={() => setVoiding(null)}
        onDone={() => {
          setVoiding(null);
          onChanged();
        }}
      />
      <RefundDialog
        open={refunding !== null}
        payment={refunding}
        onClose={() => setRefunding(null)}
        onDone={() => {
          setRefunding(null);
          onChanged();
        }}
      />
      <TaxProfileDialog
        open={taxOpen}
        reservationId={reservationId}
        profile={account.taxProfile}
        onClose={() => setTaxOpen(false)}
        onDone={() => {
          setTaxOpen(false);
          onChanged();
        }}
      />
    </ITFlex>
  );
}
