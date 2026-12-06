import { ITButton, ITChip, ITGrid, ITStack, ITText } from "@axzydev/axzy_ui_system";
import { FaBed } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { dyn } from "@shared/i18n/dyn";
import { PanelCard } from "@shared/ui/panel-card";
import type { DashboardRoom } from "../model/types";
import { fmtDay } from "../lib";

/** Color de la habitación según su estado (variables del tema, no colores fijos). */
const ROOM_TONE: Record<string, string> = {
  AVAILABLE: "success",
  OCCUPIED: "primary",
  CLEANING: "warning",
  MAINTENANCE: "danger",
  BLOCKED: "secondary",
};

interface Props {
  rooms: DashboardRoom[];
  onOpen: (reservationId: string) => void;
}

/** Grilla de habitaciones por número, coloreada por estado; clic en una ocupada abre el detalle. */
export default function RoomsGridPanel({ rooms, onOpen }: Props) {
  const { t } = useTranslation("reception");
  const tt = dyn(t);
  return (
    <PanelCard title={t("rooms.title")} description={t("rooms.description")} icon={<FaBed size={14} />}>
      {rooms.length === 0 ? (
        <ITText muted className="!text-[12.5px]">
          {t("rooms.empty")}
        </ITText>
      ) : (
        <ITGrid container columns={12} spacing={2}>
          {rooms.map((room) => {
            const tone = ROOM_TONE[room.status] ?? "secondary";
            return (
              <ITGrid item key={room.id} xs={6} md={3} lg={2}>
                <ITButton
                  variant="outlined"
                  color={tone as "success"}
                  className="!h-auto !w-full !justify-start !py-2"
                  disabled={!room.reservation}
                  onClick={() => room.reservation && onOpen(room.reservation.id)}
                >
                  <ITStack spacing={0.5} className="min-w-0 items-start text-left">
                    <ITText className="!text-[14px] font-bold">{room.number}</ITText>
                    <ITChip size="sm" variant="soft" color={tone as "success"} label={tt(`rooms.status.${room.status}`)} />
                    {room.reservation && (
                      <>
                        <ITText className="max-w-full truncate !text-[11.5px] font-semibold">
                          {room.reservation.guestName}
                        </ITText>
                        <ITText muted className="!text-[11px]">
                          {t("rooms.until", { date: fmtDay(room.reservation.departureDate) })}
                        </ITText>
                      </>
                    )}
                  </ITStack>
                </ITButton>
              </ITGrid>
            );
          })}
        </ITGrid>
      )}
    </PanelCard>
  );
}
