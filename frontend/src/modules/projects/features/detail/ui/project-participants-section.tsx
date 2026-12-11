"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import { RelationListHost } from "@/web-client/relation/RelationListHost";
import { ListView } from "@/web-client/views/ListView";
import { matchesDomainRecord } from "@/web-client/domain/evaluate";
import type { Domain } from "@/web-client/domain/types";
import type { SearchFieldDefinition } from "@/web-client/search/types";
import type { ApiProjectEnrollment } from "@/modules/projects/api";
import {
  PROJECT_PARTICIPATION_ROLE_LABELS,
  PROJECT_PARTICIPATION_ROLE_OPTIONS,
} from "@/modules/projects/shared/domain/projects.constants";
import { formatDateOnlyPtBR } from "@/lib/date";
import { PersonIdentityAvatarTrigger } from "@/modules/people/shared/ui/person-identity-card";

const ENROLLMENT_STATUS_OPTIONS = [
  { label: "Ativa", value: "ACTIVE" },
  { label: "Encerrada", value: "ENDED" },
];

function filterEnrollmentRows(rows: ApiProjectEnrollment[], query: string) {
  const normalized = query.trim().toLocaleLowerCase("pt-BR");
  if (!normalized) return rows;
  return rows.filter((row) => {
    const values = [
      row.person.fullName,
      row.person.status ?? "",
      PROJECT_PARTICIPATION_ROLE_LABELS[row.role] ?? row.role,
      row.peopleGroups.map((peopleGroup) => peopleGroup.name).join(" "),
      row.status === "ACTIVE" ? "Ativa" : "Encerrada",
      formatDateOnlyPtBR(row.startsAt),
      formatDateOnlyPtBR(row.endsAt),
    ]
      .join(" ")
      .toLocaleLowerCase("pt-BR");
    return values.includes(normalized);
  });
}

function enrollmentColumns({ tenantSlug }: { tenantSlug: string }): ColumnDef<ApiProjectEnrollment, unknown>[] {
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
            birthDate={row.original.person.birthDate ?? null}
            avatarUrl={row.original.person.avatarUrl}
            hasHealthCondition={row.original.person.hasHealthCondition}
            hasMedication={row.original.person.hasMedication}
          />
          <span className="font-medium text-foreground">{row.original.person.fullName}</span>
        </div>
      ),
    },
    {
      id: "personStatus",
      header: "Status",
      accessorFn: (row) => row.person.status ?? "",
      cell: ({ row }) => <span className="text-sm text-foreground">{row.original.person.status?.trim() || "-"}</span>,
    },
    {
      accessorKey: "role",
      header: "Papel",
      cell: ({ row }) => (
        <span>{PROJECT_PARTICIPATION_ROLE_LABELS[row.original.role] ?? row.original.role}</span>
      ),
    },
    {
      accessorKey: "peopleGroups",
      header: "Grupos",
      cell: ({ row }) => {
        const label = row.original.peopleGroups.map((peopleGroup) => peopleGroup.name).join(", ");
        return <span>{label || "Sem Grupos"}</span>;
      },
    },
    {
      accessorKey: "status",
      header: "Situação",
      cell: ({ row }) => (
        <span className="text-foreground">{row.original.status === "ACTIVE" ? "Ativa" : "Encerrada"}</span>
      ),
    },
    {
      id: "startsAt",
      header: "Início",
      accessorFn: (row) => row.startsAt ?? "",
      cell: ({ row }) => <span className="text-sm text-foreground">{formatDateOnlyPtBR(row.original.startsAt)}</span>,
    },
    {
      id: "endsAt",
      header: "Término",
      accessorFn: (row) => row.endsAt ?? "",
      cell: ({ row }) => <span className="text-sm text-foreground">{formatDateOnlyPtBR(row.original.endsAt)}</span>,
    },
  ];
}

export function ProjectParticipantsSection({
  rows,
  loading,
  canAdd,
  canDeleteEnrollments,
  tenantSlug,
  onOpenEnrollment,
  onAddEnrollment,
  onBulkEndEnrollment,
}: {
  rows: ApiProjectEnrollment[];
  loading: boolean;
  canAdd: boolean;
  canDeleteEnrollments: boolean;
  tenantSlug: string;
  onOpenEnrollment: (enrollmentId: string) => void;
  onAddEnrollment: () => void;
  onBulkEndEnrollment: (enrollments: ApiProjectEnrollment[]) => void;
}) {
  const [searchText, setSearchText] = React.useState("");
  const [domain, setDomain] = React.useState<Domain>(null);
  const [selectedRows, setSelectedRows] = React.useState<ApiProjectEnrollment[]>([]);

  const columns = React.useMemo(() => enrollmentColumns({ tenantSlug }), [tenantSlug]);

  const groupOptions = React.useMemo(() => {
    const seen = new Map<string, string>();
    for (const row of rows) {
      for (const group of row.peopleGroups) {
        seen.set(group.id, group.name);
      }
    }
    return Array.from(seen, ([value, label]) => ({ value, label }));
  }, [rows]);

  const filterFields = React.useMemo<SearchFieldDefinition[]>(
    () => [
      { name: "role", label: "Papel", type: "select", options: PROJECT_PARTICIPATION_ROLE_OPTIONS },
      { name: "personStatus", label: "Status", type: "text" },
      { name: "groupId", label: "Grupos", type: "select", options: groupOptions },
      { name: "status", label: "Situação", type: "select", options: ENROLLMENT_STATUS_OPTIONS },
      { name: "startsAt", label: "Início", type: "date" },
      { name: "endsAt", label: "Término", type: "date" },
    ],
    [groupOptions],
  );

  const buildSearchRecord = React.useCallback(
    (row: ApiProjectEnrollment) => ({
      role: row.role,
      personStatus: row.person.status ?? null,
      groupId: row.peopleGroups.map((group) => group.id),
      status: row.status,
      startsAt: row.startsAt,
      endsAt: row.endsAt,
    }),
    [],
  );

  const filteredRows = React.useMemo(() => {
    const matchedByDomain = rows.filter((row) =>
      matchesDomainRecord(buildSearchRecord(row), domain, (record, field) => record[field as keyof typeof record]),
    );
    return filterEnrollmentRows(matchedByDomain, searchText);
  }, [rows, searchText, domain, buildSearchRecord]);

  // ListView recalcula a selecao (novo array, mesmo conteudo) a cada
  // render e notifica via efeito - updater funcional evita loop infinito
  // (mesma lógica de `action-occurrences-section.tsx`).
  const handleSelectionChange = React.useCallback((nextRows: ApiProjectEnrollment[]) => {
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
    const activeSelected = selectedRows.filter((row) => row.status !== "ENDED");
    if (activeSelected.length === 0) return;
    onBulkEndEnrollment(activeSelected);
  }, [selectedRows, onBulkEndEnrollment]);

  return (
    <RelationListHost<ApiProjectEnrollment>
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
      searchActionId="project.enrollments"
      columns={columns}
      onAdd={canAdd ? onAddEnrollment : undefined}
    >
      {loading ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">Carregando participantes...</p>
      ) : filteredRows.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">Nenhum vínculo.</p>
      ) : (
        <ListView<ApiProjectEnrollment>
          data={filteredRows}
          columns={columns}
          getRowId={(row) => row.id}
          onRowClick={(row) => onOpenEnrollment(row.id)}
          enableRowSelection={canDeleteEnrollments}
          onSelectionChange={handleSelectionChange}
          bulkActions={() => (
            <Button type="button" size="sm" variant="destructive" onClick={handleBulkEnd}>
              Encerrar matrículas selecionadas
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
