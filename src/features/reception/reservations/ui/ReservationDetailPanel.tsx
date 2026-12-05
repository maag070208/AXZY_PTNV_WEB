import { useState, type ReactNode } from "react";
import {
  ITAlert,
  ITButton,
  ITCard,
  ITFlex,
  ITGrid,
  ITStack,
  ITText,
} from "@axzydev/axzy_ui_system";
import { FaBan, FaCheck, FaConciergeBell, FaDoorClosed, FaDoorOpen, FaPen } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { dyn } from "@shared/i18n/dyn";
import { useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { useCan } from "@entities/user";
import type { RootState } from "@app/store";
import { useSuccessToast } from "@app/toast/useSuccessToast";
import { ConfirmDialog } from "@shared/ui/confirm-dialog";
import { PanelCard } from "@shared/ui/panel-card";
import { receptionApi } from "../api/receptionApi";
import { useReservationDetail } from "../model/useReservationDetail";
import { liveLabelKey, useReceptionLive } from "../model/useReceptionLive";
import { RESERVATION_OPEN_STATUSES } from "../model/types";
import { fmtDateTime, fmtDay, labelOf, money } from "../lib";
import ReservationStatusChip from "./ReservationStatusChip";
import CheckInDialog from "./CheckInDialog";
import ReservationFormDialog from "./ReservationFormDialog";

function InfoRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <ITFlex justify="between" align="start" gap={3}>
      <ITText muted className="!text-[12px]">
        {label}
      </ITText>
      <ITText className="break-all text-right !text-[13px] font-semibold text-slate-800">{value}</ITText>
    </ITFlex>
  );
}

