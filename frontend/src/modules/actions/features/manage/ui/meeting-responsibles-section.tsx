"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { useConfirm } from "@/components/confirm/use-confirm";
import { getTenantSlugFromPath } from "@/lib/tenant-path";
import {
  addMeetingTeamParticipations,
  listMeetingTeamParticipations,
  removeMeetingTeamParticipation,
  type ApiMeetingTeamParticipation,
} from "@/modules/actions/api";
import { ACTION_PEOPLE_PARTICIPATION_ROLE_LABELS, ACTION_PEOPLE_PARTICIPATION_ROLE_OPTIONS } from "@/modules/actions/shared/domain/actions.constants";
import { PersonIdentityAvatarTrigger } from "@/modules/people/shared/ui/person-identity-card";
import { RelationListHost } from "@/web-client/relation/RelationListHost";
import { ListView } from "@/web-client/views/ListView";
import { matchesDomainRecord } from "@/web-client/domain/evaluate";
import type { Domain } from "@/web-client/domain/types";
import type { SearchFieldDefinition } from "@/web-client/search/types";
import { TeamMemberPickerDialog } from "./team-member-picker-dialog";

const MEETING_TEAM_MAX = 10;

function filterResponsibleRows(rows: ApiMeetingTeamParticipation[], query: string) {
  const normalized = query.trim().toLocaleLowerCase("pt-BR");
  if (!normalized) return rows;
  return rows.filter((row) => {
    const values = [row.person.fullName, row.person.status ?? "", ACTION_PEOPLE_PARTICIPATION_ROLE_LABELS[row.role]]
      .join(" ")
      .toLocaleLowerCase("pt-BR");
    return values.includes(normalized);
  });
}

function buildColumns(params: { tenantSlug: string | null }): ColumnDef<ApiMeetingTeamParticipation>[] {
  return [
    {
      id: "person",
      header: "Responsável",
      accessorFn: (row) => row.person.fullName,
      cell: ({ row }) => (
        <div className="flex items-center gap-3">
          <PersonIdentityAvatarTrigger
            personId={row.original.person.id}
            tenantSlug={params.tenantSlug}
            fullName={row.original.person.fullName}
            birthDate={row.original.person.birthDate ?? null}
            avatarUrl={row.original.person.avatarUrl}
          />
          <span className="font-medium">{row.original.person.fullName}</span>
        </div>
      ),
    },
    {
      id: "status",
      header: "Status",
      accessorFn: (row) => row.person.status ?? "",
      cell: ({ row }) => <span className="text-sm text-foreground">{row.original.person.status?.trim() || "-"}</span>,
    },
    {
      id: "role",
      header: "Papel",
      accessorFn: (row) => ACTION_PEOPLE_PARTICIPATION_ROLE_LABELS[row.role],
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground">
          {ACTION_PEOPLE_PARTICIPATION_ROLE_LABELS[row.original.role]}
        </span>
      ),
    },
  ];
}

