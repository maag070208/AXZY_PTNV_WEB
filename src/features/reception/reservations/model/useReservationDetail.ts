import { useCallback, useEffect, useState } from "react";
import { receptionApi } from "../api/receptionApi";
import type { ReservationDetail } from "./types";

/** Detalle de una reserva, recargable después de cada acción. */
export const useReservationDetail = (id: string | undefined) => {
  const [data, setData] = useState<ReservationDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    receptionApi
      .get(id)
      .then((reservation) => {
        if (!active) return;
        setData(reservation);
        setError(null);
      })
      .catch((err: Error) => active && setError(err.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [id, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  return { data, error, loading, reload };
};
