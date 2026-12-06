import { useCallback, useEffect, useState } from "react";
import type { ITDataTableFetchParams } from "@axzydev/axzy_ui_system";
import type { ITDataTableFetchParamsPost, ITDataTableResponse } from "@shared/api/table";
import { receptionApi } from "../api/receptionApi";
import type { CancellationPolicy, QuotaRow } from "./types";

/** Conector genérico de una tabla server-side de Recepción con `ITDataTable`. */
export const useServerTable = <T>(request: (params: ITDataTableFetchParamsPost) => Promise<ITDataTableResponse<T>>) =>
  useCallback(
    async (params: ITDataTableFetchParams) => {
      const result = await request({
        page: params.page,
        limit: params.limit,
        filters: params.filters,
        sort: params.sort,
      });
      return { data: result.data as unknown as Record<string, unknown>[], total: result.total };
    },
    [request]
  );

/** Políticas de cancelación (activas, o todas con `all`) para los selectores y la pestaña de políticas. */
export const usePolicies = (all = false, reloadKey = 0) => {
  const [policies, setPolicies] = useState<CancellationPolicy[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    receptionApi
      .policies(all)
      .then((list) => {
        if (!active) return;
        setPolicies(list);
        setError(null);
      })
      .catch((err: Error) => active && setError(err.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [all, reloadKey]);

  return { policies, error, loading };
};

/** Cupos por tipo de habitación. */
export const useQuotas = (reloadKey = 0) => {
  const [quotas, setQuotas] = useState<QuotaRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    receptionApi
      .quotas()
      .then((list) => {
        if (!active) return;
        setQuotas(list);
        setError(null);
      })
      .catch((err: Error) => active && setError(err.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [reloadKey]);

  return { quotas, error, loading };
};
