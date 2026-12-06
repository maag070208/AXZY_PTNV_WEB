import { useCallback, useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { ITDataTable, ITStack, ITText } from "@axzydev/axzy_ui_system";
import type { Column } from "@axzydev/axzy_ui_system";
import { useTranslation } from "react-i18next";
import { useSuccessToast } from "@app/toast/useSuccessToast";
import type { RootState } from "@app/store";
import { dyn } from "@shared/i18n/dyn";
import { PanelCard } from "@shared/ui/panel-card";
import { useReceptionReservations } from "../model/useReceptionReservations";
import { liveLabelKey, useReceptionLive } from "../model/useReceptionLive";
import {
  RESERVATION_STATUSES,
  type ReservationDetail,
  type ReservationRow,
  type ReservationStatus,
} from "../model/types";
import { fmtDay, labelOf, moneyIn } from "../lib";
import ReservationStatusChip from "./ReservationStatusChip";
import ReservationFormDialog from "./ReservationFormDialog";
import WalkInDialog from "./WalkInDialog";

interface Props {
  /** Cada incremento abre el diálogo de alta (el botón vive en la cabecera de la página). */
  newSignal?: number;
  /** Cada incremento abre el Walk-in. */
  walkInSignal?: number;
  onOpen: (id: string) => void;
}

/**
 * Lista server-side de reservas. Todos los datos visibles salen del API; los
 * filtros de las columnas viajan con `tableRequest` (folio, huésped, estado,
 * rango de llegada/salida y habitación).
 */
export default function ReservationsPanel({ newSignal = 0, walkInSignal = 0, onOpen }: Props) {
  const { t } = useTranslation("reception");
  const tt = dyn(t);
  const { fetchData } = useReceptionReservations();
  const notify = useSuccessToast();
  const userId = useSelector((s: RootState) => s.auth.user?.id);
  const [reloadKey, setReloadKey] = useState(0);
  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  useReceptionLive((event) => {
    if (event.actorId === userId) return;
    notify(tt(liveLabelKey(event), { folio: event.folio, guest: event.guestName }));
    reload();
  });
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [dialog, setDialog] = useState<{ open: boolean; reservation: ReservationDetail | null }>({
    open: false,
    reservation: null,
  });

  useEffect(() => {
    if (newSignal > 0) setDialog({ open: true, reservation: null });
  }, [newSignal]);

  useEffect(() => {
    if (walkInSignal > 0) setWalkInOpen(true);
  }, [walkInSignal]);

  const columns: Column<ReservationRow>[] = useMemo(() => {
    const tt = dyn(t);
    return [
      {
        key: "folio",
        label: t("list.columns.folio"),
        type: "string",
        width: 120,
        filter: true,
        sortable: true,
        render: (row) => <ITText className="font-mono !text-[12px] font-bold">{row.folio}</ITText>,
      },
      {
        key: "guest",
        label: t("list.columns.guest"),
        type: "string",
        width: 240,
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
        key: "arrivalDate",
        label: t("list.columns.arrival"),
        type: "date",
        width: 110,
        filter: "date-range",
        sortable: true,
        render: (row) => <ITText className="!text-[12px] tabular-nums">{fmtDay(row.arrivalDate)}</ITText>,
      },
      {
        key: "departureDate",
        label: t("list.columns.departure"),
        type: "date",
        width: 110,
        filter: "date-range",
        sortable: true,
        render: (row) => <ITText className="!text-[12px] tabular-nums">{fmtDay(row.departureDate)}</ITText>,
      },
      {
        key: "nights",
        label: t("list.columns.nights"),
        type: "number",
        width: 80,
        // Derivada de las fechas (no es columna): se ordena por llegada/salida.
        sortable: false,
        render: (row) => <ITText className="!text-[12px] tabular-nums">{row.nights}</ITText>,
      },
      {
        key: "room",
        label: t("list.columns.room"),
        type: "string",
        width: 140,
        filter: true,
        sortable: true,
        render: (row) =>
          row.room ? (
            <ITStack spacing={0.25}>
              <ITText className="!text-[12px] font-semibold">{row.room.number}</ITText>
              <ITText muted className="!text-[11px]">{labelOf(row.room.type)}</ITText>
            </ITStack>
          ) : (
            <ITText muted className="!text-[12px]">{t("detail.noRoom")}</ITText>
          ),
      },
      {
        key: "status",
        label: t("list.columns.status"),
        type: "catalog",
        width: 130,
        filter: "catalog",
        sortable: true,
        catalogOptions: {
          data: RESERVATION_STATUSES.map((status: ReservationStatus) => ({ id: status, name: tt(`status.${status}`) })),
        },
        render: (row) => <ReservationStatusChip status={row.status} />,
      },
      {
        key: "totalAmount",
        label: t("list.columns.total"),
        type: "number",
        width: 120,
        sortable: true,
        render: (row) => <ITText className="!text-[12px] font-semibold tabular-nums">{moneyIn(row.totalAmount, row.currency)}</ITText>,
      },
    ];
  }, [t]);

  return (
    <>
      <PanelCard title={t("list.title")} description={t("list.description")}>
        <ITDataTable
          showViewToggle={false}
          columns={columns as unknown as Column<Record<string, unknown>>[]}
          fetchData={fetchData as never}
          reloadTrigger={reloadKey}
          onRowClick={(row) => onOpen(String((row as unknown as ReservationRow).id))}
          size="lg"
          defaultItemsPerPage={25}
          itemsPerPageOptions={[25, 50, 100]}
          layout="fixed"
          density="compact"
          rowHeight={56}
        />
      </PanelCard>

      <WalkInDialog
        open={walkInOpen}
        onClose={() => setWalkInOpen(false)}
        onCreated={(reservation) => {
          setWalkInOpen(false);
          onOpen(reservation.id);
        }}
      />

      <ReservationFormDialog
        open={dialog.open}
        reservation={dialog.reservation}
        onClose={() => setDialog({ open: false, reservation: null })}
        onSaved={() => {
          setDialog({ open: false, reservation: null });
          setReloadKey((key) => key + 1);
        }}
      />
    </>
  );
}
