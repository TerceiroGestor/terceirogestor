"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import type { ApiCasePerson } from "@/modules/cases/api";
import { matchesDomainRecord } from "@/web-client/domain/evaluate";
import type { Domain } from "@/web-client/domain/types";
import type { SearchFieldDefinition } from "@/web-client/search/types";
import { RelationListHost } from "@/web-client/relation/RelationListHost";
import { ListView } from "@/web-client/views/ListView";

function filterPeopleRows(rows: ApiCasePerson[], query: string) {
  const normalized = query.trim().toLocaleLowerCase("pt-BR");
  if (!normalized) return rows;
  return rows.filter((row) => row.person.fullName.toLocaleLowerCase("pt-BR").includes(normalized));
}

function peopleColumns(): ColumnDef<ApiCasePerson>[] {
  return [
    {
      id: "person",
      header: "Pessoa",
      accessorKey: "person.fullName",
      cell: ({ row }) => <span className="font-medium text-foreground">{row.original.person.fullName}</span>,
    },
  ];
}

export function CasePeopleSection({
  rows,
  canEdit,
  canAdd,
  onOpenPerson,
  onAddPerson,
  onBulkRemovePeople,
}: {
  rows: ApiCasePerson[];
  canEdit: boolean;
  canAdd: boolean;
  onOpenPerson: (personId: string) => void;
  onAddPerson: () => void;
  onBulkRemovePeople: (links: ApiCasePerson[]) => void;
}) {
  const [searchText, setSearchText] = React.useState("");
  const [domain, setDomain] = React.useState<Domain>(null);
  const [selectedRows, setSelectedRows] = React.useState<ApiCasePerson[]>([]);
  const columns = React.useMemo(() => peopleColumns(), []);

  const filterFields = React.useMemo<SearchFieldDefinition[]>(
    () => [{ name: "name", label: "Pessoa", type: "text" }],
    [],
  );

  const buildSearchRecord = React.useCallback(
    (row: ApiCasePerson) => ({ name: row.person.fullName }),
    [],
  );

  const filteredRows = React.useMemo(() => {
    const matchedByDomain = rows.filter((row) =>
      matchesDomainRecord(buildSearchRecord(row), domain, (record, field) => record[field as keyof typeof record]),
    );
    return filterPeopleRows(matchedByDomain, searchText);
  }, [rows, searchText, domain, buildSearchRecord]);

  // ListView recalcula a selecao (novo array, mesmo conteudo) a cada
  // render e notifica via efeito - updater funcional evita loop infinito
  // (mesma lógica de `action-occurrences-section.tsx`).
  const handleSelectionChange = React.useCallback((nextRows: ApiCasePerson[]) => {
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

  const handleBulkRemove = React.useCallback(() => {
    if (selectedRows.length === 0) return;
    onBulkRemovePeople(selectedRows);
    setSelectedRows([]);
  }, [selectedRows, onBulkRemovePeople]);

  return (
    <RelationListHost<ApiCasePerson>
      flushToolbar
      data={filteredRows}
      searchText={searchText}
      onSearchTextChange={setSearchText}
      domain={domain}
      onDomainChange={setDomain}
      searchPlaceholder="Pesquisar pessoa"
      filteredCount={filteredRows.length}
      filterFields={filterFields}
      buildSearchRecord={buildSearchRecord}
      searchActionId="cases.people"
      columns={columns}
      onAdd={canAdd ? onAddPerson : undefined}
    >
      {filteredRows.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">Nenhuma pessoa vinculada.</p>
      ) : (
        <ListView<ApiCasePerson>
          data={filteredRows}
          columns={columns}
          getRowId={(row) => row.id}
          onRowClick={(row) => onOpenPerson(row.person.id)}
          enableRowSelection={canEdit}
          onSelectionChange={handleSelectionChange}
          bulkActions={() => (
            <Button type="button" size="sm" variant="destructive" onClick={handleBulkRemove}>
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
