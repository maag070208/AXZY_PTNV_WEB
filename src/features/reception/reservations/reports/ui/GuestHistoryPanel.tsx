import { useEffect, useState } from "react";
import { ITAlert, ITButton, ITFlex, ITInput, ITText } from "@axzydev/axzy_ui_system";
import { FaUser } from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { dyn } from "@shared/i18n/dyn";
import { PanelCard } from "@shared/ui/panel-card";
import {
  fmtDay,
  moneyIn,
  receptionApi,
  ReservationStatusChip,
  type GuestHistoryGroup,
} from "../../shared";

const MIN_QUERY = 3;

/** Historial del huésped: búsqueda (≥3 caracteres) y una tarjeta por huésped con sus estancias. */
export default function GuestHistoryPanel() {
  const { t } = useTranslation("reception");
  const tt = dyn(t);
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [groups, setGroups] = useState<GuestHistoryGroup[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const trimmed = query.trim();

  useEffect(() => {
    if (trimmed.length < MIN_QUERY) {
      setGroups(null);
      setError(null);
      return;
    }
    let active = true;
    // Espera a que termine de escribir antes de consultar.
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError(null);
      receptionApi
        .guestHistory(trimmed)
        .then((value) => active && setGroups(value))
        .catch((err: Error) => {
          if (!active) return;
          setGroups(null);
          setError(err.message);
        })
        .finally(() => active && setLoading(false));
    }, 350);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [trimmed]);

  return (
    <ITFlex direction="column" gap={4}>
      <div className="max-w-md">
        <ITInput
          name="guestHistoryQuery"
          label={t("reports.guests.search")}
          placeholder={t("reports.guests.placeholder")}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      {error && <ITAlert variant="error">{error}</ITAlert>}
      {trimmed.length < MIN_QUERY && (
        <ITText muted className="!text-[12.5px]">
          {t("reports.guests.minChars", { count: MIN_QUERY })}
        </ITText>
      )}
      {loading && (
        <ITText muted className="!text-[12.5px]">
          {t("reports.guests.loading")}
        </ITText>
      )}
      {groups && !loading && groups.length === 0 && (
        <ITText muted className="!text-[12.5px]">
          {t("reports.guests.none")}
        </ITText>
      )}
      {groups?.map((group) => (
        <PanelCard
          key={group.key}
          title={group.guestName}
          icon={<FaUser size={13} />}
          description={[group.guestEmail, group.guestPhone].filter(Boolean).join(" · ") || undefined}
        >
          <ITFlex direction="column" gap={3}>
            <ITText className="!text-[12.5px]" data-testid="guest-history-summary">
              {t("reports.guests.summary", {
                stays: group.stays,
                nights: group.nights,
                total: moneyIn(group.totalSpent, "MXN"),
                last: fmtDay(group.lastStay),
              })}
            </ITText>
            <ITFlex direction="column" gap={1}>
              {group.reservations.map((reservation) => (
                <ITFlex key={reservation.id} align="center" justify="between" gap={3} wrap="wrap" className="py-1.5">
                  <ITFlex align="center" gap={2} wrap="wrap">
                    <ITText className="font-mono !text-[12px] font-bold">{reservation.folio}</ITText>
                    <ReservationStatusChip status={reservation.status} />
                    <ITText muted className="!text-[12px]">
                      {fmtDay(reservation.arrivalDate)} → {fmtDay(reservation.departureDate)}
                      {reservation.room ? ` · ${t("home.room", { number: typeof reservation.room === "string" ? reservation.room : (reservation.room.number ?? "") })}` : ""}
                    </ITText>
                  </ITFlex>
                  <ITFlex align="center" gap={3}>
                    <ITText className="!text-[12px] tabular-nums">
                      {moneyIn(reservation.totalAmount, reservation.currency)}
                      {reservation.balance > 0 ? ` · ${tt("reports.guests.balance", { amount: moneyIn(reservation.balance, reservation.currency) })}` : ""}
                    </ITText>
                    <ITButton
                      size="sm"
                      variant="outlined"
                      color="gray"
                      label={t("home.view")}
                      onClick={() => navigate(`/reception/reservations/${reservation.id}`)}
                    />
                  </ITFlex>
                </ITFlex>
              ))}
            </ITFlex>
          </ITFlex>
        </PanelCard>
      ))}
    </ITFlex>
  );
}
