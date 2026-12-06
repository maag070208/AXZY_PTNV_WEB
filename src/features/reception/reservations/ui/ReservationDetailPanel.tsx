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
import {
  FaBan,
  FaCashRegister,
  FaCheck,
  FaClock,
  FaConciergeBell,
  FaDoorClosed,
  FaDoorOpen,
  FaExchangeAlt,
  FaFilePdf,
  FaPen,
  FaQrcode,
  FaSun,
  FaUserSlash,
} from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { dyn } from "@shared/i18n/dyn";
import { useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { useCan } from "@entities/user";
import BusinessDayBanner from "./BusinessDayBanner";
import { useDayClosed } from "../model/useBusinessDay";
import type { RootState } from "@app/store";
import { useSuccessToast } from "@app/toast/useSuccessToast";
import { PanelCard } from "@shared/ui/panel-card";
import { TabBar, type TabBarItem } from "@shared/ui/tab-bar";
import { receptionApi } from "../api/receptionApi";
import { useReservationDetail } from "../model/useReservationDetail";
import { liveLabelKey, useReceptionLive } from "../model/useReceptionLive";
import { useReservationAccount } from "../model/useReservationAccount";
import { RESERVATION_OPEN_STATUSES, type ReceiptPdfPayload } from "../model/types";
import { errorCode, fmtDateTime, fmtDay, labelOf, moneyIn, num } from "../lib";
import ReservationStatusChip from "./ReservationStatusChip";
import CheckInDialog from "./CheckInDialog";
import ReservationFormDialog from "./ReservationFormDialog";
import GuestsTab from "./GuestsTab";
import HistoryTab from "./HistoryTab";
import NoShowDialog from "./NoShowDialog";
import MoveRoomDialog from "./MoveRoomDialog";
import LateCheckOutDialog from "./LateCheckOutDialog";
import PassDialog from "./PassDialog";
import AccountTab from "./AccountTab";
import PaymentDialog from "./PaymentDialog";
import EarlyCheckInDialog from "./EarlyCheckInDialog";
import CancelDialog from "./CancelDialog";
import PolicyLine from "./PolicyLine";

type DetailTab = "summary" | "account" | "guests" | "history";

interface PanelProps {
  /** Generador del comprobante PDF (lo inyecta la página desde `@widgets/reports`). */
  onDownloadReceipt?: (payload: ReceiptPdfPayload) => Promise<void>;
}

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
export default function ReservationDetailPanel({ onDownloadReceipt }: PanelProps) {
  const { t } = useTranslation("reception");
  const tt = dyn(t);
  const { id } = useParams<{ id: string }>();
  const notify = useSuccessToast();
  const canManage = useCan("reception.manage");
  const canRefund = useCan("reception.refund");
  const dayClosed = useDayClosed();
  const { data, error, loading, reload } = useReservationDetail(id);
  const { account, error: accountError } = useReservationAccount(id, data);
  const userId = useSelector((s: RootState) => s.auth.user?.id);

  useReceptionLive((event) => {
    if (event.actorId === userId || event.reservationId !== id) return;
    notify(tt(liveLabelKey(event), { folio: event.folio, guest: event.guestName }));
    reload();
  });

  const [checkInOpen, setCheckInOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [noShowOpen, setNoShowOpen] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const [lateOpen, setLateOpen] = useState(false);
  const [passOpen, setPassOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [earlyOpen, setEarlyOpen] = useState(false);
  // Check-out rechazado por saldo pendiente (409 `RESERVATION_BALANCE_DUE`).
  const [balanceDue, setBalanceDue] = useState(false);
  const [tab, setTab] = useState<DetailTab>("summary");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const checkOut = async () => {
    if (!data) return;
    setBusy(true);
    setActionError(null);
    setBalanceDue(false);
    try {
      await receptionApi.checkOut(data.id);
      notify(t("detail.checkOutDone"));
      reload();
    } catch (err) {
      if (errorCode(err) === "RESERVATION_BALANCE_DUE") {
        setBalanceDue(true);
      } else {
        setActionError((err as Error).message);
      }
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

  const toggleEarly = async () => {
    if (!data) return;
    // Activarlo abre el diálogo (cargo opcional); quitar la marca es directo.
    if (!data.earlyCheckIn) {
      setEarlyOpen(true);
      return;
    }
    setBusy(true);
    setActionError(null);
    try {
      await receptionApi.earlyCheckIn(data.id, false);
      notify(t("earlyCheckIn.cleared"));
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
  // Marcas y acciones de Fase 1 según el estado de la reserva.
  const canMove = canManage && ["PENDING", "CONFIRMED", "CHECKED_IN"].includes(data.status);
  const canEarly = canMove;
  const canLate = canManage && ["CONFIRMED", "CHECKED_IN"].includes(data.status);
  const canPass = canManage && RESERVATION_OPEN_STATUSES.includes(data.status);
  const canNoShow = editable;
  const canPay = canManage && !["CANCELLED", "EXPIRED"].includes(data.status);
  const currency = data.currency ?? account?.currency ?? "MXN";
  const tabs: TabBarItem<DetailTab>[] = [
    { id: "summary", label: t("tabs.summary") },
    { id: "account", label: t("tabs.account") },
    { id: "guests", label: t("tabs.guests"), count: data.guests?.length },
    { id: "history", label: t("tabs.history") },
  ];
  const guests = [t("detail.adults", { count: data.adults }), t("detail.children", { count: data.children })].join(
    " · "
  );

  return (
    <ITFlex direction="column" gap={4}>
      <BusinessDayBanner />
      {(actionError || error) && (
        <ITAlert variant="error" dismissible onDismiss={() => setActionError(null)}>
          {actionError ?? error}
        </ITAlert>
      )}

      {balanceDue && (
        <ITAlert variant="warning" dismissible onDismiss={() => setBalanceDue(false)}>
          <ITFlex align="center" justify="between" gap={3} wrap="wrap">
            <ITText className="!text-[12.5px]">
              {t("detail.balanceDue", { amount: moneyIn(num(account?.totals.balance ?? data.balance), currency) })}
            </ITText>
            <ITButton
              size="sm"
              variant="filled"
              color="success"
              icon={<FaCashRegister size={11} />}
              label={t("payment.button")}
              disabled={dayClosed}
              onClick={() => setPayOpen(true)}
            />
          </ITFlex>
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
                disabled={busy || dayClosed}
                title={dayClosed ? t("businessDay.disabledHint") : undefined}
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
                disabled={busy || dayClosed}
                title={dayClosed ? t("businessDay.disabledHint") : undefined}
                onClick={() => void checkIn()}
              />
            )}
            {canPay && (
              <ITButton
                size="sm"
                variant="filled"
                color="success"
                icon={<FaCashRegister size={11} />}
                label={t("payment.button")}
                disabled={dayClosed}
                title={dayClosed ? t("businessDay.disabledHint") : undefined}
                onClick={() => setPayOpen(true)}
              />
            )}
            {onDownloadReceipt && account && (
              <ITButton
                size="sm"
                variant="outlined"
                color="gray"
                icon={<FaFilePdf size={11} />}
                label={t("account.receipt")}
                onClick={() => void onDownloadReceipt({ reservation: data, account })}
              />
            )}
            {canCheckOut && (
              <ITButton
                size="sm"
                variant="filled"
                color="primary"
                icon={<FaDoorClosed size={11} />}
                label={t("detail.checkOut")}
                disabled={busy || dayClosed}
                title={dayClosed ? t("businessDay.disabledHint") : undefined}
                onClick={() => void checkOut()}
              />
            )}
            {canMove && (
              <ITButton
                size="sm"
                variant="outlined"
                color="gray"
                icon={<FaExchangeAlt size={11} />}
                label={t("detail.moveRoom")}
                disabled={dayClosed}
                title={dayClosed ? t("businessDay.disabledHint") : undefined}
                onClick={() => setMoveOpen(true)}
              />
            )}
            {canEarly && (
              <ITButton
                size="sm"
                variant={data.earlyCheckIn ? "filled" : "outlined"}
                color="gray"
                icon={<FaSun size={11} />}
                label={t("detail.earlyCheckIn")}
                disabled={busy || dayClosed}
                title={dayClosed ? t("businessDay.disabledHint") : undefined}
                onClick={() => void toggleEarly()}
              />
            )}
            {canLate && (
              <ITButton
                size="sm"
                variant={data.lateCheckOutTime ? "filled" : "outlined"}
                color="gray"
                icon={<FaClock size={11} />}
                label={t("detail.lateCheckOut")}
                disabled={dayClosed}
                title={dayClosed ? t("businessDay.disabledHint") : undefined}
                onClick={() => setLateOpen(true)}
              />
            )}
            {canPass && (
              <ITButton
                size="sm"
                variant="outlined"
                color="gray"
                icon={<FaQrcode size={11} />}
                label={t("detail.pass")}
                onClick={() => setPassOpen(true)}
              />
            )}
            {canNoShow && (
              <ITButton
                size="sm"
                variant="outlined"
                color="gray"
                icon={<FaUserSlash size={11} />}
                label={t("detail.noShow")}
                disabled={dayClosed}
                title={dayClosed ? t("businessDay.disabledHint") : undefined}
                onClick={() => setNoShowOpen(true)}
              />
            )}
            {editable && (
              <ITButton
                size="sm"
                variant="outlined"
                color="danger"
                icon={<FaBan size={11} />}
                label={t("detail.cancel")}
                disabled={dayClosed}
                title={dayClosed ? t("businessDay.disabledHint") : undefined}
                onClick={() => setCancelOpen(true)}
              />
            )}
          </ITFlex>
        </ITFlex>
      </ITCard>

      <TabBar items={tabs} value={tab} onChange={setTab} />

      {tab === "account" && (
        <AccountTab
          reservationId={data.id}
          status={data.status}
          account={account}
          error={accountError}
          canManage={canManage}
          canRefund={canRefund}
          onChanged={reload}
        />
      )}
      {tab === "guests" && <GuestsTab reservation={data} canManage={canManage} onChanged={reload} />}
      {tab === "history" && <HistoryTab reservationId={data.id} refreshKey={data} />}

      {tab === "summary" && (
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
              {data.rate && <InfoRow label={t("detail.ratePlan")} value={data.rate.name} />}
              {data.package && <InfoRow label={t("detail.package")} value={data.package.name} />}
              <InfoRow label={t("detail.rate")} value={moneyIn(data.nightlyRate, currency)} />
              <InfoRow label={t("detail.total")} value={moneyIn(data.totalAmount, currency)} />
              {account && <InfoRow label={t("account.balance")} value={moneyIn(account.totals.balance, currency)} />}
              {data.status === "PENDING" && data.holdExpiresAt && (
                <InfoRow label={t("detail.holdUntil")} value={fmtDateTime(data.holdExpiresAt)} />
              )}
              {data.checkedInAt && <InfoRow label={t("detail.checkedInAt")} value={fmtDateTime(data.checkedInAt)} />}
              {data.checkedOutAt && <InfoRow label={t("detail.checkedOutAt")} value={fmtDateTime(data.checkedOutAt)} />}
              {data.cancelledAt && <InfoRow label={t("detail.cancelledAt")} value={fmtDateTime(data.cancelledAt)} />}
              {data.earlyCheckIn && <InfoRow label={t("detail.earlyCheckIn")} value={t("detail.yes")} />}
              {data.lateCheckOutTime && <InfoRow label={t("detail.lateCheckOut")} value={data.lateCheckOutTime} />}
              {data.noShowAt && <InfoRow label={t("detail.noShowAt")} value={fmtDateTime(data.noShowAt)} />}
              {data.noShowReason && <InfoRow label={t("detail.noShowReason")} value={data.noShowReason} />}
            </ITStack>
          </PanelCard>
        </ITGrid>

        {((data.pricing?.nights?.length ?? 0) > 0 || data.cancellationPolicy) && (
          <ITGrid item xs={12}>
            <PanelCard title={t("detail.pricing")}>
              <ITStack spacing={2}>
                {(data.pricing?.nights?.length ?? 0) > 0 && (
                  <ITStack spacing={0.5}>
                    <ITText muted className="!text-[11.5px]">
                      {t("detail.pricingNights")}
                    </ITText>
                    {data.pricing?.nights?.map((night) => (
                      <ITFlex key={night.date} justify="between" gap={2} className="max-w-xs">
                        <ITText className="!text-[12px] tabular-nums">{fmtDay(night.date)}</ITText>
                        <ITText className="!text-[12px] font-semibold tabular-nums">{moneyIn(night.amount, currency)}</ITText>
                      </ITFlex>
                    ))}
                  </ITStack>
                )}
                <ITStack spacing={0.5}>
                  <ITText muted className="!text-[11.5px]">
                    {t("detail.policy")}
                  </ITText>
                  <PolicyLine policy={data.cancellationPolicy} />
                </ITStack>
              </ITStack>
            </PanelCard>
          </ITGrid>
        )}
      </ITGrid>
      )}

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

      <NoShowDialog
        open={noShowOpen}
        reservationId={data.id}
        folio={data.folio}
        onClose={() => setNoShowOpen(false)}
        onDone={() => {
          setNoShowOpen(false);
          reload();
        }}
      />

      <MoveRoomDialog
        open={moveOpen}
        reservation={data}
        onClose={() => setMoveOpen(false)}
        onDone={() => {
          setMoveOpen(false);
          reload();
        }}
      />

      <LateCheckOutDialog
        open={lateOpen}
        reservationId={data.id}
        current={data.lateCheckOutTime ?? null}
        currency={currency}
        onClose={() => setLateOpen(false)}
        onDone={() => {
          setLateOpen(false);
          reload();
        }}
      />

      <PaymentDialog
        open={payOpen}
        reservationId={data.id}
        folio={data.folio}
        account={account}
        onClose={() => setPayOpen(false)}
        onDone={() => {
          setPayOpen(false);
          setBalanceDue(false);
          reload();
        }}
      />

      <EarlyCheckInDialog
        open={earlyOpen}
        reservationId={data.id}
        currency={currency}
        onClose={() => setEarlyOpen(false)}
        onDone={() => {
          setEarlyOpen(false);
          reload();
        }}
      />

      <PassDialog
        open={passOpen}
        reservationId={data.id}
        folio={data.folio}
        passCode={data.passCode}
        onClose={() => setPassOpen(false)}
        onChanged={reload}
      />

      <CancelDialog
        open={cancelOpen}
        reservationId={data.id}
        folio={data.folio}
        hasPayments={(account?.totals.paid ?? 0) - (account?.totals.refunded ?? 0) > 0}
        onClose={() => setCancelOpen(false)}
        onDone={(goRefund) => {
          setCancelOpen(false);
          if (goRefund) setTab("account");
          reload();
        }}
        onGoRefund={() => {
          setCancelOpen(false);
          setTab("account");
        }}
      />
    </ITFlex>
  );
}
