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
import { RelationListHost } from "@/web-client/relation/RelationListHost";
import { ListView } from "@/web-client/views/ListView";
import { matchesDomainRecord } from "@/web-client/domain/evaluate";
import type { Domain } from "@/web-client/domain/types";
import type { SearchFieldDefinition } from "@/web-client/search/types";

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
  const [searchText, setSearchText] = React.useState("");
  const [domain, setDomain] = React.useState<Domain>(null);
  const [selectedRows, setSelectedRows] = React.useState<ApiRequisito[]>([]);
  const [bulkRemoving, setBulkRemoving] = React.useState(false);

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
    ],
    [],
  );

  const filterFields = React.useMemo<SearchFieldDefinition[]>(
    () => [
      { name: "percurso", label: "Percurso", type: "text" },
      { name: "minAverageScore", label: "Nota mínima", type: "number" },
    ],
    [],
  );

  const buildSearchRecord = React.useCallback(
    (row: ApiRequisito) => ({ percurso: row.percurso?.name ?? "", minAverageScore: row.minAverageScore }),
    [],
  );

  const filteredRows = React.useMemo(() => {
    const matchedByDomain = rows.filter((row) =>
      matchesDomainRecord(buildSearchRecord(row), domain, (record, field) => record[field as keyof typeof record]),
    );
    const normalized = searchText.trim().toLocaleLowerCase("pt-BR");
    if (!normalized) return matchedByDomain;
    return matchedByDomain.filter((row) => (row.percurso?.name ?? "").toLocaleLowerCase("pt-BR").includes(normalized));
  }, [rows, searchText, domain, buildSearchRecord]);

  // ListView recalcula a selecao (novo array, mesmo conteudo) a cada
  // render e notifica via efeito - updater funcional evita loop infinito
  // (mesma lógica de `action-occurrences-section.tsx`).
  const handleSelectionChange = React.useCallback((nextRows: ApiRequisito[]) => {
    setSelectedRows((previous) => {
      if (
        previous.length === nextRows.length &&
        previous.every((row, index) => row.id === nextRows[index]?.id)
      ) {
        return previous;
      }
      return nextRows;
    });
  }, []);

  const handleBulkRemove = React.useCallback(async () => {
    if (selectedRows.length === 0) return;
    const confirmed = await confirm({
      title: "Remover Requisitos",
      description: `Remover ${selectedRows.length} Requisito(s) deste Nível?`,
      confirmLabel: "Remover",
      confirmVariant: "destructive",
    });
    if (!confirmed) return;

    setBulkRemoving(true);
    let removed = 0;
    let failed = 0;
    try {
      for (const requisito of selectedRows) {
        try {
          await removeRequisito(token, nivel.id, requisito.id);
          removed += 1;
        } catch {
          failed += 1;
        }
      }
      toast({
        title: "Requisitos atualizados",
        description: [removed ? `Removidos: ${removed}` : null, failed ? `Falharam: ${failed}` : null]
          .filter(Boolean)
          .join(" — "),
        variant: failed > 0 ? "destructive" : "default",
      });
      setSelectedRows([]);
      await load();
    } finally {
      setBulkRemoving(false);
    }
  }, [confirm, selectedRows, token, nivel.id, toast, load]);

  return (
    <RelationListHost<ApiRequisito>
      flushToolbar
      data={filteredRows}
      searchText={searchText}
      onSearchTextChange={setSearchText}
      domain={domain}
      onDomainChange={setDomain}
      searchPlaceholder="Pesquisar Requisitos"
      filteredCount={filteredRows.length}
      filterFields={filterFields}
      buildSearchRecord={buildSearchRecord}
      searchActionId="trilhas.nivel.requisitos"
      columns={columns}
      onAdd={canUpdate ? () => setAddOpen(true) : undefined}
    >
      {loading ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">Carregando Requisitos...</p>
      ) : filteredRows.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">
          {rows.length === 0
            ? "Nenhum Requisito - este Nível é alcançado só pela faixa etária (se houver)."
            : "Nenhum resultado para a busca/filtro atual."}
        </p>
      ) : (
        <ListView<ApiRequisito>
          data={filteredRows}
          columns={columns}
          getRowId={(row) => row.id}
          enableRowSelection={canUpdate}
          onSelectionChange={handleSelectionChange}
          bulkActions={() => (
            <Button
              type="button"
              size="sm"
              variant="destructive"
              disabled={bulkRemoving}
              onClick={() => void handleBulkRemove()}
            >
              {bulkRemoving ? "Removendo..." : "Remover selecionados"}
            </Button>
          )}
          showColumnVisibilityButton={false}
          bordered={false}
          stickyHeaderOffsetPx={117}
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
    </RelationListHost>
  );
}
