"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { usePathname } from "next/navigation";
import { SectionDialog } from "@/components/section-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { getTenantSlugFromPath } from "@/lib/tenant-path";
import { listPeople, type ApiPerson } from "@/modules/people/api";
import {
  formatPersonTypeStatusSubtitle,
  PersonIdentityCell,
} from "@/modules/people/shared/ui/person-identity-cell";
import { getAgeFromBirthDate } from "@/modules/people/shared/domain/utils";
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

type PeopleGroupPeoplePickerDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
  actionLabel?: string;
  onPick: (person: ApiPerson) => void | Promise<void>;
  onBulkPick?: (people: ApiPerson[]) => void | Promise<void>;
};

function mergeUniquePeople(current: ApiPerson[], incoming: ApiPerson[]) {
  return Array.from(new Map([...current, ...incoming].map((item) => [item.id, item])).values());
}

export function PeopleGroupPeoplePickerDialog({
  open,
  onOpenChange,
  title = "Adicionar participante",
  description,
  actionLabel = "Adicionar",
  onPick,
  onBulkPick,
}: PeopleGroupPeoplePickerDialogProps) {
  const { token } = useAuth();
  const pathname = usePathname();
  const tenantSlug = getTenantSlugFromPath(pathname);

  const [selectedPeople, setSelectedPeople] = React.useState<ApiPerson[]>([]);
  const [domain, setDomain] = React.useState<Domain>(null);
  const [groupBy, setGroupBy] = React.useState<string[]>([]);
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
      setSelectedPeople([]);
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
        groupBy,
        searchView: peopleSearchView,
        onClearGroupBy: () => setGroupBy([]),
        onClearDomain: () => setDomain(null),
        onRemoveDomainCondition: removeDomainCondition,
      }),
    [domain, groupBy, removeDomainCondition],
  );

  const toggleSelected = React.useCallback((person: ApiPerson) => {
    setSelectedPeople((previous) =>
      previous.some((item) => item.id === person.id)
        ? previous.filter((item) => item.id !== person.id)
        : mergeUniquePeople(previous, [person]),
    );
  }, []);

  const columns = React.useMemo<ColumnDef<ApiPerson>[]>(
    () => [
      {
        id: "select",
        header: () => {
          const pageSelected =
            rows.length > 0 &&
            rows.every((person) => selectedPeople.some((selected) => selected.id === person.id));
          return (
            <Checkbox
              checked={pageSelected}
              onCheckedChange={(next) => {
                setSelectedPeople((previous) =>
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
            checked={selectedPeople.some((person) => person.id === row.original.id)}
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
    [rows, selectedPeople, tenantSlug, toggleSelected],
  );

  const handleBulkAdd = React.useCallback(async () => {
    if (selectedPeople.length === 0) return;
    setSaving(true);
    try {
      if (onBulkPick) {
        await onBulkPick(selectedPeople);
      } else {
        for (const person of selectedPeople) {
          await onPick(person);
        }
      }
      setSelectedPeople([]);
    } finally {
      setSaving(false);
    }
  }, [onBulkPick, onPick, selectedPeople]);

  return (
    <SectionDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      contentClassName="max-w-[1100px] overflow-hidden"
      headerSlot={
        <div className="flex items-center gap-2 text-xs">
          <span className="whitespace-nowrap text-muted-foreground">
            Selecionados: <strong>{selectedPeople.length}</strong>
          </span>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="h-8 px-3"
            onClick={() => void handleBulkAdd()}
            disabled={saving || selectedPeople.length === 0}
          >
            {saving ? "Adicionando..." : actionLabel}
          </Button>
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
                actionId="people-group-picker.people"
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

        <div className="min-h-0 flex-1 overflow-auto">
          <div className="min-w-0 overflow-x-auto">
            <TableView
              data={rows}
              columns={columns}
              onRowClick={(row) => toggleSelected(row)}
              minWidthClassName="min-w-[920px]"
              showColumnVisibilityButton={false}
            />
          </div>
        </div>
      </div>

      {loading ? <p className="text-xs text-muted-foreground">Carregando...</p> : null}
    </SectionDialog>
  );
}
