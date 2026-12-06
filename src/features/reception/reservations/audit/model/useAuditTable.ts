import { useCallback } from "react";
import type { ITDataTableFetchParams } from "@axzydev/axzy_ui_system";
import { receptionApi } from "../../shared";

/** Conector del historial de cierres (server-side) con `ITDataTable`. */
export const useAuditTable = () => {
  const fetchData = useCallback(async (params: ITDataTableFetchParams) => {
    const result = await receptionApi.nightAuditTable({
      page: params.page,
      limit: params.limit,
      filters: params.filters,
      sort: params.sort,
    });
    return { data: result.data as unknown as Record<string, unknown>[], total: result.total };
  }, []);
  return { fetchData };
};
