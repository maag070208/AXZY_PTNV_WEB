import { useState } from "react";
import { ITAlert, ITButton, ITChip, ITDivider, ITFlex, ITStack, ITText } from "@axzydev/axzy_ui_system";
import { FaTrash, FaUserPlus } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { useSuccessToast } from "@app/toast/useSuccessToast";
import { PanelCard } from "@shared/ui/panel-card";
import { receptionApi } from "../api/receptionApi";
import type { ReservationDetail } from "../model/types";
import GuestFormDialog from "./GuestFormDialog";

/** Estados en los que ya no se tocan los acompañantes (409 `RESERVATION_LOCKED`). */
const LOCKED = ["CHECKED_OUT", "CANCELLED", "NO_SHOW", "EXPIRED"];

interface Props {
  reservation: ReservationDetail;
  canManage: boolean;
  onChanged: () => void;
}

/** Pestaña Huéspedes: titular (solo lectura) y acompañantes con alta y baja. */
export default function GuestsTab({ reservation, canManage, onChanged }: Props) {
  const { t } = useTranslation("reception");
  const notify = useSuccessToast();
  const [addOpen, setAddOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const companions = reservation.guests ?? [];
  const max = Math.max(0, reservation.adults + reservation.children - 1);
  const locked = LOCKED.includes(reservation.status);
  const full = companions.length >= max;
  const editable = canManage && !locked;

  const remove = async (guestId: string) => {
    setBusyId(guestId);
    setError(null);
    try {
      await receptionApi.removeGuest(reservation.id, guestId);
      notify(t("guests.removed"));
      onChanged();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <ITFlex direction="column" gap={3}>
      {error && (
        <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
          {error}
        </ITAlert>
      )}

      <PanelCard title={t("guests.holder")} description={t("guests.holderHint")}>
        <ITStack spacing={0.5}>
          <ITText className="!text-[13px] font-semibold text-slate-800">{reservation.guestName}</ITText>
          <ITText muted className="!text-[11.5px]">
            {[reservation.guestDocument, reservation.guestPhone, reservation.guestEmail].filter(Boolean).join(" · ") ||
              "—"}
          </ITText>
        </ITStack>
      </PanelCard>

      <PanelCard
        title={t("guests.companions")}
        description={t("guests.companionsHint", { count: companions.length, max })}
        actions={
          editable ? (
            <ITButton
              size="sm"
              variant="outlined"
              color="primary"
              icon={<FaUserPlus size={11} />}
              label={t("guests.add")}
              disabled={full}
              onClick={() => setAddOpen(true)}
            />
          ) : undefined
        }
      >
        {companions.length === 0 ? (
          <ITText muted className="!text-[12.5px]">
            {t("guests.empty")}
          </ITText>
        ) : (
          <ITStack spacing={0} divider={<ITDivider />}>
            {companions.map((guest) => (
              <ITFlex key={guest.id} align="center" justify="between" gap={3} className="py-2.5">
                <ITStack spacing={0.5} className="min-w-0">
                  <ITText className="truncate !text-[13px] font-semibold text-slate-800">{guest.fullName}</ITText>
                  <ITText muted className="truncate !text-[11.5px]">
                    {guest.document || t("guests.noDocument")}
                  </ITText>
                </ITStack>
                <ITFlex align="center" gap={2} className="shrink-0">
                  {guest.isMinor && <ITChip size="sm" variant="soft" color="info" label={t("guests.minor")} />}
                  {editable && (
                    <ITButton
                      size="sm"
                      variant="outlined"
                      color="danger"
                      icon={<FaTrash size={11} />}
                      label={t("guests.remove")}
                      disabled={busyId === guest.id}
                      onClick={() => void remove(guest.id)}
                    />
                  )}
                </ITFlex>
              </ITFlex>
            ))}
          </ITStack>
        )}
      </PanelCard>

      <GuestFormDialog
        open={addOpen}
        reservationId={reservation.id}
        onClose={() => setAddOpen(false)}
        onSaved={() => {
          setAddOpen(false);
          onChanged();
        }}
      />
    </ITFlex>
  );
}
