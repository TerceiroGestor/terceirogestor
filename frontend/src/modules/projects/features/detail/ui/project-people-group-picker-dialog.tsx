"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { SectionDialog } from "@/components/section-dialog";
import { SearchBar } from "@/web-client/control-panel/SearchBar";
import { listPeopleGroups } from "@/modules/people-groups/api/people-groups";
import type { ApiPeopleGroup } from "@/modules/people-groups/api";
import { useEntityPickerSearch } from "@/web-client/hooks/useEntityPickerSearch";
import { PaginationCompact } from "@/web-client/ui/PaginationCompact";
import { TableView } from "@/web-client/views/TableView";

type ProjectPeopleGroupPickerDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  token: string;
  title?: string;
  actionLabel?: string;
  onPick: (peopleGroups: ApiPeopleGroup[]) => void | Promise<void>;
};

function formatAgeRange(ageMin: number | null | undefined, ageMax: number | null | undefined) {
  if (ageMin == null && ageMax == null) return "Livre";
  return `${ageMin ?? "-"} a ${ageMax ?? "-"}`;
}

function mergeUniqueGroups(current: ApiPeopleGroup[], incoming: ApiPeopleGroup[]) {
  return Array.from(
    new Map([...current, ...incoming].map((group) => [group.id, group])).values(),
  );
}

export function ProjectPeopleGroupPickerDialog({
  open,
  onOpenChange,
  token,
  title,
  actionLabel,
  onPick,
}: ProjectPeopleGroupPickerDialogProps) {
  const [selected, setSelected] = React.useState<ApiPeopleGroup[]>([]);
  const [saving, setSaving] = React.useState(false);

  const resolvedTitle = title ?? "Vincular Grupos";
  const resolvedActionLabel = actionLabel ?? "Vincular";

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
      const response = await listPeopleGroups(token, {
        q: searchText.trim() || undefined,
        purpose: "PUBLICO",
        isActive: true,
        page: pageIndex + 1,
        limit: pageSize,
      });
      return {
        data: response.data,
        pageCount: response.pagination.pages,
        totalCount: response.pagination.total,
      };
    },
    [token],
  );

  const {
    rows,
    loading,
    error,
    pageCount,
    totalCount,
    pageIndex,
    pageSize,
    searchText,
    setSearchText,
    onPageIndexChange,
    onPageSizeChange,
  } = useEntityPickerSearch<ApiPeopleGroup>({
    open,
    fetchPage,
    errorMessage: "Falha ao carregar Grupos.",
  });

  React.useEffect(() => {
    if (!open) setSelected([]);
  }, [open]);

  const toggleSelected = React.useCallback((group: ApiPeopleGroup) => {
    setSelected((previous) =>
      previous.some((item) => item.id === group.id)
        ? previous.filter((item) => item.id !== group.id)
        : mergeUniqueGroups(previous, [group]),
    );
  }, []);

  const columns = React.useMemo<ColumnDef<ApiPeopleGroup>[]>(
    () => [
      {
        id: "select",
        header: () => {
          const pageSelected =
            rows.length > 0 &&
            rows.every((group) => selected.some((item) => item.id === group.id));

          return (
            <Checkbox
              checked={pageSelected}
              onCheckedChange={(next) => {
                setSelected((previous) =>
                  next
                    ? mergeUniqueGroups(previous, rows)
                    : previous.filter((group) => !rows.some((row) => row.id === group.id)),
                );
              }}
              aria-label="Selecionar Grupos da pagina"
            />
          );
        },
        enableSorting: false,
        enableHiding: false,
        cell: ({ row }) => (
          <Checkbox
            checked={selected.some((group) => group.id === row.original.id)}
            onCheckedChange={() => toggleSelected(row.original)}
            aria-label={`Selecionar ${row.original.name}`}
          />
        ),
      },
      {
        accessorKey: "name",
        header: "Grupos institucional",
        cell: ({ row }) => (
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-foreground">{row.original.name}</p>
            <p className="text-[11px] text-muted-foreground">
              {row.original.description?.trim() || "Sem descricao"}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "category",
        header: "Categoria",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.category?.trim() || "-"}
          </span>
        ),
      },
      {
        id: "ageRange",
        header: "Faixa etaria",
        accessorFn: (row) => formatAgeRange(row.ageMin, row.ageMax),
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {formatAgeRange(row.original.ageMin, row.original.ageMax)}
          </span>
        ),
      },
    ],
    [rows, selected, toggleSelected],
  );

  const handlePickSelected = React.useCallback(async () => {
    if (selected.length === 0) return;
    setSaving(true);
    try {
      await onPick(selected);
      setSelected([]);
    } finally {
      setSaving(false);
    }
  }, [onPick, selected]);

  return (
    <SectionDialog
      open={open}
      onOpenChange={onOpenChange}
      title={resolvedTitle}
      contentClassName="max-w-[980px]"
    >
      {error ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <SearchBar
              value={searchText}
              onChange={setSearchText}
              placeholder="Pesquisar"
              leftSlot={
                <PaginationCompact
                  pageIndex={pageIndex}
                  pageCount={pageCount}
                  pageSize={pageSize}
                  onPageIndexChange={onPageIndexChange}
                  onPageSizeChange={onPageSizeChange}
                  disabled={loading}
                />
              }
              rightSlot={
                <div className="whitespace-nowrap px-1 text-[11px] text-muted-foreground">
                  Total:{" "}
                  <span className="font-mono tabular-nums text-foreground">
                    {totalCount.toLocaleString("pt-BR")}
                  </span>
                </div>
              }
            />
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="whitespace-nowrap text-muted-foreground">
              Selecionados: <strong>{selected.length}</strong>
            </span>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="h-8 px-3"
              disabled={saving || selected.length === 0}
              onClick={() => void handlePickSelected()}
            >
              {saving ? "Vinculando..." : resolvedActionLabel}
            </Button>
          </div>
        </div>

        <TableView
          data={rows}
          columns={columns}
          onRowClick={(row) => toggleSelected(row)}
          showColumnVisibilityButton={false}
        />
      </div>

      {loading ? <p className="text-xs text-muted-foreground">Carregando...</p> : null}
    </SectionDialog>
  );
}
