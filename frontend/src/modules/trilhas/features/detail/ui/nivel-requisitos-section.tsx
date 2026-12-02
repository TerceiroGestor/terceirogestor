"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SectionDialog } from "@/components/section-dialog";
import { useToast } from "@/components/ui/use-toast";
import { useConfirm } from "@/components/confirm/use-confirm";
import { listPercursos, type ApiPercurso } from "@/modules/percursos/api";
import {
  createRequisito,
  listRequisitos,
  removeRequisito,
  type ApiNivel,
  type ApiRequisito,
} from "@/modules/trilhas/api";
import { ListView } from "@/web-client/views/ListView";

/**
 * Fase 14 (plano Oficinas/Percursos, Trilha): Requisito e sub-recurso
 * exclusivo do Nivel (sem lista propria fora daqui, mesma razao de
 * OficinaPercurso nao ter modulo proprio) - exige Percurso do mesmo
 * Eixo do Nivel (validado tambem no backend) + nota media minima
 * (1-5, mesmo dominio de qualityScore).
 */

function resolveErrorMessage(err: unknown, fallback: string) {
  return err && typeof err === "object" && "message" in err
    ? String((err as { message?: string }).message)
    : fallback;
}

function AddRequisitoDialog({
  open,
  onOpenChange,
  token,
  nivel,
  excludePercursoIds,
  onCompleted,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  token: string;
  nivel: ApiNivel;
  excludePercursoIds: string[];
  onCompleted: () => void;
}) {
  const { toast } = useToast();
  const [percursos, setPercursos] = React.useState<ApiPercurso[]>([]);
  const [percursoId, setPercursoId] = React.useState("");
  const [minAverageScore, setMinAverageScore] = React.useState("3");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setPercursoId("");
    setMinAverageScore("3");
    setError(null);
    listPercursos(token, { eixoId: nivel.eixoId, isActive: true, all: true })
      .then((response) => setPercursos(response.data))
      .catch(() => setPercursos([]));
  }, [open, token, nivel.eixoId]);

  const options = percursos.filter((percurso) => !excludePercursoIds.includes(percurso.id));

  const handleConfirm = async () => {
    if (!percursoId) {
      setError("Selecione um Percurso.");
      return;
    }
    const score = Number.parseInt(minAverageScore, 10);
    if (!Number.isFinite(score) || score < 1 || score > 5) {
      setError("Nota mínima deve ser entre 1 e 5.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await createRequisito(token, nivel.id, { percursoId, minAverageScore: score });
      toast({ title: "Requisito adicionado" });
      onOpenChange(false);
      onCompleted();
    } catch (err) {
      setError(resolveErrorMessage(err, "Falha ao adicionar requisito."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SectionDialog
      title="Adicionar Requisito"
      open={open}
      onOpenChange={onOpenChange}
      footer={
        <div className="flex flex-col gap-2">
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="button" disabled={saving} onClick={() => void handleConfirm()}>
              {saving ? "Salvando..." : "Adicionar"}
            </Button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label>Percurso (do mesmo Eixo deste Nível)</Label>
          <Select value={percursoId} onValueChange={setPercursoId}>
            <SelectTrigger>
              <SelectValue placeholder="Selecione um Percurso" />
            </SelectTrigger>
            <SelectContent>
              {options.map((percurso) => (
                <SelectItem key={percurso.id} value={percurso.id}>
                  {percurso.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {options.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Nenhum Percurso disponível neste Eixo (ou todos já são Requisito deste Nível).
            </p>
          ) : null}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>Nota média mínima (1 a 5)</Label>
          <Input
            type="number"
            min={1}
            max={5}
            value={minAverageScore}
            onChange={(event) => setMinAverageScore(event.target.value)}
          />
        </div>
      </div>
    </SectionDialog>
  );
}

export function NivelRequisitosSection({
  token,
  nivel,
  canUpdate,
}: {
  token: string;
  nivel: ApiNivel;
  canUpdate: boolean;
}) {
  const { toast } = useToast();
  const { confirm } = useConfirm();
  const [rows, setRows] = React.useState<ApiRequisito[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [addOpen, setAddOpen] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const response = await listRequisitos(token, nivel.id);
      setRows(response);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [token, nivel.id]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const handleRemove = React.useCallback(
    async (requisito: ApiRequisito) => {
      const confirmed = await confirm({
        title: "Remover Requisito",
        description: `Remover o Requisito "${requisito.percurso?.name ?? "Percurso"}" deste Nível?`,
        confirmLabel: "Remover",
        confirmVariant: "destructive",
      });
      if (!confirmed) return;
      try {
        await removeRequisito(token, nivel.id, requisito.id);
        await load();
      } catch (err) {
        toast({
          variant: "destructive",
          title: "Erro",
          description: resolveErrorMessage(err, "Falha ao remover requisito."),
        });
      }
    },
    [confirm, token, nivel.id, toast, load],
  );

  const columns = React.useMemo<ColumnDef<ApiRequisito>[]>(
    () => [
      {
        id: "percurso",
        header: "Percurso",
        accessorFn: (row) => row.percurso?.name ?? "",
        cell: ({ row }) => <span className="font-medium">{row.original.percurso?.name ?? "-"}</span>,
      },
      {
        id: "minAverageScore",
        header: "Nota mínima",
        accessorFn: (row) => row.minAverageScore,
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) =>
          canUpdate ? (
            <div className="flex justify-end">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-8 rounded-none border-b border-border/60 px-1"
                onClick={(event) => {
                  event.stopPropagation();
                  void handleRemove(row.original);
                }}
              >
                Remover
              </Button>
            </div>
          ) : null,
      },
    ],
    [canUpdate, handleRemove],
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">
          {rows.length} requisito(s) - a nota média é calculada a partir das avaliações por Percurso.
        </span>
        {canUpdate ? (
          <Button type="button" size="sm" className="shrink-0" onClick={() => setAddOpen(true)}>
            Adicionar Requisito
          </Button>
        ) : null}
      </div>

      {loading ? (
        <p className="text-xs text-muted-foreground">Carregando...</p>
      ) : rows.length === 0 ? (
        <p className="px-1 py-6 text-sm text-muted-foreground">
          Nenhum Requisito - este Nível é alcançado só pela faixa etária (se houver).
        </p>
      ) : (
        <ListView<ApiRequisito>
          data={rows}
          columns={columns}
          getRowId={(row) => row.id}
          showColumnVisibilityButton={false}
          bordered={false}
        />
      )}

      <AddRequisitoDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        token={token}
        nivel={nivel}
        excludePercursoIds={rows.map((row) => row.percursoId)}
        onCompleted={() => void load()}
      />
    </div>
  );
}
