import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import {
  ITAlert,
  ITChip,
  ITButton,
  ITDivider,
  ITFlex,
  ITGrid,
  ITStack,
  ITText,
} from "@axzydev/axzy_ui_system";
import { FaBroom, FaCashRegister, FaDoorClosed, FaDoorOpen, FaHourglassHalf, FaKey, FaTag, FaUserCheck, FaUsers } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { dyn } from "@shared/i18n/dyn";
import { useNavigate } from "react-router-dom";
import { useCan } from "@entities/user";
import BusinessDayBanner from "./BusinessDayBanner";
import { useDayClosed } from "../model/useBusinessDay";
import { useSuccessToast } from "@app/toast/useSuccessToast";
import type { RootState } from "@app/store";
import { KpiTile } from "@shared/ui/kpi-tile";
import { PanelCard } from "@shared/ui/panel-card";
import { receptionApi } from "../api/receptionApi";
import { useReceptionDashboard } from "../model/useReceptionDashboard";
import { useOccupancyForecast } from "../model/useOccupancyForecast";
import type { ReservationRow } from "../model/types";
import { errorCode, fmtDay, labelOf } from "../lib";
import ReservationStatusChip from "./ReservationStatusChip";
import CheckInDialog from "./CheckInDialog";
import ExpressCheckInCard from "./ExpressCheckInCard";
import HousekeepingPanel from "./HousekeepingPanel";
import RoomsGridPanel from "./RoomsGridPanel";
import WalkInDialog from "./WalkInDialog";
import OccupancyForecastCard from "./OccupancyForecastCard";
import { liveLabelKey, useReceptionLive } from "../model/useReceptionLive";

interface RowActionProps {
  row: ReservationRow;
  canManage: boolean;
  busy: boolean;
  onCheckIn: (row: ReservationRow) => void;
  onCheckOut: (row: ReservationRow) => void;
  onOpen: (id: string) => void;
}

function RowAction({ row, canManage, busy, onCheckIn, onCheckOut, onOpen }: RowActionProps) {
  const { t } = useTranslation("reception");
  const dayClosed = useDayClosed();
  const closedHint = dayClosed ? t("businessDay.disabledHint") : undefined;
  if (canManage && (row.status === "PENDING" || row.status === "CONFIRMED")) {
    return (
      <ITButton
        size="sm"
        variant="filled"
        color="success"
        label={t("home.checkIn")}
        disabled={busy || dayClosed}
        title={closedHint}
        onClick={() => onCheckIn(row)}
      />
    );
  }
  if (canManage && row.status === "CHECKED_IN") {
    return (
      <ITButton
        size="sm"
        variant="outlined"
        color="primary"
        label={t("home.checkOut")}
        disabled={busy || dayClosed}
        title={closedHint}
        onClick={() => onCheckOut(row)}
      />
    );
  }
  return (
    <ITButton
      size="sm"
      variant="outlined"
      color="gray"
      label={t("home.view")}
      onClick={() => onOpen(row.id)}
    />
  );
}

interface RowListProps {
  rows: ReservationRow[];
  empty: string;
  canManage: boolean;
  busyId: string | null;
  onCheckIn: (row: ReservationRow) => void;
  onCheckOut: (row: ReservationRow) => void;
  onOpen: (id: string) => void;
}

function RowList({ rows, empty, canManage, busyId, onCheckIn, onCheckOut, onOpen }: RowListProps) {
  const { t } = useTranslation("reception");
  if (rows.length === 0) {
    return (
      <ITText muted className="!text-[12.5px]">
        {empty}
      </ITText>
    );
  }
  return (
    <ITStack spacing={0} divider={<ITDivider />}>
      {rows.map((row) => (
        <ITFlex key={row.id} align="center" justify="between" gap={3} wrap="wrap" className="py-2.5">
          <ITStack spacing={0.5} className="min-w-0">
            <ITText className="truncate !text-[13px] font-semibold text-slate-800">{row.guestName}</ITText>
            <ITText muted className="truncate !text-[11.5px]">
              {[
                row.folio,
                row.room ? t("home.room", { number: row.room.number }) : labelOf(row.roomType?.name),
                t("home.nights", { count: row.nights }),
              ]
                .filter(Boolean)
                .join(" · ")}
            </ITText>
          </ITStack>
          <ITFlex align="center" gap={2} className="shrink-0">
            <ReservationStatusChip status={row.status} />
            <RowAction
              row={row}
              canManage={canManage}
              busy={busyId === row.id}
              onCheckIn={onCheckIn}
              onCheckOut={onCheckOut}
              onOpen={onOpen}
            />
          </ITFlex>
        </ITFlex>
      ))}
    </ITStack>
  );
}

