"use client";

import * as React from "react";
import { Check, Layers, SlidersHorizontal, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AdvancedFilterBuilder } from "@/web-client/control-panel/AdvancedFilterBuilder";
import { FilterFieldList } from "@/web-client/control-panel/FilterFieldList";
import { FilterFieldValueEditor } from "@/web-client/control-panel/FilterFieldValueEditor";
import {
  loadFavorites,
  saveFavorites,
  type FavoriteDefinition,
} from "@/web-client/control-panel/favorites-storage";
import { upsertAndCondition } from "@/web-client/domain/conditions";
import { cn } from "@/lib/utils";
import type { Domain, DomainCombinator } from "@/web-client/domain/types";
import type { SearchFieldDefinition, SearchViewDefinition } from "@/web-client/search/types";
import { ModuleEmptyState } from "@/web-client/ui/ModulePrimitives";

type SearchPanelGroupByOption = {
  field: string;
  label: string;
};

const PANEL_SECTION_TONE_CLASS = {
  neutral: "text-muted-foreground",
  filters: "text-blue-600 dark:text-blue-400",
  group: "text-emerald-600 dark:text-emerald-400",
  favorites: "text-purple-600 dark:text-purple-400",
} as const;

/**
 * Altura fixa do corpo de cada seção (Filtros/Agrupar/Análise/
 * Favoritos) - sem isso o menu crescia com a quantidade de campos até
 * sair da tela, e o Favoritos (antes só embaixo de tudo, sem altura
 * própria) ficava inacessível sem rolar a página inteira (revisão
 * pedida em 2026-12-09). O título da seção fica fixo, só o corpo rola.
 */
const PANEL_BODY_SCROLL_CLASS_NAME = "max-h-[14rem] overflow-y-auto pr-1";

function PanelSection({
  title,
  icon,
  tone = "neutral",
  scrollable = true,
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  tone?: keyof typeof PANEL_SECTION_TONE_CLASS;
  scrollable?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div
        className={cn(
          "flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em]",
          PANEL_SECTION_TONE_CLASS[tone],
        )}
      >
        {icon}
        {title}
      </div>
      {scrollable ? (
        <div className={PANEL_BODY_SCROLL_CLASS_NAME}>{children}</div>
      ) : (
        children
      )}
    </div>
  );
}

function Divider() {
  return <div className="h-px w-full bg-border/60" />;
}

function renderGroupButtons({
  options,
  groupBy,
  onGroupByChange,
  groupByMode,
  allowEmptyGroupBy,
}: {
  options: SearchPanelGroupByOption[];
  groupBy: string[];
  onGroupByChange: (next: string[]) => void;
  groupByMode: "single" | "multi";
  allowEmptyGroupBy: boolean;
}) {
  if (!options.length) {
    return (
      <ModuleEmptyState
        title={null}
        description="Nenhuma opcao."
        compact
        className="px-0 py-3"
      />
    );
  }

  return (
    <div className="space-y-1">
      {options.map((option) => {
        const isActive = groupBy.includes(option.field);

        return (
          <button
            key={option.field}
            type="button"
            className={[
              "flex w-full items-center justify-between rounded-sm px-2 py-1 text-left text-xs",
              isActive
                ? "bg-muted/40 text-foreground"
                : "text-muted-foreground hover:bg-muted/30 hover:text-foreground",
            ].join(" ")}
            onClick={(event) => {
              event.preventDefault();

              if (groupByMode === "multi") {
                onGroupByChange(
                  isActive
                    ? groupBy.filter((field) => field !== option.field)
                    : [...groupBy, option.field],
                );
                return;
              }

              if (isActive) {
                if (allowEmptyGroupBy) onGroupByChange([]);
                return;
              }

              onGroupByChange([option.field]);
            }}
            title="Organizar por"
          >
            <span className="truncate">{option.label}</span>
            {isActive ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                <Check className="size-3.5" />
                Ativo
              </span>
            ) : null}
          </button>
        );
      })}

      {(groupByMode === "multi" || allowEmptyGroupBy) && groupBy.length ? (
        <button
          type="button"
          className="w-full rounded-sm px-2 py-1 text-left text-[11px] text-muted-foreground hover:bg-muted/30 hover:text-foreground"
          onClick={(event) => {
            event.preventDefault();
            onGroupByChange([]);
          }}
        >
          Limpar agrupamento
        </button>
      ) : null}
    </div>
  );
}

/**
 * Botoes "Limpar filtros"/"Resetar analise"/"Limpar tudo" do rodape do
 * menu - identicos nas 2 variantes (wide/compact), extraidos daqui pra
 * nao duplicar o bloco a cada mudanca (ver docs/terceiro-gestor-plano-revisao-ui-tela-por-tela.md,
 * Bloco C).
 */
