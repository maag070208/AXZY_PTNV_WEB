import { useEffect, useState } from "react";
import { receptionApi, type KpiReport } from "../../shared";

/** Reporte de KPIs del periodo (`GET /reception/reports/kpis`). */
export const useKpiReport = (from: string, to: string) => {
  const [report, setReport] = useState<KpiReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!from || !to) return;
    let active = true;
    setLoading(true);
    setError(null);
    receptionApi
      .kpis(from, to)
      .then((value) => active && setReport(value))
      .catch((err: Error) => {
        if (!active) return;
        setReport(null);
        setError(err.message);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [from, to]);

  return { report, error, loading };
};
