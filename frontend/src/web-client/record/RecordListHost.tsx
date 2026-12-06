"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { RefreshCcw, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { RecordBrowserViewOption } from "@/components/record-browser/RecordBrowserViewSwitcher";
import type { SearchFacet } from "@/web-client/control-panel/SearchBar";
import { SearchBar } from "@/web-client/control-panel/SearchBar";
import { SearchPanelMenu } from "@/web-client/control-panel/SearchPanelMenu";
import { PageControlPanel } from "@/web-client/control-panel/PageControlPanel";
import { ViewSwitcher } from "@/web-client/control-panel/ViewSwitcher";
import type { RecordModuleDefinition, RecordQueryState } from "@/web-client/registry/types";
import {
  getModuleAction,
  getModuleCreateActionLabel,
  getModuleFieldLabel,
  getModuleGraphBuilderConfig,
  getModuleSearchPlaceholder,
  getModuleTotalLabel,
  isModuleViewEnabled,
} from "@/web-client/registry/module-utils";
import type { SearchViewDefinition } from "@/web-client/search/types";
import { getGraphBuilderGroupFields } from "@/web-client/views/GraphView";
import {
  ColumnVisibilityMenu,
  ColumnVisibilityProvider,
  readStoredColumnVisibility,
  writeStoredColumnVisibility,
} from "@/web-client/views/ListView";
import type { VisibilityState } from "@tanstack/react-table";

export type RecordListHostProps<
  TState extends RecordQueryState,
  TFavoriteState extends Record<string, unknown>,
