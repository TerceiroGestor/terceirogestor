"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/confirm/use-confirm";
import { repairTextDecoding } from "@/lib/utils";
import type { AdminUserRoleOption } from "@/modules/core/admin/admin.types";
import { RelationListHost } from "@/web-client/relation/RelationListHost";
import { ListView } from "@/web-client/views/ListView";
import { TruncatedTextCell } from "@/web-client/ui/TruncatedTextCell";
import { matchesDomainRecord } from "@/web-client/domain/evaluate";
import type { Domain } from "@/web-client/domain/types";
import type { SearchFieldDefinition } from "@/web-client/search/types";

function filterRoleRows(rows: AdminUserRoleOption[], query: string) {
  const normalized = query.trim().toLocaleLowerCase("pt-BR");
  if (!normalized) return rows;
  return rows.filter((row) => {
    const values = [row.name, row.description ?? ""].join(" ").toLocaleLowerCase("pt-BR");
    return values.includes(normalized);
  });
}

function buildColumns(): ColumnDef<AdminUserRoleOption>[] {
  return [
    {
      accessorKey: "name",
      header: "Perfil",
      cell: ({ row }) => <span className="font-medium text-foreground">{row.original.name}</span>,
    },
    {
      accessorKey: "description",
      header: "Descrição",
      cell: ({ row }) => <TruncatedTextCell text={repairTextDecoding(row.original.description) ?? null} />,
    },
  ];
}

export function AdminUserRolesSection({
  rows,
  canEdit,
  onOpenRolePicker,
  onOpenRoleDetail,
  onBulkRemoveRoleIds,
}: {
  rows: AdminUserRoleOption[];
  canEdit: boolean;
  onOpenRolePicker?: () => void;
  onOpenRoleDetail?: (roleId: string) => void;
  onBulkRemoveRoleIds?: (roleIds: string[]) => void;
}) {
  const { confirm } = useConfirm();
  const [searchText, setSearchText] = React.useState("");
  const [domain, setDomain] = React.useState<Domain>(null);
  const [selectedRows, setSelectedRows] = React.useState<AdminUserRoleOption[]>([]);

  const columns = React.useMemo(() => buildColumns(), []);

  const filterFields = React.useMemo<SearchFieldDefinition[]>(
    () => [
      { name: "name", label: "Perfil", type: "text" },
      { name: "description", label: "Descrição", type: "text" },
    ],
    [],
  );

  const buildSearchRecord = React.useCallback(
    (row: AdminUserRoleOption) => ({ name: row.name, description: row.description ?? null }),
    [],
  );

  const filteredRows = React.useMemo(() => {
    const matchedByDomain = rows.filter((row) =>
      matchesDomainRecord(buildSearchRecord(row), domain, (record, field) => record[field as keyof typeof record]),
    );
    return filterRoleRows(matchedByDomain, searchText);
  }, [rows, searchText, domain, buildSearchRecord]);

  // ListView recalcula a selecao (novo array, mesmo conteudo) a cada
  // render e notifica via efeito - updater funcional evita loop infinito
  // (mesma lógica de `action-occurrences-section.tsx`).
  const handleSelectionChange = React.useCallback((nextRows: AdminUserRoleOption[]) => {
    setSelectedRows((previous) => {
      if (
        previous.length === nextRows.length &&
        previous.every((row, index) => row.id === nextRows[index]?.id)
      ) {
        return previous;
      }
      return nextRows;
    });
  }, []);

  const handleBulkRemove = React.useCallback(async () => {
    if (selectedRows.length === 0) return;
    const confirmed = await confirm({
      title: "Remover perfis vinculados",
      description: `Remover ${selectedRows.length} perfil(is) vinculado(s) a este usuário?`,
      confirmLabel: "Remover",
      confirmVariant: "destructive",
    });
    if (!confirmed) return;
    onBulkRemoveRoleIds?.(selectedRows.map((row) => row.id));
    setSelectedRows([]);
  }, [confirm, selectedRows, onBulkRemoveRoleIds]);

  return (
    <RelationListHost<AdminUserRoleOption>
      flushToolbar
      data={filteredRows}
      searchText={searchText}
      onSearchTextChange={setSearchText}
      domain={domain}
      onDomainChange={setDomain}
      searchPlaceholder="Pesquisar perfis"
      filteredCount={filteredRows.length}
      filterFields={filterFields}
      buildSearchRecord={buildSearchRecord}
      searchActionId="admin.user.roles"
      columns={columns}
      onAdd={canEdit ? onOpenRolePicker : undefined}
    >
      {filteredRows.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">
          {rows.length === 0 ? "Nenhum perfil vinculado a este usuário." : "Nenhum resultado para a busca/filtro atual."}
        </p>
      ) : (
        <ListView<AdminUserRoleOption>
          data={filteredRows}
          columns={columns}
          getRowId={(row) => row.id}
          onRowClick={(row) => onOpenRoleDetail?.(row.id)}
          enableRowSelection={canEdit}
          onSelectionChange={handleSelectionChange}
          bulkActions={() => (
            <Button type="button" size="sm" variant="destructive" onClick={() => void handleBulkRemove()}>
              Remover selecionados
            </Button>
          )}
          showColumnVisibilityButton={false}
          bordered={false}
          stickyHeaderOffsetPx={117}
        />
      )}
    </RelationListHost>
  );
}
