import { ITAlert, ITButton, ITFlex, ITText } from "@axzydev/axzy_ui_system";
import { FaHourglassHalf } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import type { Quote } from "../model/types";
import { resolveChoice } from "../model/quoteChoice";
import { fmtDay, moneyIn } from "../lib";
import PolicyLine from "./PolicyLine";

interface CardProps {
  name: string;
  selected: boolean;
  disabled?: boolean;
  title: string;
  total: string;
  children?: React.ReactNode;
  onClick: () => void;
}

function OptionCard({ name, selected, disabled, title, total, children, onClick }: CardProps) {
  return (
    <button
      type="button"
      name={name}
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={`w-full rounded-xl border p-3 text-left transition ${
        selected ? "border-[var(--color-primary)] ring-2 ring-[color-mix(in_srgb,var(--color-primary)_25%,transparent)]" : "border-slate-200 hover:border-slate-300"
      } ${disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
    >
      <ITFlex align="center" justify="between" gap={2}>
        <ITText className="!text-[13px] font-semibold text-slate-800">{title}</ITText>
        <ITText className="!text-[13px] font-bold tabular-nums">{total}</ITText>
      </ITFlex>
      {children}
    </button>
  );
}

interface Props {
  /** Prefijo de los `name` de las tarjetas (los E2E las localizan por `name`). */
  prefix: string;
  quote: Quote | null;
  loading: boolean;
  error: string | null;
  choice: string;
  onChoose: (choice: string) => void;
  /** Si se da, el agotado ofrece «Agregar a lista de espera». */
  onWaitlist?: () => void;
}

/**
 * Cotización del tipo y las fechas elegidas: «Agotado» con la noche y atajo a
 * la lista de espera, o las tarjetas de tarifas y paquetes (total, desglose por
 * noche, mínimo y política) más la opción de tarifa manual.
 */
export default function QuotePicker({ prefix, quote, loading, error, choice, onChoose, onWaitlist }: Props) {
  const { t } = useTranslation("reception");
  const resolved = resolveChoice(quote, choice);

  if (loading && !quote) {
    return (
      <ITText muted className="mt-2 !text-[11.5px]">
        {t("quote.loading")}
      </ITText>
    );
  }
  if (error) {
    return (
      <ITText muted className="mt-2 !text-[11.5px]">
        {t("quote.error")}
      </ITText>
    );
  }
  if (!quote) return null;

  if (!quote.available) {
    return (
      <ITAlert variant="warning" className="mt-3">
        <ITFlex align="center" justify="between" gap={3} wrap="wrap">
          <ITText className="!text-[12.5px]">
            <span className="font-bold">{t("quote.soldOut")}</span>{" "}
            {quote.soldOutNight ? t("quote.soldOutNight", { date: fmtDay(quote.soldOutNight) }) : ""}
          </ITText>
          {onWaitlist && (
            <ITButton
              size="sm"
              variant="outlined"
              color="warning"
              icon={<FaHourglassHalf size={11} />}
              label={t("quote.addToWaitlist")}
              onClick={onWaitlist}
            />
          )}
        </ITFlex>
      </ITAlert>
    );
  }

  const manualSelected = resolved.kind === "manual";

  return (
    <ITFlex direction="column" gap={2} className="mt-3">
      <ITText className="!text-[12.5px] font-semibold text-slate-700">{t("quote.title")}</ITText>
      {quote.rates.map((rate) => (
        <OptionCard
          key={rate.rateId}
          name={`${prefix}Rate`}
          selected={resolved.kind === "rate" && resolved.rate.rateId === rate.rateId}
          disabled={!rate.minNightsOk}
          title={rate.name}
          total={moneyIn(rate.total, rate.currency)}
          onClick={() => onChoose(`rate:${rate.rateId}`)}
        >
          {!rate.minNightsOk && (
            <ITText className="!text-[11.5px] text-amber-700">{t("quote.minNightsNotMet")}</ITText>
          )}
          <PolicyLine policy={rate.policy} />
          <details className="mt-1" onClick={(event) => event.stopPropagation()}>
            <summary className="cursor-pointer text-[11.5px] text-slate-500">{t("quote.breakdown")}</summary>
            <ul className="m-0 mt-1 list-none p-0 text-[11.5px] text-slate-600">
              {rate.nightly.map((night) => (
                <li key={night.date} className="flex justify-between tabular-nums">
                  <span>{fmtDay(night.date)}</span>
                  <span>{moneyIn(night.amount, rate.currency)}</span>
                </li>
              ))}
            </ul>
          </details>
        </OptionCard>
      ))}
      {quote.packages.map((pkg) => (
        <OptionCard
          key={pkg.packageId}
          name={`${prefix}Package`}
          selected={resolved.kind === "package" && resolved.pkg.packageId === pkg.packageId}
          title={`${t("quote.package")}: ${pkg.name}`}
          total={moneyIn(pkg.price, pkg.currency)}
          onClick={() => onChoose(`package:${pkg.packageId}`)}
        >
          {pkg.includes && (
            <ITText muted className="!text-[11.5px]">
              {t("quote.includes", { includes: pkg.includes })}
            </ITText>
          )}
          <PolicyLine policy={pkg.policy} />
        </OptionCard>
      ))}
      <OptionCard
        name={`${prefix}Manual`}
        selected={manualSelected}
        title={t("quote.manual")}
        total=""
        onClick={() => onChoose("manual")}
      >
        <ITText muted className="!text-[11.5px]">
          {t("quote.manualHint")}
        </ITText>
      </OptionCard>
    </ITFlex>
  );
}
