"use client";

import type { SearchArgs, SearchResult } from "@/web-client/data-provider/types";
import { createSala, deleteSala, getSala, listSalas, updateSala } from "@/modules/salas/api";
import type { ApiSala } from "@/modules/salas/api";

export async function searchSalas(token: string, args: SearchArgs): Promise<SearchResult<ApiSala>> {
  return listSalas(token, {
    q: args.searchText?.trim() || undefined,
    page: typeof args.pagination?.pageIndex === "number" ? args.pagination.pageIndex + 1 : undefined,
    limit: args.pagination?.pageSize,
    all: args.all,
  });
}

export {
  getSala as readSala,
  createSala as createSalaRecord,
  updateSala as updateSalaRecord,
  deleteSala as deleteSalaRecord,
};
