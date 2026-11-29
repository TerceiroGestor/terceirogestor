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
import { ProjectTeamPickerDialog } from "./project-team-picker-dialog";

/**
 * Equipe individual do Projeto (revisão da hierarquia de equipe,
 * 2026-11-21) - mesmo padrão autocontido de ProjectGoalsSection/
 * ProjectFundingSourcesSection (fetch próprio via useAuth, sem acoplar ao
 * engine de abas). Convive com "Grupos de Equipe" (ProjectPeopleGroup),
 * que continua sendo um mecanismo paralelo de cadastro em lote.
 */
function buildColumns(params: {
  tenantSlug: string | null;
  readOnly: boolean;
  onEnd: (participationId: string) => void;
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
          <div className="space-y-0.5">
            <div className="font-medium text-foreground">{row.original.person.fullName}</div>
            <div className="text-xs text-muted-foreground">
              {row.original.person.status ?? "-"}
              {row.original.person.peopleGroupParticipations?.length
                ? ` - ${row.original.person.peopleGroupParticipations
                  .map((participation) => participation.peopleGroup.name)
                  .join(", ")}`
                : ""}
            </div>
          </div>
        </div>
      ),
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
    {
      id: "actions",
      header: "",
      cell: ({ row }) =>
        !params.readOnly ? (
          <div className="flex justify-end">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-8 rounded-none border-b border-border/60 px-1"
              onClick={(event) => {
                event.stopPropagation();
                params.onEnd(row.original.id);
              }}
            >
              Encerrar
            </Button>
          </div>
        ) : null,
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
  const [groupFilter, setGroupFilter] = React.useState<string>("all");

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

  const filteredRows = React.useMemo(() => {
    if (groupFilter === "all") return rows;
    return rows.filter((row) =>
      row.person.peopleGroupParticipations?.some(
        (participation) => participation.peopleGroup.id === groupFilter,
      ),
    );
  }, [rows, groupFilter]);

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

  const handleEnd = React.useCallback(
    async (participationId: string) => {
      if (!token) return;
      const confirmed = await confirm({
        title: "Encerrar participação na equipe",
        description: "Encerrar a participação desta pessoa na equipe do projeto?",
        confirmLabel: "Encerrar",
        confirmVariant: "destructive",
      });
      if (!confirmed) return;
      try {
        await endProjectTeamParticipation(token, projectId, participationId);
        await load();
      } catch (err) {
        const message =
          err && typeof err === "object" && "message" in err
            ? String((err as { message?: string }).message)
            : "Falha ao encerrar participação.";
        toast({ variant: "destructive", title: "Erro", description: message });
      }
    },
    [confirm, token, projectId, toast, load],
  );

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
        onEnd: (id) => void handleEnd(id),
        onRoleChange: (id, role) => void handleRoleChange(id, role),
      }),
    [tenantSlug, readOnly, handleEnd, handleRoleChange],
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Equipe deste projeto. Também ganha gente automaticamente quando
          alguém é marcado como responsável numa Oficina ou Encontro.
        </p>
        {!readOnly ? (
          <Button size="sm" onClick={() => setPickerOpen(true)} className="shrink-0">
            Adicionar pessoa
          </Button>
        ) : null}
      </div>

      <div className="max-w-[260px]">
        <Select value={groupFilter} onValueChange={setGroupFilter}>
          <SelectTrigger className="h-9">
            <SelectValue placeholder="Filtrar por Grupo" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os Grupos</SelectItem>
            {groups.map((group) => (
              <SelectItem key={group.id} value={group.id}>
                {group.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Carregando...</p>
      ) : filteredRows.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {rows.length === 0
            ? "Nenhuma pessoa na equipe deste projeto ainda."
            : "Nenhuma pessoa da equipe está nesse Grupo."}
        </p>
      ) : (
        <ListView<ApiProjectTeamParticipation>
          data={filteredRows}
          columns={columns}
          getRowId={(row) => row.id}
          showColumnVisibilityButton={false}
          bordered={false}
        />
      )}

      <ProjectTeamPickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        onConfirm={handleConfirmAdd}
      />
    </div>
  );
}
