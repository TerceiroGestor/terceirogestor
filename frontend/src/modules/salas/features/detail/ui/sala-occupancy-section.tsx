"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { listSalaOccupancy, type ApiSalaOccupancyItem } from "@/modules/salas/api";
import { ListView } from "@/web-client/views/ListView";

/**
 * Fase 10 (plano Oficinas/Percursos): "visão de ocupação de salas por
 * período" (J3-02), versão lista simples (decisão do usuário - visual
 * fica para depois, ver docs/backlog.md). Janela fixa de 30 dias a
 * partir de hoje (mesmo default do backend), sem filtro de período
 * nesta rodada.
 */
function formatDate(value: string) {
  const date = new Date(value);
  return date.toLocaleDateString("pt-BR");
}

function formatTime(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

const STATUS_LABELS: Record<string, string> = {
  SCHEDULED: "Agendado",
  DONE: "Concluído",
  CANCELED: "Cancelado",
};

export function SalaOccupancySection({ token, salaId }: { token: string; salaId: string }) {
  const [rows, setRows] = React.useState<ApiSalaOccupancyItem[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    if (!token || !salaId) return;
    setLoading(true);
    listSalaOccupancy(token, salaId)
      .then((response) => setRows(response.data))
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, [token, salaId]);

  const columns = React.useMemo<ColumnDef<ApiSalaOccupancyItem>[]>(
    () => [
      {
        id: "scheduledDate",
        header: "Data",
        cell: ({ row }) => formatDate(row.original.scheduledDate),
      },
      {
        id: "time",
        header: "Horário",
        cell: ({ row }) => `${formatTime(row.original.startTime)} – ${formatTime(row.original.endTime)}`,
      },
      {
        id: "action",
        header: "Oficina",
        cell: ({ row }) => row.original.action.title,
      },
      {
        id: "title",
        header: "Encontro",
        cell: ({ row }) => row.original.title,
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => STATUS_LABELS[row.original.status] ?? row.original.status,
      },
    ],
    [],
  );

  if (loading) {
    return <p className="px-1 py-6 text-xs text-muted-foreground">Carregando...</p>;
  }

  if (rows.length === 0) {
    return (
      <p className="px-1 py-6 text-sm text-muted-foreground">
        Nenhum Encontro agendado nesta Sala nos próximos 30 dias.
      </p>
    );
  }

  return (
    <ListView<ApiSalaOccupancyItem>
      data={rows}
      columns={columns}
      getRowId={(row) => row.id}
      showColumnVisibilityButton={false}
      bordered={false}
    />
  );
}
