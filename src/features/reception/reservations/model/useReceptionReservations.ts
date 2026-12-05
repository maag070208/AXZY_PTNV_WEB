import { useCallback } from "react";
import type { ITDataTableFetchParams } from "@axzydev/axzy_ui_system";
import { receptionApi } from "../api/receptionApi";

/**
 * Conector de la lista server-side con `ITDataTable`: pasa página, filtros y
 * orden tal cual y devuelve `{ data, total }` como espera la tabla.
 */
export const useReceptionReservations = () => {
  const fetchData = useCallback(async (params: ITDataTableFetchParams) => {
    const result = await receptionApi.table({
      page: params.page,
      limit: params.limit,
      filters: params.filters,
      sort: params.sort,
    });
    return {
      data: result.data as unknown as Record<string, unknown>[],
      total: result.total,
    };
  }, []);

  return { fetchData };
};
