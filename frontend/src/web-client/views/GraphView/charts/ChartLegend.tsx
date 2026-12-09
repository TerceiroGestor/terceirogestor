"use client";

export type ChartLegendItem = {
  key: string;
  label: string;
  color: string;
};

/**
 * Legenda genérica pra qualquer gráfico com mais de 1 série/categoria
 * com cor própria (pizza/rosca sempre, barra/linha/área só no modo
 * série temporal com vários grupos) - não existia nenhuma antes (ver
 * docs/terceiro-gestor-plano-revisao-ui-tela-por-tela.md, Bloco F,
 * Tarefa F4). Com 1 item só, não mostra nada - cor única não precisa
 * de legenda.
 */
export function ChartLegend({ items }: { items: ChartLegendItem[] }) {
  if (items.length < 2) return null;

  return (
    <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 px-2 text-xs text-muted-foreground">
      {items.map((item) => (
        <div key={item.key} className="flex items-center gap-1.5">
          <span
            className="inline-block size-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: item.color }}
            aria-hidden="true"
          />
          <span className="max-w-[12rem] truncate" title={item.label}>
            {item.label}
          </span>
        </div>
      ))}
    </div>
  );
}
