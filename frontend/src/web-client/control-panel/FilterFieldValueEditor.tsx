"use client";

import * as React from "react";
import { ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { castFieldValue, resolveFieldOptions } from "@/web-client/control-panel/AdvancedFilterBuilder";
import { collectAndConditions } from "@/web-client/domain/conditions";
import type { Domain, DomainCondition } from "@/web-client/domain/types";
import type { SearchFieldDefinition } from "@/web-client/search/types";

function findCondition(domain: Domain, fieldName: string): DomainCondition | null {
  return (collectAndConditions(domain) ?? []).find((condition) => condition.field === fieldName) ?? null;
}

/**
 * Passo 2 do novo fluxo de "Filtro personalizado" (Bloco D, Tarefa D2+D3)
 * - recebe 1 campo, renderiza o controle certo por `type`, devolve a
 * condição pronta via `onApply`. Nunca mostra operador+valor genérico -
 * cada tipo já resolve pro formato mais simples que faz sentido pra ele.
 */
export function FilterFieldValueEditor({
  field,
  domain,
  valueSuggestions,
  onApply,
  onBack,
}: {
  field: SearchFieldDefinition;
  domain: Domain;
  valueSuggestions?: (fieldName: string) => string[];
  onApply: (condition: DomainCondition | null) => void;
  onBack: () => void;
}) {
  const current = React.useMemo(() => findCondition(domain, field.name), [domain, field.name]);
  const suggestions = React.useMemo(
    () => valueSuggestions?.(field.name) ?? [],
    [valueSuggestions, field.name],
  );
  const options = React.useMemo(() => {
    const resolved = resolveFieldOptions(field);
    if (resolved.length) return resolved;
    return suggestions.map((value) => ({ value, label: value }));
  }, [field, suggestions]);

  const [text, setText] = React.useState(() =>
    typeof current?.value === "string" ? current.value : "",
  );
  const [numberOperator, setNumberOperator] = React.useState<"=" | ">" | "<" | "between">(
    current?.operator === ">" || current?.operator === "<" || current?.operator === "between"
      ? current.operator
      : "=",
  );
  const [numberValue, setNumberValue] = React.useState(() =>
    typeof current?.value === "number" || typeof current?.value === "string"
      ? String(Array.isArray(current.value) ? current.value[0] ?? "" : current.value)
      : "",
  );
  const [numberValueTo, setNumberValueTo] = React.useState(() =>
    Array.isArray(current?.value) ? String(current.value[1] ?? "") : "",
  );
  const [dateFrom, setDateFrom] = React.useState(() =>
    Array.isArray(current?.value) ? String(current.value[0] ?? "") : "",
  );
  const [dateTo, setDateTo] = React.useState(() =>
    Array.isArray(current?.value) ? String(current.value[1] ?? "") : "",
  );
  const [selectValue, setSelectValue] = React.useState(() =>
    typeof current?.value === "string" ? current.value : String(current?.value ?? ""),
  );
  const [multiValues, setMultiValues] = React.useState<string[]>(() =>
    Array.isArray(current?.value) ? current.value.map((entry) => String(entry ?? "")) : [],
  );

  const handleClear = () => onApply(null);

  const handleApplyText = () => {
    const trimmed = text.trim();
    if (!trimmed) {
      onApply(null);
      return;
    }
    const operator = field.operators?.includes("contains")
      ? "contains"
      : field.operators?.[0] ?? "contains";
    onApply({ type: "condition", field: field.name, operator, value: trimmed });
  };

  const handleApplyNumber = () => {
    if (numberOperator === "between") {
      if (!numberValue && !numberValueTo) {
        onApply(null);
        return;
      }
      onApply({
        type: "condition",
        field: field.name,
        operator: "between",
        value: [numberValue ? Number(numberValue) : null, numberValueTo ? Number(numberValueTo) : null],
      });
      return;
    }
    if (!numberValue) {
      onApply(null);
      return;
    }
    onApply({ type: "condition", field: field.name, operator: numberOperator, value: Number(numberValue) });
  };

  const handleApplyDate = () => {
    if (!dateFrom && !dateTo) {
      onApply(null);
      return;
    }
    onApply({
      type: "condition",
      field: field.name,
      operator: "between",
      value: [dateFrom || null, dateTo || null],
    });
  };

  const handleApplySelect = () => {
    if (!selectValue) {
      onApply(null);
      return;
    }
    onApply({
      type: "condition",
      field: field.name,
      operator: "=",
      value: castFieldValue(field, selectValue),
    });
  };

  const handleApplyMulti = () => {
    if (!multiValues.length) {
      onApply(null);
      return;
    }
    onApply({ type: "condition", field: field.name, operator: "in", value: multiValues });
  };

  const toggleMultiValue = (value: string) => {
    setMultiValues((previous) =>
      previous.includes(value) ? previous.filter((entry) => entry !== value) : [...previous, value],
    );
  };

  const renderBody = () => {
    if (field.type === "date") {
      return (
        <div className="space-y-2">
          <div className="space-y-1">
            <div className="text-[10px] text-muted-foreground">De</div>
            <Input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} />
          </div>
          <div className="space-y-1">
            <div className="text-[10px] text-muted-foreground">Até</div>
            <Input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} />
          </div>
        </div>
      );
    }

    if (field.type === "number") {
      return (
        <div className="space-y-2">
          <Select value={numberOperator} onValueChange={(value) => setNumberOperator(value as typeof numberOperator)}>
            <SelectTrigger className="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="=">Igual a</SelectItem>
              <SelectItem value=">">Maior que</SelectItem>
              <SelectItem value="<">Menor que</SelectItem>
              <SelectItem value="between">Entre</SelectItem>
            </SelectContent>
          </Select>
          <Input
            type="number"
            value={numberValue}
            onChange={(event) => setNumberValue(event.target.value)}
            placeholder={numberOperator === "between" ? "De" : "Valor"}
          />
          {numberOperator === "between" ? (
            <Input
              type="number"
              value={numberValueTo}
              onChange={(event) => setNumberValueTo(event.target.value)}
              placeholder="Até"
            />
          ) : null}
        </div>
      );
    }

    if (field.type === "multi-select") {
      if (!options.length) {
        return <p className="text-xs text-muted-foreground">Nenhum valor disponível pra filtrar.</p>;
      }
      return (
        <div className="flex flex-wrap gap-1.5">
          {options.map((option) => {
            const isActive = multiValues.includes(option.value);
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => toggleMultiValue(option.value)}
                className={
                  isActive
                    ? "rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 text-xs text-primary"
                    : "rounded-full border border-border/60 px-2.5 py-1 text-xs text-muted-foreground hover:bg-muted/40"
                }
              >
                {option.label}
              </button>
            );
          })}
        </div>
      );
    }

    if (field.type === "select" || field.type === "enum" || field.type === "boolean") {
      return (
        <Select value={selectValue} onValueChange={setSelectValue}>
          <SelectTrigger className="h-9">
            <SelectValue placeholder="Selecione..." />
          </SelectTrigger>
          <SelectContent>
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );
    }

    // text (ou qualquer tipo sem controle dedicado acima)
    if (options.length) {
      return (
        <Select value={selectValue} onValueChange={setSelectValue}>
          <SelectTrigger className="h-9">
            <SelectValue placeholder="Selecione..." />
          </SelectTrigger>
          <SelectContent>
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );
    }

    return (
      <Input
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={field.placeholder ?? "Digite o valor..."}
        autoFocus
      />
    );
  };

  const handleApply = () => {
    if (field.type === "date") return handleApplyDate();
    if (field.type === "number") return handleApplyNumber();
    if (field.type === "multi-select") return handleApplyMulti();
    if (field.type === "select" || field.type === "enum" || field.type === "boolean") {
      return handleApplySelect();
    }
    if (options.length) return handleApplySelect();
    return handleApplyText();
  };

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={onBack}
        className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-3.5" />
        Voltar pros campos
      </button>

      <div className="text-xs font-medium text-foreground">{field.label}</div>

      {renderBody()}

      <DialogFooter>
        {current ? (
          <Button type="button" variant="ghost" onClick={handleClear}>
            Limpar este filtro
          </Button>
        ) : null}
        <Button type="button" onClick={handleApply}>
          Aplicar
        </Button>
      </DialogFooter>
    </div>
  );
}
