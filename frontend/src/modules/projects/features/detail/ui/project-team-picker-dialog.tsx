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
import { getTenantSlugFromPath } from "@/lib/tenant-path";
import { listPeople, type ApiPerson } from "@/modules/people/api";
import {
  formatPersonTypeStatusSubtitle,
  PersonIdentityCell,
} from "@/modules/people/shared/ui/person-identity-cell";
import { getAgeFromBirthDate } from "@/modules/people/shared/domain/utils";
import type { ActionPeopleParticipationRole } from "@/modules/actions/api";
import { ACTION_PEOPLE_PARTICIPATION_ROLE_OPTIONS } from "@/modules/actions/shared/domain/actions.constants";
import { buildQueryFacets } from "@/web-client/control-panel/queryFacets";
import { SearchBar } from "@/web-client/control-panel/SearchBar";
import { SearchPanelMenu } from "@/web-client/control-panel/SearchPanelMenu";
import { serializePeopleDomain } from "@/web-client/data-provider/rest/people";
import { removeConditionAtIndex } from "@/web-client/domain/conditions";
import type { Domain } from "@/web-client/domain/types";
import { useEntityPickerSearch } from "@/web-client/hooks/useEntityPickerSearch";
import { peopleSearchView } from "@/web-client/registry/searchViews/people";
import { PaginationCompact } from "@/web-client/ui/PaginationCompact";
import { TableView } from "@/web-client/views/TableView";
import { useAuth } from "@/features/auth/auth-context";

/**
 * Cadastro direto na equipe do Projeto (revisão da hierarquia de equipe,
 * 2026-11-21) - mesma busca genérica (listPeople) do picker de
 * responsáveis do Encontro. Continua funcionando independente da cadeia
 * automática que a Oficina/Encontro também podem disparar.
 */
type ProjectTeamPickerDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (personIds: string[], role: ActionPeopleParticipationRole) => Promise<void>;
};

function mergeUniquePeople(current: ApiPerson[], incoming: ApiPerson[]) {
  return Array.from(new Map([...current, ...incoming].map((item) => [item.id, item])).values());
}

