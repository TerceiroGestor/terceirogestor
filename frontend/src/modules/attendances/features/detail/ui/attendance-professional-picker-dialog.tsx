"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { usePathname } from "next/navigation";
import { SectionDialog } from "@/components/section-dialog";
import { Button } from "@/components/ui/button";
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

type AttendanceProfessionalPickerDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (person: ApiPerson) => void | Promise<void>;
};

export function AttendanceProfessionalPickerDialog({
  open,
  onOpenChange,
  onPick,
}: AttendanceProfessionalPickerDialogProps) {
  const { token } = useAuth();
  const pathname = usePathname();
  const tenantSlug = getTenantSlugFromPath(pathname);

  const [domain, setDomain] = React.useState<Domain>(null);
  const [pickingId, setPickingId] = React.useState<string | null>(null);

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
    if (!open) setDomain(null);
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

  const handlePick = React.useCallback(
    async (person: ApiPerson) => {
      setPickingId(person.id);
      try {
        await onPick(person);
      } finally {
        setPickingId(null);
      }
    },
    [onPick],
  );

  const columns = React.useMemo<ColumnDef<ApiPerson>[]>(
    () => [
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
      {
        id: "actions",
        header: "",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex justify-end">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={pickingId === row.original.id}
              onClick={(event) => {
                event.stopPropagation();
                void handlePick(row.original);
              }}
            >
              Selecionar
            </Button>
          </div>
        ),
      },
    ],
    [handlePick, pickingId, tenantSlug],
  );

  return (
    <SectionDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Selecionar profissional responsável"
      description="Escolha a pessoa (equipe técnica) responsável por este atendimento."
      contentClassName="max-w-[960px] overflow-hidden"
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
                actionId="attendance-professional-picker.people"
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
            <TableView data={rows} columns={columns} minWidthClassName="min-w-[720px]" showColumnVisibilityButton={false} />
          </div>
        </div>
      </div>

      {loading ? <p className="text-xs text-muted-foreground">Carregando...</p> : null}
    </SectionDialog>
  );
}
