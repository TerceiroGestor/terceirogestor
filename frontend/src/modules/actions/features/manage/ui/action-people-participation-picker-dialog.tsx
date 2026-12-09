"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SectionDialog } from "@/components/section-dialog";
import { buildQueryFacets } from "@/web-client/control-panel/queryFacets";
import { SearchBar } from "@/web-client/control-panel/SearchBar";
import { SearchPanelMenu } from "@/web-client/control-panel/SearchPanelMenu";
import { removeConditionAtIndex } from "@/web-client/domain/conditions";
import type { Domain } from "@/web-client/domain/types";
import { useEntityPickerSearch } from "@/web-client/hooks/useEntityPickerSearch";
import { getTenantSlugFromPath } from "@/lib/tenant-path";
import {
  listEligibleActivityPeople,
  type ActionPeopleParticipationRole,
} from "@/modules/actions/api";
import { type ApiProjectEnrollment } from "@/modules/projects/api";
import {
  ACTION_PEOPLE_PARTICIPATION_ROLE_LABELS,
  ACTION_PEOPLE_PARTICIPATION_ROLE_OPTIONS,
} from "@/modules/actions/shared/domain/actions.constants";
import { PROJECT_PARTICIPATION_ROLE_LABELS } from "@/modules/projects/shared/domain/projects.constants";
import { peopleSearchView } from "@/web-client/registry/searchViews/people";
import { PersonIdentityCell } from "@/modules/people/shared/ui/person-identity-cell";
import { PaginationCompact } from "@/web-client/ui/PaginationCompact";
import { TableView } from "@/web-client/views/TableView";

type ActionPeopleParticipationPickerDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  token: string;
  projectId: string;
  actionId: string;
  onPick: (params: {
    enrollment: ApiProjectEnrollment;
    role: ActionPeopleParticipationRole;
  }) => void;
  /**
   * "PARTICIPANT" (aba Participantes, revisão da estrutura de Projetos,
   * 2026-11-24) esconde o seletor de Papel - participante direto não tem
   * papel variável, sempre PARTICIPANTE. Default "TEAM" (aba Equipe).
   */
  participationKind?: "PARTICIPANT" | "TEAM";
  title?: string;
};

function mergeUniqueEnrollments(current: ApiProjectEnrollment[], incoming: ApiProjectEnrollment[]) {
  return Array.from(new Map([...current, ...incoming].map((item) => [item.id, item])).values());
}

