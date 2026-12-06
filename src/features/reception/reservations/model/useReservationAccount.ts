import { useEffect, useState } from "react";
import { receptionApi } from "../api/receptionApi";
import type { ReservationAccount } from "./types";

/** Cuenta de la estancia (única fórmula del API); se recarga cuando cambia `refreshKey`. */
export const useReservationAccount = (id: string | undefined, refreshKey: unknown) => {
  const [account, setAccount] = useState<ReservationAccount | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    receptionApi
      .account(id)
      .then((value) => {
        if (!active) return;
        setAccount(value);
        setError(null);
      })
      .catch((err: Error) => active && setError(err.message));
    return () => {
      active = false;
    };
  }, [id, refreshKey]);

  return { account, error };
};
