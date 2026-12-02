"use client";

import type { SearchArgs, SearchResult } from "@/web-client/data-provider/types";
import { createNivel, deleteNivel, getNivel, listNiveis, updateNivel } from "@/modules/trilhas/api";
import type { ApiNivel } from "@/modules/trilhas/api";

export async function searchTrilhas(token: string, args: SearchArgs): Promise<SearchResult<ApiNivel>> {
  return listNiveis(token, {
    q: args.searchText?.trim() || undefined,
    page: typeof args.pagination?.pageIndex === "number" ? args.pagination.pageIndex + 1 : undefined,
    limit: args.pagination?.pageSize,
    all: args.all,
  });
}

export {
  getNivel as readTrilha,
  createNivel as createTrilhaRecord,
  updateNivel as updateTrilhaRecord,
  deleteNivel as deleteTrilhaRecord,
};