> = {
  moduleDefinition: RecordModuleDefinition<TState>;
  searchView?: SearchViewDefinition;
  state: TState;
  onStateChange: React.Dispatch<React.SetStateAction<TState>>;
  queryFacets: SearchFacet[];
  analysisFacets?: SearchFacet[];
  valueSuggestions?: (fieldName: string) => string[];
  favoriteSnapshot: TFavoriteState;
  onApplyFavorite?: (snapshot: TFavoriteState) => void;
  mapFavoriteToState?: (
    snapshot: TFavoriteState,
    previousState: TState,
  ) => Partial<TState>;
  isLoading?: boolean;
  onRefresh?: () => void;
  totalCount?: number;
  primaryActionSlot?: React.ReactNode;
  onCreate?: () => void;
  canCreate?: boolean;
  searchBarPlaceholder?: string;
  children: React.ReactNode;
  viewControls?: React.ReactNode;
  analysisSlot?: React.ReactNode;
  allowEmptyGroupBy?: boolean;
  groupByMode?: "single" | "multi";
  leftSlot?: React.ReactNode;
  rightSlot?: React.ReactNode;
  hasActiveAnalysis?: boolean;
  onClearFilters?: () => void;
  onResetAnalysis?: () => void;
  onClearAll?: () => void;
  /**
   * Colunas da tabela (mesmo array passado pro `ListView`). Quando informado,
   * o botão "Colunas" aparece sozinho na busca, do lado do filtro, e qualquer
   * `ListView` renderizado dentro deste shell sincroniza automaticamente -
   * padrão reutilizável, nenhuma outra prop precisa ser passada pro `ListView`.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  columns?: ColumnDef<any, unknown>[];
};

const BASE_CONTROL_BUTTON_CLASS =
  "h-8 w-8 text-muted-foreground hover:bg-background hover:text-foreground";

const FACET_TONE_PRIORITY: Record<NonNullable<SearchFacet["tone"]>, number> = {
  default: 0,
  group: 1,
  analysis: 2,
};

function buildViewOptions<TState extends RecordQueryState>(
  moduleDefinition: RecordModuleDefinition<TState>,
) {
  return moduleDefinition.views
    .filter((view) => isModuleViewEnabled(moduleDefinition, view))
    .map<RecordBrowserViewOption<string>>((view) => ({
      value: view.id,
      label: view.title,
      icon: view.icon,
    }));
}

export function RecordListHost<
  TState extends RecordQueryState,
  TFavoriteState extends Record<string, unknown>,
>({
  moduleDefinition,
  searchView,
  state,
  onStateChange,
  queryFacets,
  analysisFacets,
  valueSuggestions,
  favoriteSnapshot,
  onApplyFavorite,
  mapFavoriteToState,
  isLoading,
  onRefresh,
  totalCount,
  onCreate,
  canCreate = false,
  searchBarPlaceholder,
  children,
  viewControls,
  analysisSlot,
  allowEmptyGroupBy = false,
  groupByMode = "multi",
  leftSlot,
  rightSlot,
  primaryActionSlot,
  hasActiveAnalysis = false,
  onClearFilters,
  onResetAnalysis,
  onClearAll,
  columns,
}: RecordListHostProps<TState, TFavoriteState>) {
  // Estado de visibilidade de colunas erguido pra cá (em vez de dentro do
  // ColumnVisibilityProvider) porque o botão "Colunas" da barra de busca é
  // renderizado fora desta árvore: PageControlPanel não renderiza seus slots
  // localmente, só registra as props num ControlPanelContext que o
  // ControlPanelShell (montado em outro ponto do layout) lê e renderiza -
  // nenhum React.Context local alcança esse ponto. Por isso o botão recebe
  // columns/visibility/onVisibilityChange explicitamente, e o mesmo estado é
  // passado como controlado pro ColumnVisibilityProvider que envolve
  // `children` (esse sim renderiza no lugar certo, sem relocação).
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>(
    () => readStoredColumnVisibility(moduleDefinition.moduleId) ?? {},
  );
  React.useEffect(() => {
    writeStoredColumnVisibility(moduleDefinition.moduleId, columnVisibility);
  }, [moduleDefinition.moduleId, columnVisibility]);

  const resolvedSearchView = searchView ?? moduleDefinition.searchConfig;
  const viewOptions = React.useMemo(
    () => buildViewOptions(moduleDefinition),
    [moduleDefinition],
  );
  const createAction = React.useMemo(
    () => getModuleAction(moduleDefinition, "create"),
    [moduleDefinition],
  );
  const refreshAction = React.useMemo(
    () => getModuleAction(moduleDefinition, "refresh"),
    [moduleDefinition],
  );
  const resolvedSearchBarPlaceholder = React.useMemo(
    () => searchBarPlaceholder ?? getModuleSearchPlaceholder(moduleDefinition),
    [moduleDefinition, searchBarPlaceholder],
  );
  const resolvedCreateLabel = React.useMemo(
    () => getModuleCreateActionLabel(moduleDefinition),
    [moduleDefinition],
  );
  const resolvedTotalLabel = React.useMemo(
    () => getModuleTotalLabel(moduleDefinition),
    [moduleDefinition],
  );
  const activeView = React.useMemo(
    () => moduleDefinition.views.find((view) => view.id === state.view) ?? null,
    [moduleDefinition.views, state.view],
  );
  const searchGroupOptions = React.useMemo(
    () => resolvedSearchView.groupBy ?? [],
    [resolvedSearchView.groupBy],
  );
  const graphBuilder = React.useMemo(
    () =>
      activeView?.viewType === "graph"
        ? getModuleGraphBuilderConfig(moduleDefinition, activeView.id)
        : undefined,
    [activeView, moduleDefinition],
  );
  const contextualGroupConfig = React.useMemo(() => {
    if (activeView?.viewType === "graph" && graphBuilder) {
      const options = getGraphBuilderGroupFields(graphBuilder).map((field) => ({
        field: field.field,
        label: field.label,
      }));
      const graphState = state.graph as { groupBy?: string } | undefined;

      return {
        options,
        value: graphState?.groupBy ? [graphState.groupBy] : [],
        mode: "single" as const,
        allowEmpty: false,
        onChange: (next: string[]) => {
          const nextGroupBy = next[0] ?? graphBuilder.defaultState.groupBy;
          onStateChange((previous) => ({
            ...previous,
            graph: {
              ...(previous.graph as Record<string, unknown>),
              groupBy: nextGroupBy,
            } as unknown,
            pageIndex: 0,
          }));
        },
      };
    }

    if (activeView?.viewType === "kanban" || activeView?.viewType === "gantt") {
      const configuredFields = activeView.params?.groupByFields ?? [];
      const defaultField =
        activeView.viewType === "kanban"
          ? activeView.params?.defaultGroupByField ?? activeView.params?.columnField
          : activeView.params?.defaultGroupByField;
      const options = (configuredFields.length ? configuredFields : searchGroupOptions).map(
        (fieldOrOption) => {
          if (typeof fieldOrOption !== "string") {
            return fieldOrOption;
          }

          const existingOption = searchGroupOptions.find((option) => option.field === fieldOrOption);
          if (existingOption) {
            return existingOption;
          }

          return {
            field: fieldOrOption,
            label: getModuleFieldLabel(moduleDefinition, fieldOrOption, fieldOrOption),
          };
        },
      );

      return {
        options,
        value:
          state.groupBy?.length
            ? state.groupBy
            : defaultField
              ? [defaultField]
              : [],
        mode: "single" as const,
        allowEmpty: allowEmptyGroupBy,
        onChange: (next: string[]) =>
          onStateChange((previous) => ({
            ...previous,
            groupBy: next,
            pageIndex: 0,
          })),
      };
    }

    if (searchGroupOptions.length) {
      return {
        options: searchGroupOptions,
        value: state.groupBy ?? [],
        mode: groupByMode,
        allowEmpty: allowEmptyGroupBy,
        onChange: (next: string[]) =>
          onStateChange((previous) => ({
            ...previous,
            groupBy: next,
            pageIndex: 0,
          })),
      };
    }

    return null;
  }, [
    activeView,
    allowEmptyGroupBy,
    graphBuilder,
    groupByMode,
    moduleDefinition,
    onStateChange,
    searchGroupOptions,
    state.graph,
    state.groupBy,
  ]);
  const hasMultiView = viewOptions.length > 1;
  const mergedFacets = React.useMemo(
    () =>
      [...queryFacets, ...(analysisFacets ?? [])]
        .map((facet, index) => ({ facet, index }))
        .sort((left, right) => {
          const leftPriority = FACET_TONE_PRIORITY[left.facet.tone ?? "default"] ?? 99;
          const rightPriority = FACET_TONE_PRIORITY[right.facet.tone ?? "default"] ?? 99;

          if (leftPriority !== rightPriority) {
            return leftPriority - rightPriority;
          }

          return left.index - right.index;
        })
        .map(({ facet }) => facet),
    [analysisFacets, queryFacets],
  );
  const hasActiveFilters = Boolean(state.domain);
  const panelIsActive = hasActiveFilters || hasActiveAnalysis;
  // Só faz sentido escolher colunas na visualização em tabela (ver
  // createStandardListView, viewType "list") - kanban/calendário/gráfico/etc.
  // não usam ColumnDef nenhum. Aceita "table" também: alguns contratos de
  // módulo usaram esse valor por engano (mesma visualização de tabela), e
  // sem isso o botão "Colunas" simplesmente some em vez de aparecer errado.
  const showColumnVisibilityControl =
    Boolean(columns?.length) &&
    (activeView?.viewType === "list" || activeView?.viewType === "table");

  const content = (
    // `lg:h-[calc(...)]` reaproveita a mesma variável que `DetailShell.tsx`
    // já usa (medida pelo `AppShell.tsx` via ResizeObserver) - dá ao List
    // Principal uma altura de viewport travada, assim como o Detail já tem,
    // pra cabeçalho/barra de ação do `ListView` conseguirem ficar fixos de
    // verdade durante o scroll (sem isso, não existe nenhum container com
    // altura limitada em lugar nenhum da árvore - sticky nunca tem efeito,
    // achado em 2026-11-20 revisando a lista de Atividades). Só em `lg:` -
    // no mobile continua a rolagem simples de página de sempre.
    <div className="flex flex-col gap-4 lg:h-[calc(100vh-var(--app-shell-sticky-offset,0px))] lg:min-h-0">
      <PageControlPanel
        primaryActionSlot={
          primaryActionSlot ??
          (canCreate && onCreate ? (
            <Button type="button" size="sm" className="h-8 gap-2" onClick={onCreate}>
              {createAction?.icon}
              {resolvedCreateLabel}
            </Button>
          ) : undefined)
        }
        searchSlot={
          <SearchBar
            value={state.searchText ?? ""}
            onChange={(next) =>
              onStateChange((previous) => ({ ...previous, searchText: next, pageIndex: 0 }))
            }
            placeholder={resolvedSearchBarPlaceholder}
            className="border-border"
            facets={mergedFacets}
            leftSlot={leftSlot}
            rightSlot={
              <div className="flex items-center gap-0.5">
                {typeof totalCount === "number" ? (
                  <div className="whitespace-nowrap px-1 text-[11px] text-muted-foreground">
                    {resolvedTotalLabel}:{" "}
                    <span className="font-mono tabular-nums text-foreground">
                      {totalCount.toLocaleString("pt-BR")}
                    </span>
                  </div>
                ) : null}
                {onRefresh ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className={BASE_CONTROL_BUTTON_CLASS}
                    title={refreshAction?.label ?? "Atualizar"}
                    aria-label={refreshAction?.label ?? "Atualizar"}
                    onClick={onRefresh}
                    disabled={isLoading}
                  >
                    {refreshAction?.icon ?? <RefreshCcw className="size-4" />}
                  </Button>
                ) : null}
                {showColumnVisibilityControl ? (
                  <ColumnVisibilityMenu
                    columns={columns}
                    visibility={columnVisibility}
                    onVisibilityChange={setColumnVisibility}
                    showTriggerLabel={false}
                    triggerVariant="ghost"
                    triggerSize="icon"
                    triggerClassName={BASE_CONTROL_BUTTON_CLASS}
                  />
                ) : null}
                {rightSlot}
                <SearchPanelMenu<TFavoriteState>
                  actionId={moduleDefinition.favoriteKey}
                  variant="compact"
                  allowEmptyGroupBy={contextualGroupConfig?.allowEmpty ?? allowEmptyGroupBy}
                  groupByMode={contextualGroupConfig?.mode ?? groupByMode}
                  groupByOptions={contextualGroupConfig?.options}
                  analysisSlot={analysisSlot}
                  valueSuggestions={valueSuggestions}
                  onClearAll={
                    onClearAll ??
                    (() => {
                      onStateChange((previous) => ({
                        ...previous,
                        domain: null,
                        groupBy: [],
                        pageIndex: 0,
                      }));
                    })
                  }
                  trigger={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className={cn(BASE_CONTROL_BUTTON_CLASS, "relative text-blue-600 dark:text-blue-400")}
                      title="Filtros"
                      aria-label="Filtros"
                    >
                      <SlidersHorizontal className="size-4" />
                      {panelIsActive ? (
                        <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-primary" />
                      ) : null}
                    </Button>
                  }
                  searchView={resolvedSearchView}
                  hasActiveFilters={hasActiveFilters}
                  hasActiveAnalysis={hasActiveAnalysis}
                  onClearFilters={
                    onClearFilters ??
                    (() =>
                      onStateChange((previous) => ({
                        ...previous,
                        domain: null,
                        pageIndex: 0,
                      })))
                  }
                  onResetAnalysis={
                    onResetAnalysis ??
                    (() =>
                      onStateChange((previous) => ({
                        ...previous,
                        groupBy: [],
                        pageIndex: 0,
                      })))
                  }
                  domain={state.domain}
                  onDomainChange={(domain) =>
                    onStateChange((previous) => ({ ...previous, domain, pageIndex: 0 }))
                  }
                  groupBy={contextualGroupConfig?.value ?? []}
                  onGroupByChange={
                    contextualGroupConfig?.onChange ??
                    ((groupBy) =>
                      onStateChange((previous) => ({
                        ...previous,
                        groupBy,
                        pageIndex: 0,
                      })))
                  }
                  snapshot={favoriteSnapshot}
                  onApplyFavorite={(next) => {
                    onStateChange((previous) => ({
                      ...previous,
                      ...(
                        mapFavoriteToState
                          ? mapFavoriteToState(next, previous)
                          : (next as unknown as Partial<TState>)
                      ),
                      pageIndex: 0,
                    }));
                    onApplyFavorite?.(next);
                  }}
                />
              </div>
            }
          />
        }
        viewSwitcherSlot={
          hasMultiView ? (
            <ViewSwitcher
              value={state.view}
              options={viewOptions}
              onChange={(next) =>
                onStateChange((previous) => ({ ...previous, view: next, pageIndex: 0 }))
              }
            />
          ) : undefined
        }
        viewControlsSlot={viewControls}
      />

      {/* `PageControlPanel` acima não renderiza nada aqui (ver comentário no
          import) - esta é a única área com conteúdo real. Grid (não flex)
          de propósito: o primeiro filho (o `ListView`/typeview da própria
          tela) ocupa o espaço restante e rola internamente
          (`minmax(0,1fr)`), qualquer filho depois dele (ex.: `PaginationBar`)
          mantém a altura natural e fica sempre visível (`auto`) - com grid
          não precisa que cada filho declare `flex-1`/`h-full` combinando
          exatamente certo entre si, cada um só ocupa sua própria linha. */}
      <div className="lg:grid lg:min-h-0 lg:flex-1 lg:grid-rows-[minmax(0,1fr)_auto] lg:overflow-hidden">
        {children}
      </div>
    </div>
  );

  if (!columns?.length) return content;

  return (
    <ColumnVisibilityProvider
      storageKey={moduleDefinition.moduleId}
      columns={columns}
      visibility={columnVisibility}
      onVisibilityChange={setColumnVisibility}
    >
      {content}
    </ColumnVisibilityProvider>
  );
}

export function EntityModuleShell<
  TState extends RecordQueryState,
  TFavoriteState extends Record<string, unknown>,
>(props: RecordListHostProps<TState, TFavoriteState>) {
  return <RecordListHost {...props} />;
}
