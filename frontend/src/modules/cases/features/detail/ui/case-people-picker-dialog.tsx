"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { SectionDialog } from "@/components/section-dialog";
import { Button } from "@/components/ui/button";
import { listPeople, type ApiPerson } from "@/modules/people/api";
import { SearchBar } from "@/web-client/control-panel/SearchBar";
import { useEntityPickerSearch } from "@/web-client/hooks/useEntityPickerSearch";
import { PaginationBar } from "@/web-client/ui/PaginationBar";
import { TableView } from "@/web-client/views/TableView";
import { useAuth } from "@/features/auth/auth-context";

type CasePeoplePickerDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (person: ApiPerson) => void | Promise<void>;
};

export function CasePeoplePickerDialog({ open, onOpenChange, onPick }: CasePeoplePickerDialogProps) {
  const { token } = useAuth();
  const [pickingId, setPickingId] = React.useState<string | null>(null);

  const fetchPage = React.useCallback(
    async ({
      searchText,
      pageIndex,
      pageSize,
    }: {
      searchText: string;
      pageIndex: number;
      pageSize: number;
    }) => {
      if (!token) return { data: [], pageCount: 0 };
      const response = await listPeople(token, {
        q: searchText.trim() || undefined,
        page: pageIndex + 1,
        limit: pageSize,
      });
      return { data: response.data, pageCount: response.pagination.pages };
    },
    [token],
  );

  const {
    rows,
    loading,
    error,
    pageCount,
    pageIndex,
    pageSize,
    searchText,
    setSearchText,
    onPageIndexChange,
    onPageSizeChange,
  } = useEntityPickerSearch<ApiPerson>({
    open,
    fetchPage,
    errorMessage: "Falha ao carregar pessoas.",
  });

  const handlePick = React.useCallback(
    async (person: ApiPerson) => {
      setPickingId(person.id);
      try {
        await onPick(person);
      } finally {
        setPickingId(null);
      }
    },
    [onPick],
  );

  const columns = React.useMemo<ColumnDef<ApiPerson>[]>(
    () => [
      { accessorKey: "fullName", header: "Pessoa" },
      {
        id: "actions",
        header: "",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex justify-end">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={pickingId === row.original.id}
              onClick={(event) => {
                event.stopPropagation();
                void handlePick(row.original);
              }}
            >
              Selecionar
            </Button>
          </div>
        ),
      },
    ],
    [handlePick, pickingId],
  );

  return (
    <SectionDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Vincular pessoa ao caso"
      contentClassName="max-w-[700px] overflow-hidden"
    >
      {error ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      ) : null}
      <div className="flex max-h-[72vh] flex-col gap-4 overflow-hidden">
        <SearchBar value={searchText} onChange={setSearchText} placeholder="Pesquisar pessoa" />
        <div className="min-h-0 flex-1 overflow-auto">
          <TableView data={rows} columns={columns} showColumnVisibilityButton={false} />
        </div>
        <div className="border-t border-border/50 pt-3">
          <PaginationBar
            pageIndex={pageIndex}
            pageCount={pageCount}
            pageSize={pageSize}
            onPageIndexChange={onPageIndexChange}
            onPageSizeChange={onPageSizeChange}
            disabled={loading}
          />
        </div>
      </div>
    </SectionDialog>
  );
}
