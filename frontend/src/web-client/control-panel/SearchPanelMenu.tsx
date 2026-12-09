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
import { collectAndConditions, upsertAndCondition } from "@/web-client/domain/conditions";
import { DETAIL_LINE_INPUT_CLASS_NAME } from "@/web-client/detail/DetailFormSection";
import { cn } from "@/lib/utils";
import type { Domain, DomainCombinator } from "@/web-client/domain/types";
import type { SearchFieldDefinition, SearchViewDefinition } from "@/web-client/search/types";
import { ModuleEmptyState } from "@/web-client/ui/ModulePrimitives";

function getBetweenValue(domain: Domain, field: string): { from: string; to: string } {
  const conditions = collectAndConditions(domain) ?? [];
  const match = conditions.find((entry) => entry.field === field && entry.operator === "between");
  if (match && Array.isArray(match.value)) {
    return {
      from: match.value[0] == null ? "" : String(match.value[0]),
      to: match.value[1] == null ? "" : String(match.value[1]),
    };
  }
  return { from: "", to: "" };
}

function QuickDateRangeFilter({
  field,
  domain,
  onDomainChange,
}: {
  field: SearchFieldDefinition;
  domain: Domain;
  onDomainChange: (next: Domain) => void;
}) {
  const current = getBetweenValue(domain, field.name);

  const apply = (from: string, to: string) => {
    const nextCondition =
      from || to
        ? { type: "condition" as const, field: field.name, operator: "between" as const, value: [from || null, to || null] }
        : null;
    onDomainChange(upsertAndCondition(domain, field.name, nextCondition));
  };

  return (
    <div className="space-y-2 px-2 py-1">
      <div className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
        {field.label}
      </div>
      <div className="space-y-1.5">
        <div className="space-y-0.5">
          <div className="text-[10px] text-muted-foreground">De</div>
          <Input
            type="date"
            value={current.from}
            onChange={(event) => apply(event.target.value, current.to)}
            className={cn(DETAIL_LINE_INPUT_CLASS_NAME, "h-8 text-xs")}
          />
        </div>
        <div className="space-y-0.5">
          <div className="text-[10px] text-muted-foreground">Até</div>
          <Input
            type="date"
            value={current.to}
            onChange={(event) => apply(current.from, event.target.value)}
            className={cn(DETAIL_LINE_INPUT_CLASS_NAME, "h-8 text-xs")}
          />
        </div>
      </div>
    </div>
  );
}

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

