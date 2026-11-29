"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { usePathname } from "next/navigation";
import { SectionDialog } from "@/components/section-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { getTenantSlugFromPath } from "@/lib/tenant-path";
import { listPeople, type ApiPerson } from "@/modules/people/api";
import { listProjectTeamParticipations } from "@/modules/projects/api";
import { PersonIdentityAvatarTrigger } from "@/modules/people/shared/ui/person-identity-card";
import { resolvePersonDisplayNames } from "@/modules/people/shared/domain/utils";
import type { ActionPeopleParticipationRole } from "@/modules/actions/api";
import { ACTION_PEOPLE_PARTICIPATION_ROLE_OPTIONS } from "@/modules/actions/shared/domain/actions.constants";
import { SearchBar } from "@/web-client/control-panel/SearchBar";
import { PaginationBar } from "@/web-client/ui/PaginationBar";
import { TableView } from "@/web-client/views/TableView";
import { useAuth } from "@/features/auth/auth-context";

/**
 * Padrão único de seleção de Equipe (Fase 1 do plano de Oficinas/
 * Percursos, 2026-11-29): lista primeiro quem já é Equipe do Projeto
 * (`ProjectTeamParticipation`), com uma aba secundária de busca livre
 * (`listPeople`, sem escopo) pra adicionar gente nova - mesmo padrão
 * usado nos 3 pontos (Equipe da Oficina, Responsáveis do Encontro na
 * criação em lote, Responsáveis no Detail do Encontro). Criar pessoa
 * nova sem sair do fluxo continua fora de escopo (já registrado em
 * `docs/backlog.md`).
 */
type PickablePerson = {
  id: string;
  fullName: string;
  socialName?: string | null;
  birthDate?: string | null;
  avatarUrl?: string | null;
  hasHealthCondition?: boolean;
  hasMedication?: boolean;
  status?: string | null;
  personType?: string | null;
};

type TeamMemberPickerDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  maxSelectable: number;
  excludePersonIds?: string[];
  title?: string;
  description?: string;
  onConfirm: (
    personIds: string[],
    role: ActionPeopleParticipationRole,
  ) => Promise<void>;
};

function toPickablePerson(person: ApiPerson): PickablePerson {
  return {
    id: person.id,
    fullName: person.fullName,
    socialName: person.socialName,
    birthDate: person.birthDate ?? null,
    avatarUrl: person.avatarUrl,
    hasHealthCondition: person.hasHealthCondition ?? false,
    hasMedication: person.hasMedication ?? false,
    status: person.status ?? null,
    personType: person.personType ?? null,
  };
}