function FilterMenuFooterActions({
  hasActiveFilters,
  onClearFilters,
  hasActiveAnalysis,
  onResetAnalysis,
  allowClearAll,
  onClearAll,
}: {
  hasActiveFilters: boolean;
  onClearFilters?: () => void;
  hasActiveAnalysis: boolean;
  onResetAnalysis?: () => void;
  allowClearAll: boolean;
  onClearAll: () => void;
}) {
  return (
    <>
      {hasActiveFilters && onClearFilters ? (
        <button
          type="button"
          className="w-full rounded-sm px-2 py-1 text-left text-[11px] text-muted-foreground hover:bg-muted/30 hover:text-foreground"
          onClick={(event) => {
            event.preventDefault();
            onClearFilters();
          }}
        >
          Limpar filtros
        </button>
      ) : null}
      {hasActiveAnalysis && onResetAnalysis ? (
        <button
          type="button"
          className="w-full rounded-sm px-2 py-1 text-left text-[11px] text-muted-foreground hover:bg-muted/30 hover:text-foreground"
          onClick={(event) => {
            event.preventDefault();
            onResetAnalysis();
          }}
        >
          Resetar analise
        </button>
      ) : null}
      {allowClearAll && (hasActiveFilters || hasActiveAnalysis) ? (
        <button
          type="button"
          className="w-full rounded-sm px-2 py-1 text-left text-[11px] text-muted-foreground hover:bg-muted/30 hover:text-foreground"
          onClick={(event) => {
            event.preventDefault();
            onClearAll();
          }}
        >
          Limpar tudo
        </button>
      ) : null}
    </>
  );
}