export function ProjectTeamPickerDialog({
  open,
  onOpenChange,
  onConfirm,
}: ProjectTeamPickerDialogProps) {
  const { token } = useAuth();
  const pathname = usePathname();
  const tenantSlug = getTenantSlugFromPath(pathname);

  const [selected, setSelected] = React.useState<ApiPerson[]>([]);
  const [domain, setDomain] = React.useState<Domain>(null);
  const [role, setRole] = React.useState<ActionPeopleParticipationRole>("RESPONSAVEL_TECNICO");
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
      if (!token) return { data: [], pageCount: 0, totalCount: 0 };
      const response = await listPeople(token, {
        q: searchText.trim() || undefined,
        filters: serializePeopleDomain(domain),
        page: pageIndex + 1,
        limit: pageSize,
      });
      return {
        data: response.data,
        pageCount: response.pagination.pages,
        totalCount: response.pagination.total,
      };
    },
    [token, domain],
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
  } = useEntityPickerSearch<ApiPerson>({
    open,
    fetchPage,
    errorMessage: "Falha ao carregar pessoas.",
    resetPageDeps: [domain],
  });

  React.useEffect(() => {
    if (!open) {
      setSelected([]);
      setDomain(null);
    }
  }, [open]);

  const removeDomainCondition = React.useCallback((index: number) => {
    setDomain((previous) => removeConditionAtIndex(previous, "and", index));
  }, []);

  const queryFacets = React.useMemo(
    () =>
      buildQueryFacets({
        domain,
        groupBy: [],
        searchView: peopleSearchView,
        onClearDomain: () => setDomain(null),
        onRemoveDomainCondition: removeDomainCondition,
      }),
    [domain, removeDomainCondition],
  );

  const toggleSelected = React.useCallback((person: ApiPerson) => {
    setSelected((previous) =>
      previous.some((item) => item.id === person.id)
        ? previous.filter((item) => item.id !== person.id)
        : mergeUniquePeople(previous, [person]),
    );
  }, []);

  const handleConfirm = React.useCallback(async () => {
    if (selected.length === 0) return;
    setSaving(true);
    try {
      await onConfirm(selected.map((person) => person.id), role);
      setSelected([]);
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  }, [onConfirm, onOpenChange, role, selected]);

  const columns = React.useMemo<ColumnDef<ApiPerson>[]>(
    () => [
      {
        id: "select",
        header: () => {
          const pageSelected =
            rows.length > 0 && rows.every((person) => selected.some((item) => item.id === person.id));
          return (
            <Checkbox
              checked={pageSelected}
              onCheckedChange={(next) => {
                setSelected((previous) =>
                  next
                    ? mergeUniquePeople(previous, rows)
                    : previous.filter((person) => !rows.some((row) => row.id === person.id)),
                );
              }}
              aria-label="Selecionar pessoas da pagina"
            />
          );
        },
        enableSorting: false,
        enableHiding: false,
        cell: ({ row }) => (
          <Checkbox
            checked={selected.some((item) => item.id === row.original.id)}
            onCheckedChange={() => toggleSelected(row.original)}
            aria-label={`Selecionar ${row.original.fullName}`}
          />
        ),
      },
      {
        accessorKey: "fullName",
        header: "Pessoa",
        cell: ({ row }) => (
          <PersonIdentityCell
            person={row.original}
            tenantSlug={tenantSlug}
            subtitle={formatPersonTypeStatusSubtitle(row.original.personType, row.original.status)}
          />
        ),
      },
      {
        id: "age",
        header: "Idade",
        accessorFn: (row) => getAgeFromBirthDate(row.birthDate) ?? null,
        meta: { dataType: "number" },
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {getAgeFromBirthDate(row.original.birthDate) ?? "-"}
          </span>
        ),
      },
      {
        id: "groups",
        header: "Grupo",
        accessorFn: (row) => row.peopleGroups?.join(", ") ?? "",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.peopleGroups?.length ? row.original.peopleGroups.join(", ") : "-"}
          </span>
        ),
      },
    ],
    [rows, selected, tenantSlug, toggleSelected],
  );

  return (
    <SectionDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Adicionar pessoa à equipe do projeto"
      contentClassName="max-w-[960px] overflow-hidden"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-muted-foreground">
            Selecionados: <strong>{selected.length}</strong>
          </span>
          <div className="flex items-center gap-2">
            <div className="min-w-[200px]">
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
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={saving || selected.length === 0}
              onClick={() => void handleConfirm()}
            >
              {saving ? "Adicionando..." : `Adicionar (${selected.length})`}
            </Button>
          </div>
        </div>
      }
    >
      {error ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      <div className="flex max-h-[72vh] flex-col gap-4 overflow-hidden">
        <SearchBar
          value={searchText}
          onChange={setSearchText}
          placeholder="Pesquisar pessoa"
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
                actionId="project-team-picker.people"
                searchView={peopleSearchView}
                domain={domain}
                onDomainChange={setDomain}
                groupBy={[]}
                onGroupByChange={() => {}}
                groupByOptions={[]}
                snapshot={{ searchText, domain }}
                onApplyFavorite={(snapshot) => {
                  setSearchText(String(snapshot.searchText ?? ""));
                  setDomain((snapshot.domain as Domain) ?? null);
                }}
                variant="compact"
              />
            </div>
          }
        />

        <div className="min-h-0 flex-1 overflow-auto">
          <div className="min-w-0 overflow-x-auto">
            <TableView
              data={rows}
              columns={columns}
              minWidthClassName="min-w-[640px]"
              showColumnVisibilityButton={false}
              onRowClick={(row) => toggleSelected(row)}
            />
          </div>
        </div>
      </div>

      {loading ? <p className="text-xs text-muted-foreground">Carregando...</p> : null}
    </SectionDialog>
  );
}
