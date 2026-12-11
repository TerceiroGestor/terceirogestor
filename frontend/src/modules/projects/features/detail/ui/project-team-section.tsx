"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { useConfirm } from "@/components/confirm/use-confirm";
import { useAuth } from "@/features/auth/auth-context";
import { getTenantSlugFromPath } from "@/lib/tenant-path";
import {
  createProjectTeamParticipation,
  endProjectTeamParticipation,
  listProjectTeamParticipations,
  updateProjectTeamParticipation,
  type ApiProjectTeamParticipation,
} from "@/modules/projects/api";
import { listPeopleGroups, type ApiPeopleGroup } from "@/modules/people-groups/api";
import {
  ACTION_PEOPLE_PARTICIPATION_ROLE_LABELS,
  ACTION_PEOPLE_PARTICIPATION_ROLE_OPTIONS,
} from "@/modules/actions/shared/domain/actions.constants";
import { PersonIdentityAvatarTrigger } from "@/modules/people/shared/ui/person-identity-card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ListView } from "@/web-client/views/ListView";
import { RelationListHost } from "@/web-client/relation/RelationListHost";
import { matchesDomainRecord } from "@/web-client/domain/evaluate";
import type { Domain } from "@/web-client/domain/types";
import type { SearchFieldDefinition } from "@/web-client/search/types";
import { ProjectTeamPickerDialog } from "./project-team-picker-dialog";

/**
 * Equipe individual do Projeto (revisão da hierarquia de equipe,
 * 2026-11-21; padronizada em `RelationListHost` em 2026-12-11, mesmo
 * padrão de `ActionTeamSection`) - fetch próprio via useAuth, sem
 * acoplar ao engine de abas. Convive com "Grupos de Equipe"
 * (ProjectPeopleGroup), que continua sendo um mecanismo paralelo de
 * cadastro em lote.
 */
