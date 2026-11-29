"use client";

import type { SearchArgs, SearchResult } from "@/web-client/data-provider/types";
import { getPendencia, listPendencias, updatePendencia, deletePendencia } from "@/modules/pendencias/api";
import type { ApiPendencia } from "@/modules/pendencias/api";

export async function searchPendencias(
  token: string,
  args: SearchArgs,
): Promise<SearchResult<ApiPendencia>> {
  return listPendencias(token, {
    q: args.searchText?.trim() || undefined,
    page: typeof args.pagination?.pageIndex === "number" ? args.pagination.pageIndex + 1 : undefined,
    limit: args.pagination?.pageSize,
    all: args.all,
  });
}

export {
  getPendencia as readPendencia,
  updatePendencia as updatePendenciaRecord,
  deletePendencia as deletePendenciaRecord,
};
