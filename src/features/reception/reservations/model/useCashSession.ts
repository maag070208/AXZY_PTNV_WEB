import { useCallback, useEffect, useState } from "react";
import { receptionApi } from "../api/receptionApi";
import type { CashSessionSummary } from "./types";

/** Caja abierta del usuario (`null` si no hay), recargable tras abrir o cerrar. */
export const useCashSession = () => {
  const [session, setSession] = useState<CashSessionSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    receptionApi
      .cashCurrent()
      .then((value) => {
        if (!active) return;
        setSession(value ?? null);
        setError(null);
      })
      .catch((err: Error) => active && setError(err.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  return { session, loading, error, reload };
};
