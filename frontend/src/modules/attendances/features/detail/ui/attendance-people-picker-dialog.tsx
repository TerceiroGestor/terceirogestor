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
import type { AttendancePersonRole } from "@/modules/attendances/api";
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

type AttendancePeoplePickerDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (person: ApiPerson, role: AttendancePersonRole) => void | Promise<void>;
};

const ROLE_BUTTONS: Array<{ role: AttendancePersonRole; label: string }> = [
  { role: "ATENDIDO_PRINCIPAL", label: "Principal" },
  { role: "ATENDIDO_SECUNDARIO", label: "Secundário" },
  { role: "FAMILIAR", label: "Familiar" },
];

function mergeUniquePeople(current: ApiPerson[], incoming: ApiPerson[]) {
  return Array.from(new Map([...current, ...incoming].map((item) => [item.id, item])).values());
}

export function AttendancePeoplePickerDialog({
  open,
  onOpenChange,
  onPick,
}: AttendancePeoplePickerDialogProps) {
  const { token } = useAuth();
  const pathname = usePathname();
  const tenantSlug = getTenantSlugFromPath(pathname);

  const [selected, setSelected] = React.useState<ApiPerson[]>([]);
  const [domain, setDomain] = React.useState<Domain>(null);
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

  const handlePickRole = React.useCallback(
    async (role: AttendancePersonRole) => {
      if (selected.length === 0) return;
      setSaving(true);
      try {
        for (const person of selected) {
          await onPick(person, role);
        }
        setSelected([]);
        onOpenChange(false);
      } finally {
        setSaving(false);
      }
    },
    [onOpenChange, onPick, selected],
  );

  return (
    <SectionDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Adicionar pessoa ao atendimento"
      description="Selecione uma ou mais pessoas e escolha o papel delas."
      contentClassName="max-w-[960px] overflow-hidden"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-muted-foreground">
            Selecionados: <strong>{selected.length}</strong>
          </span>
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            {selected.length > 0
              ? ROLE_BUTTONS.map(({ role, label }) => (
                  <Button
                    key={role}
                    type="button"
                    variant="outline"
                    disabled={saving}
                    onClick={() => void handlePickRole(role)}
                  >
                    {saving ? "Adicionando..." : label}
                  </Button>
                ))
              : null}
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
                actionId="attendance-people-picker.people"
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
