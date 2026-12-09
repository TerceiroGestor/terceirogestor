"use client";

import * as React from "react";

export type EntityPickerSearchPage<T> = {
  data: T[];
  pageCount: number;
  totalCount?: number;
};

/**
 * Busca + paginação (no servidor, via `fetchPage`) + erro padronizado
 * pra diálogos de picker (`*-picker-dialog.tsx`) - mesmo efeito duplicado
 * em até 9 arquivos antes desta extração. Não é o `usePaginatedRows` do
 * Bloco A: aquele faz slice client-side sobre um array já carregado por
 * completo; aqui cada mudança de página/busca dispara uma chamada nova.
 *
 * `fetchPage` precisa ser estável (`React.useCallback` no caller, com os
 * mesmos deps que o `load` de cada picker já declarava) - senão o efeito
 * que chama `load` dispara a cada render.
 */
export function useEntityPickerSearch<T>({
  open,
  pageSize = 10,
  fetchPage,
  errorMessage = "Falha ao carregar registros.",
  resetPageDeps = [],
}: {
  open: boolean;
  pageSize?: number;
  fetchPage: (params: {
    searchText: string;
    pageIndex: number;
    pageSize: number;
  }) => Promise<EntityPickerSearchPage<T>>;
  errorMessage?: string;
  /**
   * Dependências extras (ex.: `domain`/filtro avançado) que também devem
   * voltar a página pra 0, igual já acontece quando `searchText` muda.
   * Array de tamanho fixo por instância (regra de `useEffect`).
   */
  resetPageDeps?: React.DependencyList;
}) {
  const [rows, setRows] = React.useState<T[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [pageCount, setPageCount] = React.useState(0);
  const [totalCount, setTotalCount] = React.useState(0);
  const [pagination, setPagination] = React.useState({ pageIndex: 0, pageSize });
  const [searchText, setSearchText] = React.useState("");

  const load = React.useCallback(async () => {
    if (!open) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetchPage({
        searchText,
        pageIndex: pagination.pageIndex,
        pageSize: pagination.pageSize,
      });
      setRows(response.data);
      setPageCount(response.pageCount);
      setTotalCount(response.totalCount ?? 0);
    } catch (err) {
      const message =
        err && typeof err === "object" && "message" in err
          ? String((err as { message?: string }).message)
          : errorMessage;
      setError(message);
      setRows([]);
      setPageCount(0);
      setTotalCount(0);
    } finally {
      setLoading(false);
    }
  }, [open, fetchPage, searchText, pagination.pageIndex, pagination.pageSize, errorMessage]);

  React.useEffect(() => {
    if (!open) return;
    setPagination((previous) => ({ ...previous, pageIndex: 0 }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, searchText, ...resetPageDeps]);

  React.useEffect(() => {
    if (!open) return;
    void load();
  }, [load, open]);

  const onPageIndexChange = React.useCallback((next: number) => {
    setPagination((previous) => ({ ...previous, pageIndex: next }));
  }, []);

  const onPageSizeChange = React.useCallback((next: number) => {
    setPagination({ pageIndex: 0, pageSize: next });
  }, []);

  return {
    rows,
    loading,
    error,
    pageCount,
    totalCount,
    pageIndex: pagination.pageIndex,
    pageSize: pagination.pageSize,
    searchText,
    setSearchText,
    onPageIndexChange,
    onPageSizeChange,
    reload: load,
  };
}
