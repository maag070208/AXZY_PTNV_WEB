import { useCallback, useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { ITAlert, ITButton, ITChip, ITDataTable, ITStack, ITText } from "@axzydev/axzy_ui_system";
import type { Column } from "@axzydev/axzy_ui_system";
import { useTranslation } from "react-i18next";
import type { RootState } from "@app/store";
import { useSuccessToast } from "@app/toast/useSuccessToast";
import { dyn } from "@shared/i18n/dyn";
import { ConfirmDialog } from "@shared/ui/confirm-dialog";
import { PanelCard } from "@shared/ui/panel-card";
import { receptionApi } from "../api/receptionApi";
import { useServerTable } from "../model/useAdminData";
import { useRoomTypeOptions } from "../model/useRoomTypeOptions";
import { useReceptionLive } from "../model/useReceptionLive";
import { WAITLIST_STATUSES, type WaitlistRow, type WaitlistStatus } from "../model/types";
import { fmtDateTime, fmtDay } from "../lib";
import WaitlistFormDialog from "./WaitlistFormDialog";

const STATUS_COLOR: Record<WaitlistStatus, "warning" | "info" | "success" | "gray" | "danger"> = {
  WAITING: "warning",
  OFFERED: "info",
  BOOKED: "success",
  EXPIRED: "gray",
  CANCELLED: "danger",
};

interface Props {
  /** Cada incremento abre el alta (el botón vive en la cabecera de la página). */
  newSignal: number;
  canManage: boolean;
  onOpenReservation: (id: string) => void;
}

/** Lista de espera por tipo y fechas: alta, cancelar y enlace a la reserva ofrecida. */
export default function WaitlistPanel({ newSignal, canManage, onOpenReservation }: Props) {
  const { t } = useTranslation("reception");
  const tt = dyn(t);
  const notify = useSuccessToast();
  const userId = useSelector((s: RootState) => s.auth.user?.id);
  const fetchData = useServerTable<WaitlistRow>(receptionApi.waitlistTable);
  const { types } = useRoomTypeOptions(true);
  const [reloadKey, setReloadKey] = useState(0);
  const reload = useCallback(() => setReloadKey((key) => key + 1), []);
  const [formOpen, setFormOpen] = useState(false);
  const [cancelling, setCancelling] = useState<WaitlistRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Una oferta (o su vencimiento) cambia la lista: refresca sin esperar al usuario.
  useReceptionLive((event) => {
    if (event.actorId === userId || event.type !== "WAITLIST_OFFERED") return;
    notify(tt("live.waitlistOffered", { folio: event.folio, guest: event.guestName }));
    reload();
  });

  useEffect(() => {
    if (newSignal > 0) setFormOpen(true);
  }, [newSignal]);

  const cancel = async () => {
    if (!cancelling) return;
    setBusy(true);
    setError(null);
    try {
      await receptionApi.cancelWaitlist(cancelling.id);
      notify(t("waitlist.cancelDone"));
      setCancelling(null);
      reload();
    } catch (err) {
      setError((err as Error).message);
      setCancelling(null);
    } finally {
      setBusy(false);
    }
  };

  const columns: Column<WaitlistRow>[] = useMemo(
    () => [
      {
        key: "guest",
        label: t("list.columns.guest"),
        type: "string",
        width: 230,
        filter: true,
        sortable: true,
        render: (row) => (
          <ITStack spacing={0.25}>
            <ITText className="truncate !text-[13px] font-semibold text-slate-800">{row.guestName}</ITText>
            <ITText muted className="truncate !text-[11px]">
              {row.guestPhone || row.guestEmail || "—"}
            </ITText>
          </ITStack>
        ),
      },
      {
        key: "roomType",
        label: t("form.roomType"),
        type: "catalog",
        width: 180,
        filter: "catalog",
        sortable: true,
        catalogOptions: { data: types.map((item) => ({ id: item.id, name: item.name })) },
        render: (row) => <ITText className="!text-[12px]">{row.roomType.name}</ITText>,
      },
      {
        key: "arrivalDate",
        label: t("list.columns.arrival"),
        type: "date",
        width: 120,
        filter: "date-range",
        sortable: true,
        render: (row) => <ITText className="!text-[12px] tabular-nums">{fmtDay(row.arrivalDate)}</ITText>,
      },
      {
        key: "departureDate",
        label: t("list.columns.departure"),
        type: "date",
        width: 120,
        sortable: false,
        render: (row) => <ITText className="!text-[12px] tabular-nums">{fmtDay(row.departureDate)}</ITText>,
      },
      {
        key: "status",
        label: t("list.columns.status"),
        type: "catalog",
        width: 150,
        filter: "catalog",
        sortable: true,
        catalogOptions: { data: WAITLIST_STATUSES.map((status) => ({ id: status, name: tt(`waitlist.status.${status}`) })) },
        render: (row) => (
          <ITStack spacing={0.25}>
            <ITChip size="sm" variant="soft" color={STATUS_COLOR[row.status]} label={tt(`waitlist.status.${row.status}`)} />
            {row.status === "OFFERED" && row.offerExpiresAt && (
              <ITText muted className="!text-[10.5px]">
                {t("waitlist.offerUntil", { date: fmtDateTime(row.offerExpiresAt) })}
              </ITText>
            )}
          </ITStack>
        ),
      },
      {
        key: "createdAt",
        label: t("waitlist.createdAt"),
        type: "date",
        width: 150,
        sortable: true,
        render: (row) => <ITText className="!text-[12px] tabular-nums">{fmtDateTime(row.createdAt)}</ITText>,
      },
      {
        key: "actions",
        label: "",
        type: "string",
        width: 220,
        sortable: false,
        render: (row) => {
          const reservationId = row.reservation?.id;
          return (
            <div className="flex gap-2" onClick={(event) => event.stopPropagation()}>
              {reservationId && (
                <ITButton
                  size="sm"
                  variant="outlined"
                  color="primary"
                  label={row.reservation?.folio ?? t("waitlist.openReservation")}
                  onClick={() => onOpenReservation(reservationId)}
                />
              )}
              {canManage && (row.status === "WAITING" || row.status === "OFFERED") && (
                <ITButton size="sm" variant="outlined" color="danger" label={t("waitlist.cancel")} onClick={() => setCancelling(row)} />
              )}
            </div>
          );
        },
      },
    ],
    [t, tt, types, canManage, onOpenReservation]
  );

  return (
    <>
      {error && (
        <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
          {error}
        </ITAlert>
      )}
      <PanelCard title={t("waitlist.title")} description={t("waitlist.description")}>
        <ITDataTable
          showViewToggle={false}
          columns={columns as unknown as Column<Record<string, unknown>>[]}
          fetchData={fetchData as never}
          reloadTrigger={reloadKey}
          size="lg"
          defaultItemsPerPage={25}
          itemsPerPageOptions={[25, 50, 100]}
          layout="fixed"
          density="compact"
          rowHeight={56}
        />
      </PanelCard>
      <WaitlistFormDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          reload();
        }}
      />
      <ConfirmDialog
        isOpen={cancelling !== null}
        onClose={() => setCancelling(null)}
        onConfirm={() => void cancel()}
        title={t("waitlist.cancelTitle")}
        message={t("waitlist.cancelMessage", { guest: cancelling?.guestName ?? "" })}
        confirmLabel={t("waitlist.cancel")}
        cancelLabel={t("detail.keep")}
        variant="danger"
        loading={busy}
      />
    </>
  );
}
