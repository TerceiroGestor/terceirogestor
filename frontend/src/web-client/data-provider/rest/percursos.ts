"use client";

import type { SearchArgs, SearchResult } from "@/web-client/data-provider/types";
import { createPercurso, deletePercurso, getPercurso, listPercursos, updatePercurso } from "@/modules/percursos/api";
import type { ApiPercurso } from "@/modules/percursos/api";

export async function searchPercursos(token: string, args: SearchArgs): Promise<SearchResult<ApiPercurso>> {
  return listPercursos(token, {
    q: args.searchText?.trim() || undefined,
    page: typeof args.pagination?.pageIndex === "number" ? args.pagination.pageIndex + 1 : undefined,
    limit: args.pagination?.pageSize,
    all: args.all,
  });
}

export {
  getPercurso as readPercurso,
  createPercurso as createPercursoRecord,
  updatePercurso as updatePercursoRecord,
  deletePercurso as deletePercursoRecord,
};