export function ActionPeopleParticipationPickerDialog({
  open,
  onOpenChange,
  token,
  projectId,
  actionId,
  onPick,
  participationKind = "TEAM",
  title = "Adicionar pessoa",
}: ActionPeopleParticipationPickerDialogProps) {
  const pathname = usePathname();
  const tenantSlug = getTenantSlugFromPath(pathname);
  const isParticipant = participationKind === "PARTICIPANT";

  const [domain, setDomain] = React.useState<Domain>(null);
  const [groupBy, setGroupBy] = React.useState<string[]>([]);
  const [role, setRole] = React.useState<ActionPeopleParticipationRole>(
    isParticipant ? "PARTICIPANTE" : "FACILITADOR",
  );
  const [selectedRows, setSelectedRows] = React.useState<ApiProjectEnrollment[]>([]);
  const [saving, setSaving] = React.useState(false);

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
      const response = await listEligibleActivityPeople(token, projectId, actionId, {
        q: searchText.trim() || undefined,
        filters: domain,
        participationKind,
        page: pageIndex + 1,
        limit: pageSize,
      });
      return {
        data: response.data,
        pageCount: response.pagination.pages,
        totalCount: response.pagination.total,
      };
    },
    [actionId, domain, participationKind, projectId, token],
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
  } = useEntityPickerSearch<ApiProjectEnrollment>({
    open,
    fetchPage,
    errorMessage: "Falha ao carregar pessoas.",
    resetPageDeps: [domain],
  });

  React.useEffect(() => {
    if (!open) setSelectedRows([]);
  }, [open]);

  const removeDomainCondition = React.useCallback((index: number) => {
    setDomain((previous) => removeConditionAtIndex(previous, "and", index));
  }, []);

  const queryFacets = React.useMemo(
    () =>
      buildQueryFacets({
        domain,
        groupBy,
        searchView: peopleSearchView,
        onClearGroupBy: () => setGroupBy([]),
        onClearDomain: () => setDomain(null),
        onRemoveDomainCondition: removeDomainCondition,
      }),
    [domain, groupBy, removeDomainCondition],
  );

  const toggleSelected = React.useCallback((enrollment: ApiProjectEnrollment) => {
    setSelectedRows((previous) =>
      previous.some((item) => item.id === enrollment.id)
        ? previous.filter((item) => item.id !== enrollment.id)
        : mergeUniqueEnrollments(previous, [enrollment]),
    );
  }, []);

  const columns = React.useMemo<ColumnDef<ApiProjectEnrollment>[]>(
    () => [
      {
        id: "select",
        header: () => {
          const pageSelected =
            rows.length > 0 &&
            rows.every((enrollment) =>
              selectedRows.some((selected) => selected.id === enrollment.id),
            );
          return (
            <Checkbox
              checked={pageSelected}
              onCheckedChange={(next) => {
                setSelectedRows((previous) =>
                  next
                    ? mergeUniqueEnrollments(previous, rows)
                    : previous.filter((item) => !rows.some((row) => row.id === item.id)),
                );
              }}
              aria-label="Selecionar pessoas da página"
            />
          );
        },
        enableSorting: false,
        enableHiding: false,
        cell: ({ row }) => (
          <Checkbox
            checked={selectedRows.some((item) => item.id === row.original.id)}
            onCheckedChange={() => toggleSelected(row.original)}
            aria-label={`Selecionar ${row.original.person.fullName}`}
          />
        ),
      },
      {
        id: "person",
        header: "Pessoa",
        accessorFn: (row) => row.person.fullName,
        cell: ({ row }) => (
          <PersonIdentityCell
            person={row.original.person}
            tenantSlug={tenantSlug}
            subtitle={
              <>
                {PROJECT_PARTICIPATION_ROLE_LABELS[row.original.role] ?? row.original.role}
                {row.original.peopleGroups?.length
                  ? ` - ${row.original.peopleGroups.map((group) => group.name).join(", ")}`
                  : ""}
              </>
            }
          />
        ),
      },
      {
        id: "groups",
        header: "Grupos",
        accessorFn: (row) => row.peopleGroups.map((group) => group.name).join(", "),
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.peopleGroups.map((group) => group.name).join(", ") || "Sem Grupos"}
          </span>
        ),
      },
      ...(isParticipant
        ? []
        : [
          {
            id: "role",
            header: "Novo papel",
            accessorFn: () => ACTION_PEOPLE_PARTICIPATION_ROLE_LABELS[role],
            cell: () => (
              <span className="text-xs text-muted-foreground">
                {ACTION_PEOPLE_PARTICIPATION_ROLE_LABELS[role]}
              </span>
            ),
          } satisfies ColumnDef<ApiProjectEnrollment>,
        ]),
    ],
    [isParticipant, role, rows, selectedRows, tenantSlug, toggleSelected],
  );

  const handleBulkAdd = React.useCallback(async () => {
    if (selectedRows.length === 0) return;
    setSaving(true);
    try {
      for (const enrollment of selectedRows) {
        await onPick({ enrollment, role });
      }
      setSelectedRows([]);
    } finally {
      setSaving(false);
    }
  }, [onPick, role, selectedRows]);

  return (
    <SectionDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      contentClassName="max-w-[1100px]"
      headerSlot={
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs text-muted-foreground">
            Selecionados: <strong>{selectedRows.length}</strong>
          </span>
          <Button
            type="button"
            variant="secondary"
            disabled={saving || selectedRows.length === 0}
            onClick={() => void handleBulkAdd()}
          >
            {saving ? "Adicionando..." : "Adicionar selecionados"}
          </Button>
        </div>
      }
    >
      {error ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      <div className="space-y-4">
        <div className="flex items-end gap-4">
          <div className="flex-1">
            <SearchBar
              value={searchText}
              onChange={setSearchText}
              placeholder="Pesquisar"
              facets={queryFacets}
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
                <div className="flex items-center gap-1">
                  <div className="whitespace-nowrap px-1 text-[11px] text-muted-foreground">
                    Total:{" "}
                    <span className="font-mono tabular-nums text-foreground">
                      {totalCount.toLocaleString("pt-BR")}
                    </span>
                  </div>
                  <SearchPanelMenu
                    actionId="action-people-picker.people"
                    searchView={peopleSearchView}
                    domain={domain}
                    onDomainChange={setDomain}
                    groupBy={groupBy}
                    onGroupByChange={setGroupBy}
                    groupByOptions={peopleSearchView.groupBy}
                    snapshot={{ searchText, domain, groupBy }}
                    onApplyFavorite={(snapshot) => {
                      setSearchText(String(snapshot.searchText ?? ""));
                      setDomain((snapshot.domain as Domain) ?? null);
                      setGroupBy(Array.isArray(snapshot.groupBy) ? (snapshot.groupBy as string[]) : []);
                    }}
                    variant="compact"
                  />
                </div>
              }
            />
          </div>

          {isParticipant ? null : (
            <div className="min-w-[240px]">
              <div className="mb-2 text-xs font-medium text-muted-foreground">Papel</div>
              <Select
                value={role}
                onValueChange={(value) => setRole(value as ActionPeopleParticipationRole)}
              >
                <SelectTrigger className="h-9 rounded-none border-x-0 border-t-0 border-border/70 bg-transparent px-0 text-sm shadow-none focus:ring-0">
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
          )}

          {selectedRows.length > 0 ? (
            <div className="min-w-[120px]">
              <div className="mb-2 text-xs font-medium text-muted-foreground opacity-0">
                Limpar
              </div>
              <Button
                type="button"
                variant="ghost"
                className="h-9 rounded-none border-x-0 border-t-0 border-border/70 px-0 text-sm"
                disabled={saving}
                onClick={() => setSelectedRows([])}
              >
                Limpar seleção
              </Button>
            </div>
          ) : null}
        </div>

        <TableView
          data={rows}
          columns={columns}
          onRowClick={(row) => toggleSelected(row)}
          minWidthClassName="min-w-[980px]"
          showColumnVisibilityButton={false}
        />
      </div>

      {loading ? <p className="text-xs text-muted-foreground">Carregando...</p> : null}
    </SectionDialog>
  );
}
