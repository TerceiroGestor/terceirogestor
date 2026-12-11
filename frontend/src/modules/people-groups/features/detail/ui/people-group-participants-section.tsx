"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import { formatDateOnlyPtBR } from "@/lib/date";
import type { ApiPeopleGroupParticipation } from "@/modules/people-groups/api";
import { PERSON_TYPE_LABELS, PERSON_TYPE_OPTIONS } from "@/modules/people/shared/domain/people.constants";
import { PersonIdentityAvatarTrigger } from "@/modules/people/shared/ui/person-identity-card";
import { RelationListHost } from "@/web-client/relation/RelationListHost";
import { ListView } from "@/web-client/views/ListView";
import { matchesDomainRecord } from "@/web-client/domain/evaluate";
import type { Domain } from "@/web-client/domain/types";
import type { SearchFieldDefinition } from "@/web-client/search/types";
import {
  RecordBrowserViewSwitcher,
  type RecordBrowserViewOption,
} from "@/components/record-browser/RecordBrowserViewSwitcher";
import { getStandardViewIcon } from "@/web-client/registry/view-icons";

const PERSON_TYPE_FILTER_OPTIONS = PERSON_TYPE_OPTIONS.map((value) => ({
  value,
  label: PERSON_TYPE_LABELS[value],
}));

function formatParticipationStatus(row: ApiPeopleGroupParticipation) {
  return row.isActive && !row.deletedAt ? "Ativo" : "Encerrado";
}

function formatPeriod(startsAt: string | null | undefined, endsAt: string | null | undefined) {
  if (!startsAt && !endsAt) return "Não informada";
  return `${startsAt ? formatDateOnlyPtBR(startsAt) : "-"} até ${endsAt ? formatDateOnlyPtBR(endsAt) : "-"}`;
}

function filterParticipationRows(rows: ApiPeopleGroupParticipation[], query: string) {
  const normalized = query.trim().toLocaleLowerCase("pt-BR");
  if (!normalized) return rows;
  return rows.filter((row) => {
    const values = [
      row.person.fullName,
      row.person.socialName ?? "",
      row.person.personType ?? "",
      row.person.status ?? "",
      formatParticipationStatus(row),
      formatPeriod(row.startsAt, row.endsAt),
    ]
      .join(" ")
      .toLocaleLowerCase("pt-BR");
    return values.includes(normalized);
  });
}

function participationColumns({ tenantSlug }: { tenantSlug: string }): ColumnDef<ApiPeopleGroupParticipation, unknown>[] {
  return [
    {
      accessorKey: "person.fullName",
      header: "Pessoa",
      cell: ({ row }) => (
        <div className="flex items-center gap-3">
          <PersonIdentityAvatarTrigger
            personId={row.original.person.id}
            tenantSlug={tenantSlug}
            fullName={row.original.person.fullName}
            socialName={row.original.person.socialName}
            birthDate={row.original.person.birthDate ?? null}
            avatarUrl={row.original.person.avatarUrl}
            hasHealthCondition={row.original.person.hasHealthCondition ?? false}
            hasMedication={row.original.person.hasMedication ?? false}
          />
          <span className="font-medium">{row.original.person.fullName}</span>
        </div>
      ),
    },
    {
      accessorKey: "person.personType",
      header: "Tipo",
      cell: ({ row }) => row.original.person.personType ? PERSON_TYPE_LABELS[row.original.person.personType as keyof typeof PERSON_TYPE_LABELS] ?? row.original.person.personType : "-",
    },
    {
      id: "personStatus",
      header: "Status da pessoa",
      accessorFn: (row) => row.person.status ?? "",
      cell: ({ row }) => <span className="text-sm text-foreground">{row.original.person.status?.trim() || "-"}</span>,
    },
    {
      accessorKey: "status",
      header: "Situação",
      cell: ({ row }) => <span className="text-foreground">{formatParticipationStatus(row.original)}</span>,
    },
    {
      id: "period",
      header: "Período",
      cell: ({ row }) => (
        <span className="text-sm text-foreground">{formatPeriod(row.original.startsAt, row.original.endsAt)}</span>
      ),
    },
  ];
}

const VIEW_OPTIONS: RecordBrowserViewOption<"list">[] = [
  { value: "list", label: "Lista", icon: getStandardViewIcon("list") },
];

