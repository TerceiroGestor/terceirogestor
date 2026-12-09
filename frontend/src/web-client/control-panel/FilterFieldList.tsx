"use client";

import * as React from "react";
import { Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { collectAndConditions } from "@/web-client/domain/conditions";
import type { Domain } from "@/web-client/domain/types";
import type { SearchFieldDefinition } from "@/web-client/search/types";
import { ModuleEmptyState } from "@/web-client/ui/ModulePrimitives";

/**
 * Passo 1 do novo fluxo de "Filtro personalizado" (Bloco D, Tarefa D1) -
 * lista de campos disponíveis, mesma UX que "Agrupar por" já usa
 * (`renderGroupButtons` em `SearchPanelMenu.tsx`): clicar aplica direto
 * lá, aqui clicar abre o passo 2 (`FilterFieldValueEditor`) porque filtro
 * precisa de valor.
 */
export function FilterFieldList({
  fields,
  domain,
  onSelectField,
}: {
  fields: SearchFieldDefinition[];
  domain: Domain;
  onSelectField: (field: SearchFieldDefinition) => void;
}) {
  const [search, setSearch] = React.useState("");

  const activeFieldNames = React.useMemo(
    () => new Set((collectAndConditions(domain) ?? []).map((condition) => condition.field)),
    [domain],
  );

  const filteredFields = React.useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return fields;
    return fields.filter((field) => field.label.toLowerCase().includes(query));
  }, [fields, search]);

  return (
    <div className="flex flex-col gap-2">
      {fields.length > 6 ? (
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Buscar campo..."
          className="h-8 text-xs"
          autoFocus
        />
      ) : null}

      <div className="max-h-[50vh] space-y-1 overflow-auto pr-1">
        {filteredFields.length ? (
          filteredFields.map((field) => {
            const isActive = activeFieldNames.has(field.name);
            return (
              <button
                key={field.name}
                type="button"
                onClick={() => onSelectField(field)}
                className={cn(
                  "flex w-full items-center justify-between rounded-sm px-2 py-1.5 text-left text-xs",
                  isActive
                    ? "bg-muted/40 text-foreground"
                    : "text-muted-foreground hover:bg-muted/30 hover:text-foreground",
                )}
              >
                <span className="truncate">{field.label}</span>
                {isActive ? (
                  <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                    <Check className="size-3.5" />
                    Ativo
                  </span>
                ) : null}
              </button>
            );
          })
        ) : (
          <ModuleEmptyState title={null} description="Nenhum campo encontrado." compact className="px-0 py-3" />
        )}
      </div>
    </div>
  );
}
