"use client";

import * as React from "react";

/**
 * Paginacao client-side (slice de um array ja carregado) - mesma conta
 * que toda tela de lista/picker fazia a mao antes de existir este hook
 * (ver docs/terceiro-gestor-plano-revisao-ui-tela-por-tela.md, Bloco A).
 * Nao migra pra paginacao de servidor - continua sendo sobre o
 * dataset completo ja buscado (`all: true`), so centraliza a conta.
 */
export function usePaginatedRows<T>(rows: T[], pageIndex: number, pageSize: number) {
  return React.useMemo(() => {
    const totalCount = rows.length;
    const pageCount = Math.max(Math.ceil(Math.max(totalCount, 1) / pageSize), 1);
    const pageStart = pageIndex * pageSize;
    const pagedRows = rows.slice(pageStart, pageStart + pageSize);
    return { totalCount, pageCount, pagedRows };
  }, [rows, pageIndex, pageSize]);
}