/** Detalle de la reserva con la barra de acciones pegada arriba. */
export default function ReservationDetailPanel() {
  const { t } = useTranslation("reception");
  const tt = dyn(t);
  const { id } = useParams<{ id: string }>();
  const notify = useSuccessToast();
  const canManage = useCan("reception.manage");
  const { data, error, loading, reload } = useReservationDetail(id);
  const userId = useSelector((s: RootState) => s.auth.user?.id);

  useReceptionLive((event) => {
    if (event.actorId === userId || event.reservationId !== id) return;
    notify(tt(liveLabelKey(event), { folio: event.folio, guest: event.guestName }));
    reload();
  });

  const [checkInOpen, setCheckInOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const checkOut = async () => {
    if (!data) return;
    setBusy(true);
    setActionError(null);
    try {
      await receptionApi.checkOut(data.id);
      notify(t("detail.checkOutDone"));
      reload();
    } catch (err) {
      setActionError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    if (!data) return;
    setBusy(true);
    setActionError(null);
    try {
      await receptionApi.confirm(data.id);
      notify(t("detail.confirmDone"));
      reload();
    } catch (err) {
      setActionError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const checkIn = async () => {
    if (!data) return;
    // La reserva ya tiene habitación apartada: el check-in la usa sin diálogo.
    if (!data.room) {
      setCheckInOpen(true);
      return;
    }
    setBusy(true);
    setActionError(null);
    try {
      await receptionApi.checkIn(data.id);
      notify(t("checkIn.done"));
      reload();
    } catch (err) {
      setActionError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    if (!data) return;
    setBusy(true);
    setActionError(null);
    try {
      await receptionApi.cancel(data.id, null);
      notify(t("detail.cancelDone"));
      setCancelOpen(false);
      reload();
    } catch (err) {
      setActionError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (!data) {
    if (loading) return null;
    return <ITAlert variant="error">{error ?? t("detail.notFound")}</ITAlert>;
  }

  const editable = canManage && RESERVATION_OPEN_STATUSES.includes(data.status);
  const canCheckOut = canManage && data.status === "CHECKED_IN";
  const guests = [t("detail.adults", { count: data.adults }), t("detail.children", { count: data.children })].join(
    " · "
  );

  return (
    <ITFlex direction="column" gap={4}>
      {(actionError || error) && (
        <ITAlert variant="error" dismissible onDismiss={() => setActionError(null)}>
          {actionError ?? error}
        </ITAlert>
      )}

      <ITCard className="bento-rise sticky top-2 z-20" contentClassName="!px-4 !py-3">
        <ITFlex align="center" justify="between" gap={3} wrap="wrap">
          <ITFlex align="center" gap={2} className="min-w-0">
            <ITText
              as="span"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
              style={{
                color: "var(--color-primary-900)",
                backgroundColor: "color-mix(in srgb, var(--color-primary-900) 10%, transparent)",
              }}
            >
              <FaConciergeBell size={15} />
            </ITText>
            <ITStack spacing={0.5} className="min-w-0">
              <ITFlex align="center" gap={2} wrap="wrap">
                <ITText className="font-mono !text-[13px] font-bold text-slate-800">{data.folio}</ITText>
                <ReservationStatusChip status={data.status} />
              </ITFlex>
              <ITText muted className="truncate !text-[11.5px]">
                {data.guestName}
                {data.room ? ` · ${t("home.room", { number: data.room.number })}` : ""}
              </ITText>
            </ITStack>
          </ITFlex>

          <ITFlex align="center" gap={2} wrap="wrap" className="shrink-0">
            {editable && (
              <ITButton
                size="sm"
                variant="outlined"
                color="gray"
                icon={<FaPen size={11} />}
                label={t("detail.edit")}
                onClick={() => setFormOpen(true)}
              />
            )}
            {canManage && data.status === "PENDING" && (
              <ITButton
                size="sm"
                variant="filled"
                color="primary"
                icon={<FaCheck size={11} />}
                label={t("detail.confirm")}
                disabled={busy}
                onClick={() => void confirm()}
              />
            )}
            {editable && (
              <ITButton
                size="sm"
                variant="filled"
                color="success"
                icon={<FaDoorOpen size={11} />}
                label={t("detail.checkIn")}
                disabled={busy}
                onClick={() => void checkIn()}
              />
            )}
            {canCheckOut && (
              <ITButton
                size="sm"
                variant="filled"
                color="primary"
                icon={<FaDoorClosed size={11} />}
                label={t("detail.checkOut")}
                disabled={busy}
                onClick={() => void checkOut()}
              />
            )}
            {editable && (
              <ITButton
                size="sm"
                variant="outlined"
                color="danger"
                icon={<FaBan size={11} />}
                label={t("detail.cancel")}
                onClick={() => setCancelOpen(true)}
              />
            )}
          </ITFlex>
        </ITFlex>
      </ITCard>

      <ITGrid container columns={12} spacing={3}>
        <ITGrid item xs={12} md={4}>
          <PanelCard title={t("detail.contact")}>
            <ITStack spacing={2}>
              <InfoRow label={t("form.guest")} value={data.guestName} />
              <InfoRow label={t("form.phone")} value={data.guestPhone || "—"} />
              <InfoRow label={t("form.email")} value={data.guestEmail || "—"} />
              <InfoRow label={t("form.document")} value={data.guestDocument || "—"} />
            </ITStack>
          </PanelCard>
        </ITGrid>

        <ITGrid item xs={12} md={4}>
          <PanelCard title={t("detail.stay")}>
            <ITStack spacing={2}>
              <InfoRow label={t("detail.arrival")} value={fmtDay(data.arrivalDate)} />
              <InfoRow label={t("detail.departure")} value={fmtDay(data.departureDate)} />
              <InfoRow label={t("detail.nights")} value={t("detail.nights", { count: data.nights })} />
              <InfoRow label={t("detail.guests")} value={guests} />
              {data.createdAt && <InfoRow label={t("detail.createdAt")} value={fmtDateTime(data.createdAt)} />}
            </ITStack>
          </PanelCard>
        </ITGrid>

        <ITGrid item xs={12} md={4}>
          <PanelCard title={t("detail.room")}>
            <ITStack spacing={2}>
              <InfoRow
                label={t("list.columns.room")}
                value={data.room ? `${data.room.number}${labelOf(data.room.type) ? ` · ${labelOf(data.room.type)}` : ""}` : t("detail.noRoom")}
              />
              <InfoRow
                label={t("detail.roomType")}
                value={data.roomType?.name ?? t("detail.noRoomType")}
              />
              <InfoRow label={t("detail.rate")} value={money(data.nightlyRate)} />
              <InfoRow label={t("detail.total")} value={money(data.totalAmount)} />
              {data.status === "PENDING" && data.holdExpiresAt && (
                <InfoRow label={t("detail.holdUntil")} value={fmtDateTime(data.holdExpiresAt)} />
              )}
              {data.checkedInAt && <InfoRow label={t("detail.checkedInAt")} value={fmtDateTime(data.checkedInAt)} />}
              {data.checkedOutAt && <InfoRow label={t("detail.checkedOutAt")} value={fmtDateTime(data.checkedOutAt)} />}
              {data.cancelledAt && <InfoRow label={t("detail.cancelledAt")} value={fmtDateTime(data.cancelledAt)} />}
            </ITStack>
          </PanelCard>
        </ITGrid>
      </ITGrid>

      <CheckInDialog
        open={checkInOpen}
        reservation={data}
        onClose={() => setCheckInOpen(false)}
        onDone={() => {
          setCheckInOpen(false);
          reload();
        }}
      />

      <ReservationFormDialog
        open={formOpen}
        reservation={data}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          reload();
        }}
      />

      <ConfirmDialog
        isOpen={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onConfirm={() => void cancel()}
        title={t("detail.cancelTitle")}
        message={t("detail.cancelMessage", { folio: data.folio })}
        confirmLabel={t("detail.cancelConfirm")}
        cancelLabel={t("detail.keep")}
        variant="danger"
        loading={busy}
      />
    </ITFlex>
  );
}