export function MeetingResponsiblesSection({
  token,
  projectId,
  actionId,
  occurrenceId,
  canUpdate,
  onCountChange,
}: {
  token: string;
  projectId: string;
  actionId: string;
  occurrenceId: string;
  canUpdate: boolean;
  onCountChange?: (count: number) => void;
}) {
  const { toast } = useToast();
  const { confirm } = useConfirm();
  const pathname = usePathname();
  const tenantSlug = getTenantSlugFromPath(pathname);

  const [rows, setRows] = React.useState<ApiMeetingTeamParticipation[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [pickerOpen, setPickerOpen] = React.useState(false);
  const [searchText, setSearchText] = React.useState("");
  const [domain, setDomain] = React.useState<Domain>(null);
  const [selectedRows, setSelectedRows] = React.useState<ApiMeetingTeamParticipation[]>([]);
  const [bulkRemoving, setBulkRemoving] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const response = await listMeetingTeamParticipations(
        token,
        projectId,
        actionId,
        occurrenceId,
      );
      setRows(response);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [token, projectId, actionId, occurrenceId]);

  React.useEffect(() => {
    void load();
  }, [load]);

  React.useEffect(() => {
    onCountChange?.(rows.length);
  }, [rows, onCountChange]);

  const handleConfirmAdd = React.useCallback(
    async (personIds: string[], role: Parameters<typeof addMeetingTeamParticipations>[4]["role"]) => {
      try {
        const result = await addMeetingTeamParticipations(token, projectId, actionId, occurrenceId, {
          personIds,
          role,
        });
        const cascadedUp = result.cascaded.filter((item) => item.activity || item.project);
        if (cascadedUp.length > 0) {
          const names = cascadedUp.map((item) => item.fullName).join(", ");
          const scopes = [
            cascadedUp.some((item) => item.activity) ? "a equipe desta Oficina" : null,
            cascadedUp.some((item) => item.project) ? "a equipe do Projeto" : null,
          ].filter(Boolean);
          toast({
            title: "Equipe atualizada",
            description: `${names} ${cascadedUp.length > 1 ? "foram adicionados a" : "foi adicionado a"} ${scopes.join(" e ")}.`,
          });
        }
        if (result.scheduleWarnings?.length) {
          toast({
            title: "Aviso de agenda",
            description: result.scheduleWarnings.join(" "),
          });
        }
        await load();
      } catch (err) {
        const message =
          err && typeof err === "object" && "message" in err
            ? String((err as { message?: string }).message)
            : "Falha ao adicionar responsável.";
        toast({ variant: "destructive", title: "Erro", description: message });
      }
    },
    [token, projectId, actionId, occurrenceId, toast, load],
  );

  const columns = React.useMemo(() => buildColumns({ tenantSlug }), [tenantSlug]);

  const filterFields = React.useMemo<SearchFieldDefinition[]>(
    () => [
      { name: "status", label: "Status", type: "text" },
      { name: "role", label: "Papel", type: "select", options: ACTION_PEOPLE_PARTICIPATION_ROLE_OPTIONS },
    ],
    [],
  );

  const buildSearchRecord = React.useCallback(
    (row: ApiMeetingTeamParticipation) => ({ status: row.person.status ?? null, role: row.role }),
    [],
  );

  const filteredRows = React.useMemo(() => {
    const matchedByDomain = rows.filter((row) =>
      matchesDomainRecord(buildSearchRecord(row), domain, (record, field) => record[field as keyof typeof record]),
    );
    return filterResponsibleRows(matchedByDomain, searchText);
  }, [rows, searchText, domain, buildSearchRecord]);

  // ListView recalcula a selecao (novo array, mesmo conteudo) a cada
  // render e notifica via efeito - updater funcional evita loop infinito
  // (mesma lógica de `action-occurrences-section.tsx`).
  const handleSelectionChange = React.useCallback((nextRows: ApiMeetingTeamParticipation[]) => {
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
      title: "Remover responsáveis",
      description: `Remover ${selectedRows.length} responsável(is) deste encontro? Não afeta a equipe da Oficina ou do Projeto.`,
      confirmLabel: "Remover",
      confirmVariant: "destructive",
    });
    if (!confirmed) return;

    setBulkRemoving(true);
    let removed = 0;
    let failed = 0;
    try {
      for (const participation of selectedRows) {
        try {
          await removeMeetingTeamParticipation(token, projectId, actionId, occurrenceId, participation.id);
          removed += 1;
        } catch {
          failed += 1;
        }
      }
      toast({
        title: "Responsáveis atualizados",
        description: [removed ? `Removidos: ${removed}` : null, failed ? `Falharam: ${failed}` : null]
          .filter(Boolean)
          .join(" — "),
        variant: failed > 0 ? "destructive" : "default",
      });
      setSelectedRows([]);
      await load();
    } finally {
      setBulkRemoving(false);
    }
  }, [confirm, selectedRows, token, projectId, actionId, occurrenceId, toast, load]);

  return (
    <RelationListHost<ApiMeetingTeamParticipation>
      flushToolbar
      data={filteredRows}
      searchText={searchText}
      onSearchTextChange={setSearchText}
      domain={domain}
      onDomainChange={setDomain}
      searchPlaceholder="Pesquisar responsáveis"
      filteredCount={filteredRows.length}
      filterFields={filterFields}
      buildSearchRecord={buildSearchRecord}
      searchActionId="actions.meeting.responsibles"
      columns={columns}
      onAdd={canUpdate && rows.length < MEETING_TEAM_MAX ? () => setPickerOpen(true) : undefined}
    >
      {loading ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">Carregando...</p>
      ) : filteredRows.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">
          {rows.length === 0
            ? "Nenhum responsável registrado para este encontro ainda."
            : "Nenhum resultado para a busca/filtro atual."}
        </p>
      ) : (
        <ListView<ApiMeetingTeamParticipation>
          data={filteredRows}
          columns={columns}
          getRowId={(row) => row.id}
          enableRowSelection={canUpdate}
          onSelectionChange={handleSelectionChange}
          bulkActions={() => (
            <Button
              type="button"
              size="sm"
              variant="destructive"
              disabled={bulkRemoving}
              onClick={() => void handleBulkRemove()}
            >
              {bulkRemoving ? "Removendo..." : "Remover selecionados"}
            </Button>
          )}
          showColumnVisibilityButton={false}
          bordered={false}
          stickyHeaderOffsetPx={117}
        />
      )}

      <TeamMemberPickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        projectId={projectId}
        excludePersonIds={rows.map((row) => row.person.id)}
        maxSelectable={Math.max(0, MEETING_TEAM_MAX - rows.length)}
        title="Adicionar responsável pelo encontro"
        onConfirm={handleConfirmAdd}
      />
    </RelationListHost>
  );
}
