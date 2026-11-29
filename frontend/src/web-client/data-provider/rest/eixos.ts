"use client";

import type { SearchArgs, SearchResult } from "@/web-client/data-provider/types";
import { createEixo, deleteEixo, getEixo, listEixos, updateEixo } from "@/modules/eixos/api";
import type { ApiEixo } from "@/modules/eixos/api";

export async function searchEixos(token: string, args: SearchArgs): Promise<SearchResult<ApiEixo>> {
  return listEixos(token, {
    q: args.searchText?.trim() || undefined,
    page: typeof args.pagination?.pageIndex === "number" ? args.pagination.pageIndex + 1 : undefined,
    limit: args.pagination?.pageSize,
    all: args.all,
  });
}

export {
  getEixo as readEixo,
  createEixo as createEixoRecord,
  updateEixo as updateEixoRecord,
  deleteEixo as deleteEixoRecord,
};
