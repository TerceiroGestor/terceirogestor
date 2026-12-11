"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/confirm/use-confirm";
import { repairTextDecoding } from "@/lib/utils";
import { RBAC_ACTION_LABELS, RBAC_ACTION_ORDER } from "@/features/admin/config/rbac.constants";
import type { AdminPermissionRecord } from "@/modules/core/admin/admin.types";
import { RelationListHost } from "@/web-client/relation/RelationListHost";
import { ListView } from "@/web-client/views/ListView";
import { TruncatedTextCell } from "@/web-client/ui/TruncatedTextCell";
import { matchesDomainRecord } from "@/web-client/domain/evaluate";
import type { Domain } from "@/web-client/domain/types";
import type { SearchFieldDefinition } from "@/web-client/search/types";

const ACTION_FILTER_OPTIONS = RBAC_ACTION_ORDER.map((action) => ({
  value: action,
  label: RBAC_ACTION_LABELS[action],
}));

function filterPermissionRows(rows: AdminPermissionRecord[], query: string) {
  const normalized = query.trim().toLocaleLowerCase("pt-BR");
  if (!normalized) return rows;
  return rows.filter((row) => {
    const values = [
      row.moduleLabel,
      RBAC_ACTION_LABELS[row.action as keyof typeof RBAC_ACTION_LABELS] ?? row.action,
      row.description ?? "",
    ]
      .join(" ")
      .toLocaleLowerCase("pt-BR");
    return values.includes(normalized);
  });
}

function buildColumns(): ColumnDef<AdminPermissionRecord>[] {
  return [
    {
      accessorKey: "moduleLabel",
      header: "Módulo",
      cell: ({ row }) => (
        <span className="font-medium text-foreground">{repairTextDecoding(row.original.moduleLabel)}</span>
      ),
    },
    {
      accessorKey: "action",
      header: "Ação",
      cell: ({ row }) => (
        <span className="text-foreground">
          {RBAC_ACTION_LABELS[row.original.action as keyof typeof RBAC_ACTION_LABELS] ?? row.original.action}
        </span>
      ),
    },
    {
      accessorKey: "description",
      header: "Descrição",
      cell: ({ row }) => <TruncatedTextCell text={repairTextDecoding(row.original.description) ?? null} />,
    },
  ];
}

export function AdminRolePermissionsSection({
  rows,
  canEdit,
  onOpenPermissionPicker,
  onBulkRemovePermissionKeys,
}: {
  rows: AdminPermissionRecord[];
  canEdit: boolean;
  onOpenPermissionPicker?: () => void;
  onBulkRemovePermissionKeys?: (permissionKeys: string[]) => void;
}) {
  const { confirm } = useConfirm();
  const [searchText, setSearchText] = React.useState("");
  const [domain, setDomain] = React.useState<Domain>(null);
  const [selectedRows, setSelectedRows] = React.useState<AdminPermissionRecord[]>([]);

  const columns = React.useMemo(() => buildColumns(), []);

  const moduleOptions = React.useMemo(() => {
    const seen = new Map<string, string>();
    for (const row of rows) {
      seen.set(row.moduleKey, repairTextDecoding(row.moduleLabel) ?? row.moduleLabel);
    }
    return Array.from(seen, ([value, label]) => ({ value, label }));
  }, [rows]);

  const filterFields = React.useMemo<SearchFieldDefinition[]>(
    () => [
      { name: "moduleKey", label: "Módulo", type: "select", options: moduleOptions },
      { name: "action", label: "Ação", type: "select", options: ACTION_FILTER_OPTIONS },
      { name: "description", label: "Descrição", type: "text" },
    ],
    [moduleOptions],
  );

  const buildSearchRecord = React.useCallback(
    (row: AdminPermissionRecord) => ({
      moduleKey: row.moduleKey,
      action: row.action,
      description: row.description ?? null,
    }),
    [],
  );

  const filteredRows = React.useMemo(() => {
    const matchedByDomain = rows.filter((row) =>
      matchesDomainRecord(buildSearchRecord(row), domain, (record, field) => record[field as keyof typeof record]),
    );
    return filterPermissionRows(matchedByDomain, searchText);
  }, [rows, searchText, domain, buildSearchRecord]);

  // ListView recalcula a selecao (novo array, mesmo conteudo) a cada
  // render e notifica via efeito - updater funcional evita loop infinito
  // (mesma lógica de `action-occurrences-section.tsx`).
  const handleSelectionChange = React.useCallback((nextRows: AdminPermissionRecord[]) => {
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
      title: "Remover permissões vinculadas",
      description: `Remover ${selectedRows.length} permissão(ões) vinculada(s) a este perfil?`,
      confirmLabel: "Remover",
      confirmVariant: "destructive",
    });
    if (!confirmed) return;
    onBulkRemovePermissionKeys?.(selectedRows.map((row) => row.key));
    setSelectedRows([]);
  }, [confirm, selectedRows, onBulkRemovePermissionKeys]);

  return (
    <RelationListHost<AdminPermissionRecord>
      flushToolbar
      data={filteredRows}
      searchText={searchText}
      onSearchTextChange={setSearchText}
      domain={domain}
      onDomainChange={setDomain}
      searchPlaceholder="Pesquisar permissões"
      filteredCount={filteredRows.length}
      filterFields={filterFields}
      buildSearchRecord={buildSearchRecord}
      searchActionId="admin.role.permissions"
      columns={columns}
      onAdd={canEdit ? onOpenPermissionPicker : undefined}
    >
      {filteredRows.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">
          {rows.length === 0 ? "Nenhuma permissão vinculada." : "Nenhum resultado para a busca/filtro atual."}
        </p>
      ) : (
        <ListView<AdminPermissionRecord>
          data={filteredRows}
          columns={columns}
          getRowId={(row) => row.id}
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