export function TeamMemberPickerDialog({
  open,
  onOpenChange,
  projectId,
  maxSelectable,
  excludePersonIds,
  title = "Adicionar à equipe",
  description,
  onConfirm,
}: TeamMemberPickerDialogProps) {
  const { token } = useAuth();
  const pathname = usePathname();
  const tenantSlug = getTenantSlugFromPath(pathname);

  const excludeSet = React.useMemo(
    () => new Set(excludePersonIds ?? []),
    [excludePersonIds],
  );

  const [sourceMode, setSourceMode] = React.useState<"team" | "search">("team");

  const [teamRows, setTeamRows] = React.useState<PickablePerson[]>([]);
  const [teamLoading, setTeamLoading] = React.useState(true);
  const [teamFilter, setTeamFilter] = React.useState("");

  const [searchRows, setSearchRows] = React.useState<PickablePerson[]>([]);
  const [searchLoading, setSearchLoading] = React.useState(true);
  const [searchError, setSearchError] = React.useState<string | null>(null);
  const [pageCount, setPageCount] = React.useState(0);
  const [pagination, setPagination] = React.useState({ pageIndex: 0, pageSize: 10 });
  const [searchText, setSearchText] = React.useState("");

  const [role, setRole] = React.useState<ActionPeopleParticipationRole>("FACILITADOR");
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!open) {
      setSelectedIds([]);
      setSearchText("");
      setTeamFilter("");
      setSourceMode("team");
    }
  }, [open]);

  const loadTeam = React.useCallback(async () => {
    if (!token || !open) return;
    setTeamLoading(true);
    try {
      const response = await listProjectTeamParticipations(token, projectId);
      setTeamRows(
        response
          .filter((participation) => !excludeSet.has(participation.person.id))
          .map((participation) => ({
            id: participation.person.id,
            fullName: participation.person.fullName,
            avatarUrl: participation.person.avatarUrl,
            status: participation.person.status,
          })),
      );
    } catch {
      setTeamRows([]);
    } finally {
      setTeamLoading(false);
    }
  }, [token, open, projectId, excludeSet]);

  React.useEffect(() => {
    void loadTeam();
  }, [loadTeam]);

  const loadSearch = React.useCallback(async () => {
    if (!token || !open) return;
    setSearchLoading(true);
    setSearchError(null);
    try {
      const response = await listPeople(token, {
        q: searchText.trim() || undefined,
        page: pagination.pageIndex + 1,
        limit: pagination.pageSize,
      });
      setSearchRows(
        response.data
          .filter((person) => !excludeSet.has(person.id))
          .map(toPickablePerson),
      );
      setPageCount(response.pagination.pages);
    } catch (err) {
      const message =
        err && typeof err === "object" && "message" in err
          ? String((err as { message?: string }).message)
          : "Falha ao carregar pessoas.";
      setSearchError(message);
      setSearchRows([]);
      setPageCount(0);
    } finally {
      setSearchLoading(false);
    }
  }, [token, open, pagination.pageIndex, pagination.pageSize, searchText, excludeSet]);

  React.useEffect(() => {
    if (!open) return;
    setPagination((previous) => ({ ...previous, pageIndex: 0 }));
  }, [open, searchText]);

  React.useEffect(() => {
    if (!open || sourceMode !== "search") return;
    void loadSearch();
  }, [loadSearch, open, sourceMode]);

  const filteredTeamRows = React.useMemo(() => {
    const q = teamFilter.trim().toLowerCase();
    if (!q) return teamRows;
    return teamRows.filter((row) => row.fullName.toLowerCase().includes(q));
  }, [teamFilter, teamRows]);

  const toggleSelected = React.useCallback(
    (personId: string) => {
      setSelectedIds((previous) => {
        if (previous.includes(personId)) {
          return previous.filter((id) => id !== personId);
        }
        if (previous.length >= maxSelectable) return previous;
        return [...previous, personId];
      });
    },
    [maxSelectable],
  );

  const handleConfirm = React.useCallback(async () => {
    if (selectedIds.length === 0) return;
    setSaving(true);
    try {
      await onConfirm(selectedIds, role);
      setSelectedIds([]);
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  }, [onConfirm, onOpenChange, role, selectedIds]);

  const columns = React.useMemo<ColumnDef<PickablePerson>[]>(
    () => [
      {
        id: "select",
        header: "",
        enableSorting: false,
        cell: ({ row }) => (
          <Checkbox
            checked={selectedIds.includes(row.original.id)}
            disabled={
              !selectedIds.includes(row.original.id) &&
              selectedIds.length >= maxSelectable
            }
            onCheckedChange={() => toggleSelected(row.original.id)}
            aria-label={`Selecionar ${row.original.fullName}`}
          />
        ),
      },
      {
        accessorKey: "fullName",
        header: "Pessoa",
        cell: ({ row }) => {
          const display = resolvePersonDisplayNames(
            row.original.fullName,
            row.original.socialName,
          );
          return (
            <div className="flex items-center gap-3">
              <PersonIdentityAvatarTrigger
                personId={row.original.id}
                tenantSlug={tenantSlug}
                fullName={row.original.fullName}
                socialName={row.original.socialName}
                birthDate={row.original.birthDate ?? null}
                avatarUrl={row.original.avatarUrl}
                hasHealthCondition={row.original.hasHealthCondition ?? false}
                hasMedication={row.original.hasMedication ?? false}
              />
              <div className="space-y-0.5">
                <p className="text-xs font-semibold">{display.primary}</p>
                <p className="text-[11px] text-muted-foreground">
                  {row.original.personType ?? "-"} - {row.original.status ?? "-"}
                </p>
              </div>
            </div>
          );
        },
      },
    ],
    [maxSelectable, selectedIds, tenantSlug, toggleSelected],
  );

  return (
    <SectionDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={
        description ?? `Selecione até ${maxSelectable} pessoas e o papel que elas terão.`
      }
      contentClassName="max-w-[900px] overflow-hidden"
      footer={
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-muted-foreground">
            Selecionados: <strong>{selectedIds.length}</strong> / {maxSelectable}
          </span>
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={saving || selectedIds.length === 0}
              onClick={() => void handleConfirm()}
            >
              {saving ? "Adicionando..." : `Adicionar (${selectedIds.length})`}
            </Button>
          </div>
        </div>
      }
    >
      <div className="flex max-h-[72vh] flex-col gap-4 overflow-hidden">
        <div className="flex items-end gap-4">
          <div className="min-w-[220px]">
            <div className="mb-2 text-xs font-medium text-muted-foreground">Papel</div>
            <Select
              value={role}
              onValueChange={(value) => setRole(value as ActionPeopleParticipationRole)}
            >
              <SelectTrigger className="h-9">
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
          </div>
        </div>

        <Tabs value={sourceMode} onValueChange={(value) => setSourceMode(value as "team" | "search")}>
          <TabsList>
            <TabsTrigger value="team">Equipe do Projeto</TabsTrigger>
            <TabsTrigger value="search">Buscar pessoa</TabsTrigger>
          </TabsList>

          <TabsContent value="team" className="flex min-h-0 flex-1 flex-col gap-3">
            <SearchBar
              value={teamFilter}
              onChange={setTeamFilter}
              placeholder="Filtrar equipe do projeto"
            />
            <div className="min-h-0 flex-1 overflow-auto">
              <div className="min-w-0 overflow-x-auto">
                <TableView
                  data={filteredTeamRows}
                  columns={columns}
                  minWidthClassName="min-w-[640px]"
                  showColumnVisibilityButton={false}
                  onRowClick={(row) => toggleSelected(row.id)}
                />
              </div>
            </div>
            {teamLoading ? (
              <p className="text-xs text-muted-foreground">Carregando...</p>
            ) : filteredTeamRows.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Ninguém na equipe do projeto ainda - use &quot;Buscar pessoa&quot;.
              </p>
            ) : null}
          </TabsContent>

          <TabsContent value="search" className="flex min-h-0 flex-1 flex-col gap-3">
            {searchError ? (
              <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                {searchError}
              </div>
            ) : null}
            <SearchBar
              value={searchText}
              onChange={(next) => {
                setSearchText(next);
                setPagination((previous) => ({ ...previous, pageIndex: 0 }));
              }}
              placeholder="Pesquisar pessoa"
            />
            <div className="min-h-0 flex-1 overflow-auto">
              <div className="min-w-0 overflow-x-auto">
                <TableView
                  data={searchRows}
                  columns={columns}
                  minWidthClassName="min-w-[640px]"
                  showColumnVisibilityButton={false}
                  onRowClick={(row) => toggleSelected(row.id)}
                />
              </div>
            </div>
            <div className="border-t border-border/50 pt-3">
              <PaginationBar
                pageIndex={pagination.pageIndex}
                pageCount={pageCount}
                pageSize={pagination.pageSize}
                onPageIndexChange={(next) => setPagination((previous) => ({ ...previous, pageIndex: next }))}
                onPageSizeChange={(next) => setPagination({ pageIndex: 0, pageSize: next })}
                disabled={searchLoading}
              />
            </div>
            {searchLoading ? <p className="text-xs text-muted-foreground">Carregando...</p> : null}
          </TabsContent>
        </Tabs>
      </div>
    </SectionDialog>
  );
}
