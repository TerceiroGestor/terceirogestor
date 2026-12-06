"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100, 200];

const ARROW_BUTTON_CLASS_NAME =
  "h-8 w-8 text-muted-foreground hover:bg-background hover:text-foreground";

const INDICATOR_CLASS_NAME =
  "min-w-[2.25rem] whitespace-nowrap px-0.5 text-center text-[11px] tabular-nums text-muted-foreground";

/**
 * Versão mínima do `PaginationBar`, pensada pro `leftSlot` do
 * `RecordListHost`/`SearchBar` (barra de busca fixa) - só setas +
 * indicador de página ("3 / 12"). Quando `pageSize`/`onPageSizeChange`
 * são informados, o próprio indicador fica clicável e abre um popover
 * com o seletor de itens por página - nenhum elemento novo fica visível
 * por padrão, só ao interagir (pedido do usuário: controle de tamanho
 * de página sem sujar o visual compacto).
 */
export function PaginationCompact({
  pageIndex,
  pageCount,
  pageSize,
  onPageIndexChange,
  onPageSizeChange,
  disabled = false,
  className,
}: {
  pageIndex: number;
  pageCount: number;
  pageSize?: number;
  onPageIndexChange: (next: number) => void;
  onPageSizeChange?: (next: number) => void;
  disabled?: boolean;
  className?: string;
}) {
  const indicatorLabel = (
    <>
      <span className="font-mono text-foreground">{pageIndex + 1}</span>
      {" / "}
      <span className="font-mono text-foreground">{pageCount}</span>
    </>
  );

  return (
    <div className={cn("flex items-center gap-0.5", className)}>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={ARROW_BUTTON_CLASS_NAME}
        onClick={() => onPageIndexChange(Math.max(0, pageIndex - 1))}
        disabled={disabled || pageIndex <= 0}
        aria-label="Página anterior"
        title="Página anterior"
      >
        <ChevronLeft className="size-4" />
      </Button>

      {onPageSizeChange && pageSize ? (
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              className={cn(
                INDICATOR_CLASS_NAME,
                "rounded-sm outline-none transition-colors hover:bg-muted/60 hover:text-foreground",
              )}
              title="Itens por página"
              aria-label={`Página ${pageIndex + 1} de ${pageCount}. Clique para ajustar itens por página.`}
            >
              {indicatorLabel}
            </button>
          </PopoverTrigger>
          <PopoverContent align="center" className="w-48 p-3">
            <div className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
              Itens por página
            </div>
            <Select
              value={String(pageSize)}
              onValueChange={(value) => onPageSizeChange(Number(value))}
              disabled={disabled}
            >
              <SelectTrigger className="h-8 w-full text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PAGE_SIZE_OPTIONS.map((option) => (
                  <SelectItem key={option} value={String(option)}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </PopoverContent>
        </Popover>
      ) : (
        <span className={INDICATOR_CLASS_NAME}>{indicatorLabel}</span>
      )}

      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={ARROW_BUTTON_CLASS_NAME}
        onClick={() => onPageIndexChange(Math.min(pageCount - 1, pageIndex + 1))}
        disabled={disabled || pageIndex + 1 >= pageCount}
        aria-label="Próxima página"
        title="Próxima página"
      >
        <ChevronRight className="size-4" />
      </Button>
    </div>
  );
}