function PanelSection({
  title,
  icon,
  tone = "neutral",
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  tone?: keyof typeof PANEL_SECTION_TONE_CLASS;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <div
        className={cn(
          "flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em]",
          PANEL_SECTION_TONE_CLASS[tone],
        )}
      >
        {icon}
        {title}
      </div>
      {children}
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
  const allowPresets = features.presets ?? true;
  const allowAdvancedFilters = features.advancedFilters ?? true;
  const allowGroupBy = (features.groupBy ?? true) && resolvedGroupByOptions.length > 0;
  const allowFavorites = features.favorites ?? true;
  const allowClearAll = features.clearAll ?? true;
  const hasAnalysis = Boolean(analysisSlot);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [favorites, setFavorites] = React.useState<Array<FavoriteDefinition<TState>>>([]);
  const [saveOpen, setSaveOpen] = React.useState(false);
  const [customFilterOpen, setCustomFilterOpen] = React.useState(false);
  const [customFilterField, setCustomFilterField] = React.useState<SearchFieldDefinition | null>(null);
  const [customFilterAdvanced, setCustomFilterAdvanced] = React.useState(false);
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
    if (!customFilterOpen) return;
    setPendingDomain(domain);
    setCustomFilterField(null);
    setCustomFilterAdvanced(false);
  }, [customFilterOpen, domain]);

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

  const quickDateFields = React.useMemo(
    () => (allowAdvancedFilters ? searchView.fields.filter((field) => field.type === "date") : []),
    [allowAdvancedFilters, searchView.fields],
  );

  const filtersPanel = (
    <PanelSection title="Filtros" icon={<SlidersHorizontal className="size-4" />} tone="filters">
      {quickDateFields.length ? (
        <div className="space-y-2 border-b border-border/50 pb-2">
          {quickDateFields.map((field) => (
            <QuickDateRangeFilter
              key={field.name}
              field={field}
              domain={domain}
              onDomainChange={onDomainChange}
            />
          ))}
        </div>
      ) : null}

      {allowPresets && searchView.presets?.length ? (
        <div className="space-y-1">
          {searchView.presets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="flex w-full items-center justify-between rounded-sm px-2 py-1 text-left text-xs text-muted-foreground hover:bg-muted/30 hover:text-foreground"
              onClick={(event) => {
                event.preventDefault();
                onDomainChange(preset.domain);
              }}
            >
              <span className="truncate">{preset.label}</span>
            </button>
          ))}
        </div>
      ) : null}

      <button
        type="button"
        className="flex w-full items-center justify-between rounded-sm px-2 py-1 text-left text-xs text-muted-foreground hover:bg-muted/30 hover:text-foreground disabled:opacity-50"
        disabled={!hasAdvancedFilters || !allowAdvancedFilters}
        onClick={(event) => {
          event.preventDefault();
          setMenuOpen(false);
          setCustomFilterOpen(true);
        }}
      >
        <span className="truncate">Filtro personalizado...</span>
      </button>

      {!hasAdvancedFilters || !allowAdvancedFilters ? (
        <ModuleEmptyState
          title={null}
          description="Nenhum filtro configurado."
          compact
          className="px-0 py-3"
        />
      ) : null}
    </PanelSection>
  );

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
    <PanelSection title="Favoritos" icon={<Star className="size-4" />} tone="favorites">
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

      <div className="max-h-[40vh] space-y-1 overflow-auto pr-1">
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
          {variant === "compact" ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
              <div className="space-y-3 rounded-lg border border-border/60 bg-background px-3 py-3">
                {filtersPanel}
                {analysisPanel ? <Divider /> : null}
                {analysisPanel}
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

              <div className="space-y-3 rounded-lg border border-border/60 bg-background px-3 py-3">
                {groupByPanel}
                {groupByPanel && favoritesPanel ? <Divider /> : null}
                {favoritesPanel}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_minmax(0,0.95fr)]">
              <div className="space-y-3 rounded-lg border border-border/60 bg-background p-3">
                {filtersPanel}
                {analysisPanel ? <Divider /> : null}
                {analysisPanel}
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
                {groupByPanel}
              </div>

              <div className="rounded-lg border border-border/60 bg-background p-3">
                {favoritesPanel ?? (
                  <ModuleEmptyState
                    title={null}
                    description="Favoritos desativados."
                    compact
                    className="px-0 py-3"
                  />
                )}
              </div>
            </div>
          )}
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

      <Dialog open={customFilterOpen} onOpenChange={setCustomFilterOpen}>
        <DialogContent className={customFilterAdvanced ? "w-[min(96vw,68rem)]" : "sm:max-w-md"}>
          <DialogHeader>
            <DialogTitle>Filtro personalizado</DialogTitle>
          </DialogHeader>

          {!hasAdvancedFilters || !allowAdvancedFilters ? (
            <div className="text-sm text-muted-foreground">Nenhum filtro configurado.</div>
          ) : customFilterAdvanced ? (
            <>
              <button
                type="button"
                onClick={() => setCustomFilterAdvanced(false)}
                className="text-left text-[11px] text-muted-foreground hover:text-foreground"
              >
                ← Voltar pro filtro simples
              </button>
              <AdvancedFilterBuilder
                key={customFilterOpen ? "open" : "closed"}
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
                <Button type="button" variant="outline" onClick={() => setCustomFilterOpen(false)}>
                  Cancelar
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    onDomainChange(pendingDomain);
                    setCustomFilterOpen(false);
                  }}
                >
                  Aplicar
                </Button>
              </DialogFooter>
            </>
          ) : customFilterField ? (
            <FilterFieldValueEditor
              field={customFilterField}
              domain={domain}
              valueSuggestions={valueSuggestions}
              onBack={() => setCustomFilterField(null)}
              onApply={(condition) => {
                onDomainChange(upsertAndCondition(domain, customFilterField.name, condition));
                setCustomFilterField(null);
              }}
            />
          ) : (
            <>
              <FilterFieldList
                fields={searchView.fields}
                domain={domain}
                onSelectField={setCustomFilterField}
              />
              <button
                type="button"
                onClick={() => setCustomFilterAdvanced(true)}
                className="text-left text-[11px] text-muted-foreground hover:text-foreground"
              >
                Filtro avançado (combinar vários campos com E/OU)
              </button>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
