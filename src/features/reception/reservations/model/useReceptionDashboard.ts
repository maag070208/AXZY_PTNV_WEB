import { useCallback, useEffect, useState } from "react";
import { receptionApi } from "../api/receptionApi";
import type { ReceptionDashboard } from "./types";

/**
 * Tablero del día (`GET /reception/dashboard`). Sin fecha, la API usa hoy en
 * la zona del sistema; aquí solo se guarda lo que respondió y se recarga tras
 * cada check-in/check-out.
 */
export const useReceptionDashboard = () => {
  const [data, setData] = useState<ReceptionDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    receptionApi
      .dashboard()
      .then((dashboard) => {
        if (!active) return;
        setData(dashboard);
        setError(null);
      })
      .catch((err: Error) => active && setError(err.message));
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  return { data, error, reload };
};
