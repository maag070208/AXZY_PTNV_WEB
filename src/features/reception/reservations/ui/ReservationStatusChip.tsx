import { ITChip } from "@axzydev/axzy_ui_system";
import { useTranslation } from "react-i18next";
import { dyn } from "@shared/i18n/dyn";
import type { ReservationStatus } from "../model/types";

const STATUS_COLOR: Record<ReservationStatus, "primary" | "success" | "warning" | "danger" | "secondary"> = {
  PENDING: "warning",
  CONFIRMED: "primary",
  CHECKED_IN: "success",
  CHECKED_OUT: "secondary",
  CANCELLED: "danger",
  NO_SHOW: "warning",
  EXPIRED: "secondary",
};

/** Chip de estado de la reserva, con el tono que le corresponde. */
export default function ReservationStatusChip({ status }: { status: ReservationStatus }) {
  const { t } = useTranslation("reception");
  const tt = dyn(t);
  return (
    <ITChip
      size="sm"
      variant="soft"
      color={STATUS_COLOR[status] ?? "secondary"}
      label={tt(`status.${status}`)}
    />
  );
}