const STATUS_FILTER_OPTIONS = [
  { value: "Ativo", label: "Ativo" },
  { value: "Encerrado", label: "Encerrado" },
];

export function PeopleGroupParticipantsSection({
  rows,
  loading,
  canManageParticipations,
  tenantSlug,
  onOpenPerson,
  onCreateParticipation,
  onBulkEndParticipations,
  canAdd,
  emptyLabel = "Nenhuma pessoa vinculada.",
}: {
  rows: ApiPeopleGroupParticipation[];
  loading: boolean;
  canManageParticipations: boolean;
  tenantSlug: string;
  onOpenPerson: (personId: string) => void;
  onCreateParticipation: () => void;
  onBulkEndParticipations: (participations: ApiPeopleGroupParticipation[]) => void;
  /** Controla só o botão "Novo" - separado de `canManageParticipations` (que também libera a seleção em lote) porque a regra de quando pode adicionar é mais restrita (soma `readOnly`/`mode`). */
  canAdd: boolean;
  emptyLabel?: string;
}) {
  const [searchText, setSearchText] = React.useState("");
  const [domain, setDomain] = React.useState<Domain>(null);
  const [selectedRows, setSelectedRows] = React.useState<ApiPeopleGroupParticipation[]>([]);

  const columns = React.useMemo(() => participationColumns({ tenantSlug }), [tenantSlug]);

  const filterFields = React.useMemo<SearchFieldDefinition[]>(
    () => [
      { name: "personType", label: "Tipo", type: "select", options: PERSON_TYPE_FILTER_OPTIONS },
      { name: "personStatus", label: "Status da pessoa", type: "text" },
      { name: "status", label: "Situação", type: "select", options: STATUS_FILTER_OPTIONS },
    ],
    [],
  );

  const buildSearchRecord = React.useCallback(
    (row: ApiPeopleGroupParticipation) => ({
      personType: row.person.personType ?? null,
      personStatus: row.person.status ?? null,
      status: formatParticipationStatus(row),
    }),
    [],
  );

  const filteredRows = React.useMemo(() => {
    const matchedByDomain = rows.filter((row) =>
      matchesDomainRecord(buildSearchRecord(row), domain, (record, field) => record[field as keyof typeof record]),
    );
    return filterParticipationRows(matchedByDomain, searchText);
  }, [rows, searchText, domain, buildSearchRecord]);

  // ListView recalcula a selecao (novo array, mesmo conteudo) a cada
  // render e notifica via efeito - updater funcional evita loop infinito
  // (mesma lógica de `action-occurrences-section.tsx`).
  const handleSelectionChange = React.useCallback((nextRows: ApiPeopleGroupParticipation[]) => {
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

  const handleBulkEnd = React.useCallback(() => {
    const activeSelected = selectedRows.filter((row) => row.isActive);
    if (activeSelected.length === 0) return;
    onBulkEndParticipations(activeSelected);
  }, [selectedRows, onBulkEndParticipations]);

  return (
    <RelationListHost<ApiPeopleGroupParticipation>
      flushToolbar
      data={filteredRows}
      searchText={searchText}
      onSearchTextChange={setSearchText}
      domain={domain}
      onDomainChange={setDomain}
      searchPlaceholder="Pesquisar participantes"
      filteredCount={filteredRows.length}
      filterFields={filterFields}
      buildSearchRecord={buildSearchRecord}
      searchActionId="people-group.participants"
      columns={columns}
      onAdd={canAdd ? onCreateParticipation : undefined}
      viewSwitcherSlot={
        <RecordBrowserViewSwitcher<"list"> value="list" options={VIEW_OPTIONS} onChange={() => undefined} />
      }
    >
      {loading ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">Carregando participantes...</p>
      ) : filteredRows.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">{emptyLabel}</p>
      ) : (
        <ListView<ApiPeopleGroupParticipation>
          data={filteredRows}
          columns={columns}
          getRowId={(row) => row.id}
          onRowClick={(row) => onOpenPerson(row.person.id)}
          enableRowSelection={canManageParticipations}
          onSelectionChange={handleSelectionChange}
          bulkActions={() => (
            <Button type="button" size="sm" variant="destructive" onClick={handleBulkEnd}>
              Encerrar vínculos selecionados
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