export function SearchPanelMenu<TState extends Record<string, unknown>>({
  actionId,
  searchView,
  domain,
  onDomainChange,
  groupBy,
  onGroupByChange,
  groupByMode = "single",
  allowEmptyGroupBy = false,
  groupByOptions,
  analysisTitle = "Analise",
  analysisSlot,
  hasActiveFilters = false,
  hasActiveAnalysis = false,
  onClearFilters,
  onResetAnalysis,
  onClearAll,
  variant = "wide",
  trigger,
  valueSuggestions,
  snapshot,
  onApplyFavorite,
}: {
  actionId: string;
  searchView: SearchViewDefinition;
  domain: Domain;
  onDomainChange: (next: Domain) => void;
  groupBy: string[];
  onGroupByChange: (next: string[]) => void;
  groupByMode?: "single" | "multi";
  allowEmptyGroupBy?: boolean;
  groupByOptions?: SearchPanelGroupByOption[];
  analysisTitle?: string;
  analysisSlot?: React.ReactNode;
  hasActiveFilters?: boolean;
  hasActiveAnalysis?: boolean;
  onClearFilters?: () => void;
  onResetAnalysis?: () => void;
  onClearAll?: () => void;
  variant?: "wide" | "compact";
  trigger?: React.ReactNode;
  valueSuggestions?: (fieldName: string) => string[];
  snapshot: TState;
  onApplyFavorite: (state: TState) => void;
}) {
  const storageKey = `favorites:${actionId}`;
  const resolvedGroupByOptions = groupByOptions ?? searchView.groupBy ?? [];
  const hasAdvancedFilters = searchView.fields.length > 0;
  const features = searchView.features ?? {};
  const allowAdvancedFilters = features.advancedFilters ?? true;
  const allowGroupBy = (features.groupBy ?? true) && resolvedGroupByOptions.length > 0;
  const allowFavorites = features.favorites ?? true;
  const allowClearAll = features.clearAll ?? true;
  const hasAnalysis = Boolean(analysisSlot);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [favorites, setFavorites] = React.useState<Array<FavoriteDefinition<TState>>>([]);
  const [saveOpen, setSaveOpen] = React.useState(false);
  const [customFilterField, setCustomFilterField] = React.useState<SearchFieldDefinition | null>(null);
  const [advancedFilterOpen, setAdvancedFilterOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [pendingDomain, setPendingDomain] = React.useState<Domain>(domain);
  const allowedCombinators = React.useMemo<DomainCombinator[]>(() => {
    const configured = searchView.filterCombinators?.filter(Boolean);
    return configured?.length ? configured : ["and"];
  }, [searchView.filterCombinators]);

  React.useEffect(() => {
    setFavorites(loadFavorites<TState>(storageKey));
  }, [storageKey]);

  React.useEffect(() => {
    if (!advancedFilterOpen) return;
    setPendingDomain(domain);
  }, [advancedFilterOpen, domain]);

  /**
   * Clicar num campo no menu (Filtros) fecha o dropdown e abre o dialog
   * só de valor daquele campo; ao aplicar/cancelar, volta pro dropdown
   * aberto (ver docs/terceiro-gestor-plano-revisao-ui-tela-por-tela.md,
   * revisão do `SearchPanelMenu` pedida em 2026-12-09) - mesma ideia pro
   * "Filtro avançado".
   */
  const openFieldValueEditor = React.useCallback((field: SearchFieldDefinition) => {
    setMenuOpen(false);
    setCustomFilterField(field);
  }, []);

  const closeFieldValueEditor = React.useCallback(() => {
    setCustomFilterField(null);
    setMenuOpen(true);
  }, []);

  const openAdvancedFilter = React.useCallback(() => {
    setMenuOpen(false);
    setAdvancedFilterOpen(true);
  }, []);

  const closeAdvancedFilter = React.useCallback(() => {
    setAdvancedFilterOpen(false);
    setMenuOpen(true);
  }, []);

  const persist = React.useCallback(
    (next: Array<FavoriteDefinition<TState>>) => {
      setFavorites(next);
      saveFavorites(storageKey, next);
    },
    [storageKey],
  );

  const handleClearAll = React.useCallback(() => {
    if (onClearAll) {
      onClearAll();
      return;
    }

    if (onClearFilters) {
      onClearFilters();
    } else {
      onDomainChange(null);
    }

    if (onResetAnalysis) {
      onResetAnalysis();
    } else {
      onGroupByChange([]);
    }
  }, [onClearAll, onClearFilters, onDomainChange, onGroupByChange, onResetAnalysis]);

  const emptyFilterConfigState = (
    <ModuleEmptyState
      title={null}
      description="Nenhum filtro configurado."
      compact
      className="px-0 py-3"
    />
  );

  const hasFilterFields = hasAdvancedFilters && allowAdvancedFilters;

  const filtersPanel = (
    <PanelSection title="Filtros" icon={<SlidersHorizontal className="size-4" />} tone="filters">
      {hasFilterFields ? (
        <FilterFieldList
          fields={searchView.fields}
          domain={domain}
          valueSuggestions={valueSuggestions}
          onSelectField={openFieldValueEditor}
        />
      ) : (
        emptyFilterConfigState
      )}
    </PanelSection>
  );

  const filtersAdvancedLink = hasFilterFields ? (
    <button
      type="button"
      className="text-left text-[11px] text-muted-foreground hover:text-foreground"
      onClick={(event) => {
        event.preventDefault();
        openAdvancedFilter();
      }}
    >
      Filtro avançado (combinar vários campos com E/OU)
    </button>
  ) : null;

  const groupByPanel = allowGroupBy ? (
    <PanelSection title="Agrupar por" icon={<Layers className="size-4" />} tone="group">
      {renderGroupButtons({
        options: resolvedGroupByOptions,
        groupBy,
        onGroupByChange,
        groupByMode,
        allowEmptyGroupBy,
      })}
    </PanelSection>
  ) : null;

  const analysisPanel = hasAnalysis ? (
    <PanelSection title={analysisTitle}>{analysisSlot}</PanelSection>
  ) : null;

  const favoritesPanel = allowFavorites ? (
    <PanelSection title="Favoritos" icon={<Star className="size-4" />} tone="favorites" scrollable={false}>
      <button
        type="button"
        className="flex w-full items-center gap-2 rounded-sm px-2 py-1 text-left text-xs text-muted-foreground hover:bg-muted/30 hover:text-foreground"
        onClick={(event) => {
          event.preventDefault();
          setName("");
          setMenuOpen(false);
          setSaveOpen(true);
        }}
      >
        <Star className="size-4" />
        Salvar pesquisa atual...
      </button>

      <div className={cn(PANEL_BODY_SCROLL_CLASS_NAME, "space-y-1")}>
        {favorites.length ? (
          favorites.map((favorite) => (
            <div
              key={favorite.id}
              className="flex items-center justify-between gap-2 rounded-sm px-2 py-1 text-xs hover:bg-muted/30"
            >
              <button
                type="button"
                className="min-w-0 flex-1 truncate text-left"
                title={favorite.name}
                onClick={(event) => {
                  event.preventDefault();
                  onApplyFavorite(favorite.state);
                }}
              >
                {favorite.name}
              </button>
              <button
                type="button"
                className="inline-flex size-7 items-center justify-center rounded hover:bg-muted"
                title="Remover"
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  if (!window.confirm(`Remover favorito "${favorite.name}"?`)) return;
                  persist(favorites.filter((item) => item.id !== favorite.id));
                }}
              >
                <Trash2 className="size-4 text-muted-foreground" />
              </button>
            </div>
          ))
        ) : (
          <ModuleEmptyState
            title={null}
            description="Nenhum favorito salvo."
            compact
            className="px-0 py-3"
          />
        )}
      </div>
    </PanelSection>
  ) : null;

  return (
    <>
      <DropdownMenu modal={false} open={menuOpen} onOpenChange={setMenuOpen}>
        <DropdownMenuTrigger asChild>
          {trigger ?? (
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-8 w-8"
              title="Pesquisar"
              aria-label="Pesquisar"
            >
              <SlidersHorizontal className="size-4" />
            </Button>
          )}
        </DropdownMenuTrigger>

        <DropdownMenuContent
          align={variant === "compact" ? "end" : "start"}
          sideOffset={6}
          className={
            variant === "compact"
              ? "w-[min(96vw,42rem)] rounded-lg border border-border/60 bg-background/95 p-2 shadow-xl"
              : "w-[min(96vw,72rem)] rounded-lg border border-border/60 bg-background/95 p-2 shadow-xl"
          }
        >
          {/*
            Padronizacao visual (2026-12-09): sempre 3 colunas lado a
            lado - Filtros, Agrupar, Analise - com Favoritos como footer
            embaixo de todas, em vez da divisao antiga (coluna 1 juntava
            Filtros+Analise, coluna 3 era so Favoritos) que mudava de
            forma entre as variantes "wide"/"compact".
          */}
          <div className="grid grid-cols-1 items-start gap-2 md:grid-cols-3">
            <div className="space-y-2 rounded-lg border border-border/60 bg-background p-3">
              {filtersPanel}
              {filtersAdvancedLink}
              {hasActiveFilters || hasActiveAnalysis ? <Divider /> : null}
              <FilterMenuFooterActions
                hasActiveFilters={hasActiveFilters}
                onClearFilters={onClearFilters}
                hasActiveAnalysis={hasActiveAnalysis}
                onResetAnalysis={onResetAnalysis}
                allowClearAll={allowClearAll}
                onClearAll={handleClearAll}
              />
            </div>

            <div className="rounded-lg border border-border/60 bg-background p-3">
              {groupByPanel ?? (
                <ModuleEmptyState
                  title={null}
                  description="Agrupamento desativado."
                  compact
                  className="px-0 py-3"
                />
              )}
            </div>

            <div className="rounded-lg border border-border/60 bg-background p-3">
              {analysisPanel ?? (
                <ModuleEmptyState
                  title={null}
                  description="Sem analise nesta tela."
                  compact
                  className="px-0 py-3"
                />
              )}
            </div>
          </div>

          <div className="mt-2 rounded-lg border border-border/60 bg-background p-3">
            {favoritesPanel ?? (
              <ModuleEmptyState
                title={null}
                description="Favoritos desativados."
                compact
                className="px-0 py-3"
              />
            )}
          </div>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={saveOpen} onOpenChange={setSaveOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Salvar favorito</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="favorite-name">Nome</Label>
            <Input
              id="favorite-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ex: Entradas em fevereiro"
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setSaveOpen(false)}>
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={() => {
                const trimmed = name.trim();
                if (!trimmed) return;
                const next: FavoriteDefinition<TState> = {
                  id: crypto.randomUUID(),
                  name: trimmed,
                  state: snapshot,
                  createdAt: new Date().toISOString(),
                };
                persist([next, ...favorites]);
                setSaveOpen(false);
              }}
            >
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(customFilterField)}
        onOpenChange={(next) => {
          if (!next) closeFieldValueEditor();
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{customFilterField?.label ?? "Filtro"}</DialogTitle>
          </DialogHeader>

          {customFilterField ? (
            <FilterFieldValueEditor
              field={customFilterField}
              domain={domain}
              valueSuggestions={valueSuggestions}
              onBack={closeFieldValueEditor}
              onApply={(condition) => {
                onDomainChange(upsertAndCondition(domain, customFilterField.name, condition));
                closeFieldValueEditor();
              }}
            />
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog
        open={advancedFilterOpen}
        onOpenChange={(next) => {
          if (!next) closeAdvancedFilter();
        }}
      >
        <DialogContent className="w-[min(96vw,68rem)]">
          <DialogHeader>
            <DialogTitle>Filtro avançado</DialogTitle>
          </DialogHeader>

          <AdvancedFilterBuilder
            key={advancedFilterOpen ? "open" : "closed"}
            searchView={searchView}
            value={pendingDomain}
            onChange={setPendingDomain}
            density="line"
            syncFromValue={false}
            allowedCombinators={allowedCombinators}
            valueSuggestions={valueSuggestions}
            className="max-h-[65vh] overflow-auto pr-1"
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={closeAdvancedFilter}>
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={() => {
                onDomainChange(pendingDomain);
                closeAdvancedFilter();
              }}
            >
              Aplicar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
