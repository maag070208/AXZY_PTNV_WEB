import { useCallback, useEffect, useState } from "react";
import { receptionApi } from "../api/receptionApi";
import type { AvailableRoom } from "./types";

/** Habitaciones libres para las fechas de la reserva (solo con el diálogo abierto). */
export const useAvailableRooms = (from: string | undefined, to: string | undefined, enabled: boolean) => {
  const [rooms, setRooms] = useState<AvailableRoom[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!enabled || !from || !to) return;
    let active = true;
    setLoading(true);
    receptionApi
      .availableRooms(from, to)
      .then((list) => {
        if (!active) return;
        setRooms(list);
        setError(null);
      })
      .catch((err: Error) => active && setError(err.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [enabled, from, to, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  return { rooms, error, loading, reload };
};