function filterTeamRows(rows: ApiProjectTeamParticipation[], query: string) {
  const normalized = query.trim().toLocaleLowerCase("pt-BR");
  if (!normalized) return rows;
  return rows.filter((row) => {
    const values = [
      row.person.fullName,
      row.person.status,
      ACTION_PEOPLE_PARTICIPATION_ROLE_LABELS[row.role],
      ...(row.person.peopleGroupParticipations?.map(
        (participation) => participation.peopleGroup.name,
      ) ?? []),
    ]
      .filter(Boolean)
      .map((value) => String(value).toLocaleLowerCase("pt-BR"));
    return values.some((value) => value.includes(normalized));
  });
}
function buildColumns(params: {
  tenantSlug: string | null;
  readOnly: boolean;
  onRoleChange: (participationId: string, role: ApiProjectTeamParticipation["role"]) => void;
}): ColumnDef<ApiProjectTeamParticipation>[] {
  return [
    {
      id: "person",
      header: "Pessoa",
      accessorFn: (row) => row.person.fullName,
      cell: ({ row }) => (
        <div className="flex items-center gap-3">
          <PersonIdentityAvatarTrigger
            personId={row.original.person.id}
            tenantSlug={params.tenantSlug}
            fullName={row.original.person.fullName}
            avatarUrl={row.original.person.avatarUrl}
          />
          <span className="font-medium text-foreground">{row.original.person.fullName}</span>
        </div>
      ),
    },
    {
      id: "status",
      header: "Status",
      accessorFn: (row) => row.person.status ?? "",
      cell: ({ row }) => <span className="text-sm text-foreground">{row.original.person.status ?? "-"}</span>,
    },
    {
      id: "groups",
      header: "Grupos",
      accessorFn: (row) =>
        row.person.peopleGroupParticipations?.map((participation) => participation.peopleGroup.name).join(", ") ?? "",
      cell: ({ row }) => {
        const label = row.original.person.peopleGroupParticipations
          ?.map((participation) => participation.peopleGroup.name)
          .join(", ");
        return <span className="text-sm text-foreground">{label || "Sem Grupos"}</span>;
      },
    },
    {
      id: "role",
      header: "Papel",
      accessorFn: (row) => ACTION_PEOPLE_PARTICIPATION_ROLE_LABELS[row.role],
      cell: ({ row }) =>
        params.readOnly ? (
          <span className="text-xs text-muted-foreground">
            {ACTION_PEOPLE_PARTICIPATION_ROLE_LABELS[row.original.role]}
          </span>
        ) : (
          <Select
            value={row.original.role}
            onValueChange={(value) =>
              params.onRoleChange(row.original.id, value as ApiProjectTeamParticipation["role"])
            }
          >
            <SelectTrigger
              className="h-8 w-[180px] rounded-none border-0 border-b border-border/70 bg-transparent px-0 text-xs shadow-none focus:ring-0"
              onClick={(event) => event.stopPropagation()}
            >
              <SelectValue placeholder="Papel" />
            </SelectTrigger>
            <SelectContent>
              {ACTION_PEOPLE_PARTICIPATION_ROLE_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ),
    },
  ];
}

export function ProjectTeamSection({
  projectId,
  readOnly = false,
  onCountChange,
}: {
  projectId: string;
  readOnly?: boolean;
  onCountChange?: (count: number) => void;
}) {
  const { token } = useAuth();
  const { toast } = useToast();
  const { confirm } = useConfirm();
  const pathname = usePathname();
  const tenantSlug = getTenantSlugFromPath(pathname);

  const [rows, setRows] = React.useState<ApiProjectTeamParticipation[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [pickerOpen, setPickerOpen] = React.useState(false);
  const [groups, setGroups] = React.useState<ApiPeopleGroup[]>([]);
  const [searchText, setSearchText] = React.useState("");
  const [domain, setDomain] = React.useState<Domain>(null);
  const [selectedRows, setSelectedRows] = React.useState<ApiProjectTeamParticipation[]>([]);
  const [bulkEnding, setBulkEnding] = React.useState(false);

  const load = React.useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const response = await listProjectTeamParticipations(token, projectId);
      setRows(response);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [token, projectId]);

  React.useEffect(() => {
    void load();
  }, [load]);

  React.useEffect(() => {
    if (!token) return;
    listPeopleGroups(token, { isActive: true, all: true })
      .then((response) => setGroups(response.data))
      .catch(() => setGroups([]));
  }, [token]);

  React.useEffect(() => {
    onCountChange?.(rows.length);
  }, [rows, onCountChange]);

  const filterFields = React.useMemo<SearchFieldDefinition[]>(
    () => [
      { name: "name", label: "Pessoa", type: "text" },
      { name: "status", label: "Status", type: "text" },
      {
        name: "groupId",
        label: "Grupo",
        type: "select",
        options: groups.map((group) => ({ label: group.name, value: group.id })),
      },
      { name: "role", label: "Papel", type: "select", options: ACTION_PEOPLE_PARTICIPATION_ROLE_OPTIONS },
    ],
    [groups],
  );

  const buildSearchRecord = React.useCallback(
    (row: ApiProjectTeamParticipation) => ({
      name: row.person.fullName,
      status: row.person.status ?? null,
      role: row.role,
      groupId: row.person.peopleGroupParticipations?.map((participation) => participation.peopleGroup.id) ?? [],
    }),
    [],
  );

  const filteredRows = React.useMemo(() => {
    const matchedByDomain = rows.filter((row) =>
      matchesDomainRecord(buildSearchRecord(row), domain, (record, field) => record[field as keyof typeof record]),
    );
    return filterTeamRows(matchedByDomain, searchText);
  }, [rows, searchText, domain, buildSearchRecord]);

  const handleConfirmAdd = React.useCallback(
    async (personIds: string[], role: Parameters<typeof createProjectTeamParticipation>[2]["role"]) => {
      if (!token) return;
      let created = 0;
      let skipped = 0;
      for (const personId of personIds) {
        try {
          await createProjectTeamParticipation(token, projectId, { personId, role });
          created += 1;
        } catch {
          skipped += 1;
        }
      }
      toast({
        title: "Equipe atualizada",
        description: `${created} pessoa(s) adicionada(s)${skipped ? `, ${skipped} já estava(m) vinculada(s)` : ""}.`,
      });
      await load();
    },
    [token, projectId, toast, load],
  );

  // ListView recalcula a selecao (novo array, mesmo conteudo) a cada
  // render e notifica via efeito - updater funcional evita loop infinito
  // (mesma lógica de `action-occurrences-section.tsx`).
  const handleSelectionChange = React.useCallback((nextRows: ApiProjectTeamParticipation[]) => {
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

  const handleBulkEnd = React.useCallback(async () => {
    if (readOnly || selectedRows.length === 0 || !token) return;
    const confirmed = await confirm({
      title: "Encerrar participação na equipe",
      description: `Encerrar a participação de ${selectedRows.length} pessoa(s) selecionada(s) na equipe do projeto?`,
      confirmLabel: "Encerrar",
      confirmVariant: "destructive",
    });
    if (!confirmed) return;

    setBulkEnding(true);
    let ended = 0;
    let failed = 0;
    try {
      for (const participation of selectedRows) {
        try {
          await endProjectTeamParticipation(token, projectId, participation.id);
          ended += 1;
        } catch {
          failed += 1;
        }
      }
      toast({
        title: "Participação na equipe atualizada",
        description: [ended ? `Encerradas: ${ended}` : null, failed ? `Falharam: ${failed}` : null]
          .filter(Boolean)
          .join(" — "),
        variant: failed > 0 ? "destructive" : "default",
      });
      setSelectedRows([]);
      await load();
    } finally {
      setBulkEnding(false);
    }
  }, [confirm, readOnly, selectedRows, token, projectId, toast, load]);

  const handleRoleChange = React.useCallback(
    async (participationId: string, role: ApiProjectTeamParticipation["role"]) => {
      if (!token) return;
      try {
        await updateProjectTeamParticipation(token, projectId, participationId, { role });
        await load();
      } catch (err) {
        const message =
          err && typeof err === "object" && "message" in err
            ? String((err as { message?: string }).message)
            : "Falha ao atualizar papel.";
        toast({ variant: "destructive", title: "Erro", description: message });
      }
    },
    [token, projectId, toast, load],
  );

  const columns = React.useMemo(
    () =>
      buildColumns({
        tenantSlug,
        readOnly,
        onRoleChange: (id, role) => void handleRoleChange(id, role),
      }),
    [tenantSlug, readOnly, handleRoleChange],
  );

  return (
    <RelationListHost<ApiProjectTeamParticipation>
      flushToolbar
      data={filteredRows}
      searchText={searchText}
      onSearchTextChange={setSearchText}
      domain={domain}
      onDomainChange={setDomain}
      searchPlaceholder="Pesquisar equipe"
      filteredCount={filteredRows.length}
      filterFields={filterFields}
      buildSearchRecord={buildSearchRecord}
      searchActionId="project.team"
      columns={columns}
      onAdd={!readOnly ? () => setPickerOpen(true) : undefined}
    >
      {loading ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">Carregando equipe...</p>
      ) : filteredRows.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">
          {rows.length === 0
            ? "Nenhuma pessoa na equipe deste projeto ainda. Também ganha gente automaticamente quando alguém é marcado como responsável numa Oficina ou Encontro."
            : "Nenhum resultado para a busca/filtro atual."}
        </p>
      ) : (
        <ListView<ApiProjectTeamParticipation>
          data={filteredRows}
          columns={columns}
          getRowId={(row) => row.id}
          enableRowSelection={!readOnly}
          onSelectionChange={handleSelectionChange}
          bulkActions={() => (
            <Button
              type="button"
              size="sm"
              variant="destructive"
              disabled={bulkEnding}
              onClick={() => void handleBulkEnd()}
            >
              {bulkEnding ? "Encerrando..." : "Encerrar selecionados"}
            </Button>
          )}
          showColumnVisibilityButton={false}
          bordered={false}
          stickyHeaderOffsetPx={117}
        />
      )}

      <ProjectTeamPickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        onConfirm={handleConfirmAdd}
      />
    </RelationListHost>
  );
}