interface DashboardProps {
  /** Cada incremento abre el Walk-in (el botón vive en la cabecera de la página). */
  walkInSignal?: number;
}

/** Tablero de recepción: cifras del día y las tres listas de trabajo. */
export default function ReceptionDashboard({ walkInSignal = 0 }: DashboardProps) {
  const { t } = useTranslation("reception");
  const tt = dyn(t);
  const navigate = useNavigate();
  const notify = useSuccessToast();
  const canManage = useCan("reception.manage");
  const { data, error, reload } = useReceptionDashboard();
  // Se vuelve a pedir cada vez que el tablero recarga (los cambios en vivo también).
  const forecast = useOccupancyForecast(7, data);
  const userId = useSelector((s: RootState) => s.auth.user?.id);

  useReceptionLive((event) => {
    if (event.actorId === userId) return;
    notify(tt(liveLabelKey(event), { folio: event.folio, guest: event.guestName }));
    reload();
  });
  const [checkIn, setCheckIn] = useState<ReservationRow | null>(null);
  const [walkInOpen, setWalkInOpen] = useState(false);

  useEffect(() => {
    if (walkInSignal > 0) setWalkInOpen(true);
  }, [walkInSignal]);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const openReservation = (id: string) => navigate(`/reception/reservations/${id}`);

  const checkOut = async (row: ReservationRow) => {
    setBusyId(row.id);
    setActionError(null);
    try {
      await receptionApi.checkOut(row.id);
      notify(t("detail.checkOutDone"));
      reload();
    } catch (err) {
      setActionError(
        errorCode(err) === "RESERVATION_BALANCE_DUE" ? t("detail.balanceDueShort") : (err as Error).message
      );
    } finally {
      setBusyId(null);
    }
  };

  if (!data) {
    return error ? <ITAlert variant="error">{error}</ITAlert> : null;
  }

  const { counts } = data;

  return (
    <ITFlex direction="column" gap={4}>
      <BusinessDayBanner />
      {(error || actionError) && (
        <ITAlert variant="error" dismissible onDismiss={() => setActionError(null)}>
          {actionError ?? error}
        </ITAlert>
      )}

      <ITFlex align="center" gap={2} wrap="wrap">
        <ITChip size="sm" variant="soft" color="success" label={t("live.badge")} />
        <ITText muted className="!text-[12px]">
          {t("live.hint")}
        </ITText>
        {data.cashSession ? (
          <ITChip
            size="sm"
            variant="soft"
            color="info"
            icon={<FaCashRegister size={11} />}
            label={t("home.cash.open", { folio: data.cashSession.folio, rate: data.cashSession.usdRate })}
            onClick={() => navigate("/reception/cash")}
          />
        ) : (
          canManage && (
            <ITChip
              size="sm"
              variant="soft"
              color="warning"
              icon={<FaCashRegister size={11} />}
              label={t("home.cash.none")}
              onClick={() => navigate("/reception/cash")}
            />
          )
        )}
      </ITFlex>

      {data.occupancyAlert && (
        <ITAlert variant="warning">
          {t("home.occupancyAlert", {
            date: fmtDay(data.occupancyAlert.date),
            percent: Math.round(data.occupancyAlert.percent),
          })}
        </ITAlert>
      )}

      <ITGrid container columns={12} spacing={3}>
        <ITGrid item xs={6} md={3}>
          <KpiTile
            label={t("home.kpi.arrivals")}
            value={counts.arrivals}
            icon={<FaDoorOpen size={12} />}
            tone={counts.arrivals === 0 ? "neutral" : "sky"}
            hint={t("home.kpi.arrivalsHint")}
            onClick={() => navigate("/reception/reservations")}
          />
        </ITGrid>
        <ITGrid item xs={6} md={3}>
          <KpiTile
            label={t("home.kpi.departures")}
            value={counts.departures}
            icon={<FaDoorClosed size={12} />}
            tone={counts.departures === 0 ? "neutral" : "amber"}
            hint={t("home.kpi.departuresHint")}
            onClick={() => navigate("/reception/reservations")}
          />
        </ITGrid>
        <ITGrid item xs={6} md={3}>
          <KpiTile
            label={t("home.kpi.inHouse")}
            value={counts.inHouse}
            icon={<FaUsers size={12} />}
            tone={counts.inHouse === 0 ? "neutral" : "violet"}
            hint={t("home.kpi.inHouseHint")}
            onClick={() => navigate("/reception/reservations")}
          />
        </ITGrid>
        <ITGrid item xs={6} md={3}>
          <KpiTile
            label={t("home.kpi.availableRooms")}
            value={counts.availableRooms}
            icon={<FaKey size={12} />}
            tone={counts.availableRooms === 0 ? "neutral" : "emerald"}
            hint={t("home.kpi.availableHint", { total: counts.totalRooms })}
            onClick={() => navigate("/reception/reservations")}
          />
        </ITGrid>
      </ITGrid>

      <ITGrid container columns={12} spacing={3}>
        <ITGrid item xs={6} md={3}>
          <KpiTile
            label={t("home.kpi.readyRooms")}
            value={counts.readyRooms ?? 0}
            icon={<FaTag size={12} />}
            tone={(counts.readyRooms ?? 0) === 0 ? "neutral" : "emerald"}
            hint={t("home.kpi.readyHint")}
          />
        </ITGrid>
        <ITGrid item xs={6} md={3}>
          <KpiTile
            label={t("home.kpi.balanceDue")}
            value={counts.balanceDue ?? 0}
            icon={<FaCashRegister size={12} />}
            tone={(counts.balanceDue ?? 0) === 0 ? "neutral" : "rose"}
            hint={t("home.kpi.balanceDueHint")}
            onClick={() => navigate("/reception/reservations")}
          />
        </ITGrid>
        <ITGrid item xs={6} md={3}>
          <KpiTile
            label={t("home.kpi.cleaningRooms")}
            value={counts.cleaningRooms ?? 0}
            icon={<FaBroom size={12} />}
            tone={(counts.cleaningRooms ?? 0) === 0 ? "neutral" : "amber"}
            hint={t("home.kpi.cleaningHint")}
          />
        </ITGrid>
        <ITGrid item xs={6} md={3}>
          <KpiTile
            label={t("home.kpi.waitlist")}
            value={data.waitlist?.waiting ?? 0}
            icon={<FaHourglassHalf size={12} />}
            tone={(data.waitlist?.waiting ?? 0) + (data.waitlist?.offered ?? 0) === 0 ? "neutral" : "amber"}
            hint={t("home.kpi.waitlistHint", { offered: data.waitlist?.offered ?? 0 })}
            onClick={() => navigate("/reception/waitlist")}
          />
        </ITGrid>
      </ITGrid>

      {forecast && forecast.days.length > 0 && <OccupancyForecastCard forecast={forecast} />}

      <ExpressCheckInCard canManage={canManage} onDone={reload} onOpen={openReservation} />

      <PanelCard title={t("home.arrivals")} description={t("home.arrivalsDescription")} icon={<FaUserCheck size={14} />}>
        <RowList
          rows={data.arrivals}
          empty={t("home.emptyArrivals")}
          canManage={canManage}
          busyId={busyId}
          onCheckIn={setCheckIn}
          onCheckOut={(row) => void checkOut(row)}
          onOpen={openReservation}
        />
      </PanelCard>

      <ITGrid container columns={12} spacing={3}>
        <ITGrid item xs={12} md={6}>
          <PanelCard title={t("home.departures")} description={t("home.departuresDescription")} icon={<FaDoorClosed size={14} />}>
            <RowList
              rows={data.departures}
              empty={t("home.emptyDepartures")}
              canManage={canManage}
              busyId={busyId}
              onCheckIn={setCheckIn}
              onCheckOut={(row) => void checkOut(row)}
              onOpen={openReservation}
            />
          </PanelCard>
        </ITGrid>
        <ITGrid item xs={12} md={6}>
          <PanelCard title={t("home.inHouse")} description={t("home.inHouseDescription")} icon={<FaUsers size={14} />}>
            <RowList
              rows={data.inHouse}
              empty={t("home.emptyInHouse")}
              canManage={canManage}
              busyId={busyId}
              onCheckIn={setCheckIn}
              onCheckOut={(row) => void checkOut(row)}
              onOpen={openReservation}
            />
          </PanelCard>
        </ITGrid>
      </ITGrid>

      <ITGrid container columns={12} spacing={3}>
        <ITGrid item xs={12} md={8}>
          <RoomsGridPanel rooms={data.rooms ?? []} onOpen={openReservation} />
        </ITGrid>
        <ITGrid item xs={12} md={4}>
          <HousekeepingPanel tasks={data.housekeeping ?? []} />
        </ITGrid>
      </ITGrid>

      <WalkInDialog
        open={walkInOpen}
        onClose={() => setWalkInOpen(false)}
        onCreated={(reservation) => {
          setWalkInOpen(false);
          reload();
          openReservation(reservation.id);
        }}
      />

      <CheckInDialog
        open={checkIn !== null}
        reservation={checkIn}
        onClose={() => setCheckIn(null)}
        onDone={() => {
          setCheckIn(null);
          reload();
        }}
      />
    </ITFlex>
  );
}
