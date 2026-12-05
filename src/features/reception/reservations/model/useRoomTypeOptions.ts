import { useEffect, useState } from "react";
import { receptionApi } from "../api/receptionApi";
import type { RoomTypeOption } from "./types";

/**
 * Tipos de habitación para el alta, desde `GET /reception/room-types` (mismo
 * permiso que el resto de Recepción: no obliga a tener `hotel_rooms.view`).
 */
export const useRoomTypeOptions = (enabled: boolean) => {
  const [types, setTypes] = useState<RoomTypeOption[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    setLoading(true);
    receptionApi
      .roomTypes()
      .then((list) => {
        if (!active) return;
        setTypes(list);
        setError(null);
      })
      .catch((err: Error) => active && setError(err.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [enabled]);

  return { types, error, loading };
};
