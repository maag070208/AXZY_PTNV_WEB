import { useEffect, useState } from "react";
import { receptionApi } from "../api/receptionApi";
import type { OccupancyForecast } from "./types";

/** Pronóstico de ocupación de los próximos días (`GET /reception/occupancy-forecast`). */
export const useOccupancyForecast = (days = 7, refreshKey: unknown = null) => {
  const [forecast, setForecast] = useState<OccupancyForecast | null>(null);

  useEffect(() => {
    let active = true;
    receptionApi
      .occupancyForecast(days)
      .then((result) => active && setForecast(result))
      // El pronóstico es informativo: si falla, el tablero sigue sin él.
      .catch(() => active && setForecast(null));
    return () => {
      active = false;
    };
  }, [days, refreshKey]);

  return forecast;
};
