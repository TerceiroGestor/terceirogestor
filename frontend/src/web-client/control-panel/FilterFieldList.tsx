"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { formatDateOnlyPtBR } from "@/lib/date";
import { resolveFieldOptions } from "@/web-client/control-panel/AdvancedFilterBuilder";
import { collectAndConditions } from "@/web-client/domain/conditions";
import type { Domain, DomainCondition } from "@/web-client/domain/types";
import type { SearchFieldDefinition } from "@/web-client/search/types";
import { ModuleEmptyState } from "@/web-client/ui/ModulePrimitives";

function describeBooleanPreview(value: unknown): string | null {
  const normalized = String(value ?? "").trim().toLowerCase();
  if (["true", "1", "sim", "yes"].includes(normalized)) return "Verdadeiro";
  if (["false", "0", "nao", "não", "no"].includes(normalized)) return "Falso";
  return null;
}

/**
 * Texto curto do valor atual do filtro, pra mostrar junto do campo na
 * lista (ex. "Status: Ativo") em vez de só um "Ativo" genérico - assim o
 * usuário vê o que está filtrando sem precisar reabrir o editor.
 */
function describeConditionPreview(
  field: SearchFieldDefinition,
  condition: DomainCondition,
  valueSuggestions?: (fieldName: string) => string[],
): string {
  const { value } = condition;
  const options = (() => {
    const resolved = resolveFieldOptions(field);
    if (resolved.length) return resolved;
    return (valueSuggestions?.(field.name) ?? []).map((entry) => ({ value: entry, label: entry }));
  })();

  const labelFor = (raw: unknown) => {
    const match = options.find((option) => option.value === String(raw));
    if (match) return match.label;
    if (field.type === "boolean") return describeBooleanPreview(raw) ?? String(raw ?? "");
    return String(raw ?? "");
  };

  if (field.type === "date" && Array.isArray(value)) {
    const [from, to] = value;
    if (from && to) return `${formatDateOnlyPtBR(String(from))} – ${formatDateOnlyPtBR(String(to))}`;
    if (from) return `A partir de ${formatDateOnlyPtBR(String(from))}`;
    if (to) return `Até ${formatDateOnlyPtBR(String(to))}`;
    return "";
  }

  if (field.type === "number" && Array.isArray(value)) {
    const [from, to] = value;
    if (from != null && to != null) return `${from} – ${to}`;
    if (from != null) return `≥ ${from}`;
    if (to != null) return `≤ ${to}`;
    return "";
  }

  if (Array.isArray(value)) {
    return value.map((entry) => labelFor(entry)).filter(Boolean).join(", ");
  }

  if (value === null || value === undefined || value === "") return "";
  return labelFor(value);
}

/**
 * Lista de campos pra filtro - mesma UX que "Agrupar por" já usa
 * (`renderGroupButtons` em `SearchPanelMenu.tsx`), mas aqui clicar abre
 * um dialog pra inserir o valor (`FilterFieldValueEditor`), porque
 * filtro precisa de valor (agrupamento não). Campo com filtro ativo
 * mostra o valor atual ao lado do nome. Sem busca/scroll próprios - a
 * coluna inteira no `SearchPanelMenu` já tem altura fixa com scroll
 * (revisão de 2026-12-09), então essa lista só precisa renderizar os
 * botões.
 */
export function FilterFieldList({
  fields,
  domain,
  valueSuggestions,
  onSelectField,
}: {
  fields: SearchFieldDefinition[];
  domain: Domain;
  valueSuggestions?: (fieldName: string) => string[];
  onSelectField: (field: SearchFieldDefinition) => void;
}) {
  const activeConditionByField = React.useMemo(() => {
    const map = new Map<string, DomainCondition>();
    (collectAndConditions(domain) ?? []).forEach((condition) => map.set(condition.field, condition));
    return map;
  }, [domain]);

  return (
    <div className="space-y-1">
      {fields.length ? (
        fields.map((field) => {
          const condition = activeConditionByField.get(field.name);
          const preview = condition ? describeConditionPreview(field, condition, valueSuggestions) : "";
          return (
            <button
              key={field.name}
              type="button"
              onClick={() => onSelectField(field)}
              className={cn(
                "flex w-full items-center justify-between gap-2 rounded-sm px-2 py-1.5 text-left text-xs",
                condition
                  ? "bg-muted/40 text-foreground"
                  : "text-muted-foreground hover:bg-muted/30 hover:text-foreground",
              )}
            >
              <span className="truncate">{field.label}</span>
              {condition ? (
                <span className="max-w-[55%] truncate text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                  {preview || "Ativo"}
                </span>
              ) : null}
            </button>
          );
        })
      ) : (
        <ModuleEmptyState title={null} description="Nenhum campo encontrado." compact className="px-0 py-3" />
      )}
    </div>
  );
}
