"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/use-toast";
import { useConfirm } from "@/components/confirm/use-confirm";
import { useAuth } from "@/features/auth/auth-context";
import {
  createProjectGoal,
  deleteProjectGoal,
  listProjectGoals,
  type ApiGoal,
} from "@/modules/projects/api";
import { RelationListHost } from "@/web-client/relation/RelationListHost";
import { ListView } from "@/web-client/views/ListView";
import { TruncatedTextCell } from "@/web-client/ui/TruncatedTextCell";
import { matchesDomainRecord } from "@/web-client/domain/evaluate";
import type { Domain } from "@/web-client/domain/types";
import type { SearchFieldDefinition } from "@/web-client/search/types";

type ProjectGoalsSectionProps = {
  projectId: string;
  readOnly?: boolean;
  onCountChange?: (count: number) => void;
};

function filterGoalRows(rows: ApiGoal[], query: string) {
  const normalized = query.trim().toLocaleLowerCase("pt-BR");
  if (!normalized) return rows;
  return rows.filter((row) => {
    const values = [row.title, row.description ?? ""]
      .join(" ")
      .toLocaleLowerCase("pt-BR");
    return values.includes(normalized);
  });
}

function buildColumns(): ColumnDef<ApiGoal>[] {
  return [
    {
      id: "title",
      header: "Título",
      accessorFn: (row) => row.title,
      cell: ({ row }) => <TruncatedTextCell text={row.original.title} />,
    },
    {
      id: "description",
      header: "Descrição",
      accessorFn: (row) => row.description ?? "",
      cell: ({ row }) => <TruncatedTextCell text={row.original.description} />,
    },
  ];
}

export function ProjectGoalsSection({
  projectId,
  readOnly = false,
  onCountChange,
}: ProjectGoalsSectionProps) {
  const { token } = useAuth();
  const { toast } = useToast();
  const { confirm } = useConfirm();

  const [goals, setGoals] = React.useState<ApiGoal[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [searchText, setSearchText] = React.useState("");
  const [domain, setDomain] = React.useState<Domain>(null);
  const [selectedRows, setSelectedRows] = React.useState<ApiGoal[]>([]);
  const [bulkDeleting, setBulkDeleting] = React.useState(false);

  const load = React.useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const rows = await listProjectGoals(token, projectId);
      setGoals(rows);
    } catch {
      setGoals([]);
    } finally {
      setLoading(false);
    }
  }, [projectId, token]);

  React.useEffect(() => {
    void load();
  }, [load]);

  React.useEffect(() => {
    onCountChange?.(goals.length);
  }, [goals, onCountChange]);

  const columns = React.useMemo(() => buildColumns(), []);

  const filterFields = React.useMemo<SearchFieldDefinition[]>(
    () => [
      { name: "title", label: "Título", type: "text" },
      { name: "description", label: "Descrição", type: "text" },
    ],
    [],
  );

  const buildSearchRecord = React.useCallback(
    (row: ApiGoal) => ({ title: row.title, description: row.description ?? null }),
    [],
  );

  const filteredRows = React.useMemo(() => {
    const matchedByDomain = goals.filter((row) =>
      matchesDomainRecord(buildSearchRecord(row), domain, (record, field) => record[field as keyof typeof record]),
    );
    return filterGoalRows(matchedByDomain, searchText);
  }, [goals, searchText, domain, buildSearchRecord]);

  const handleCreate = async () => {
    if (!token) return;
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      toast({ title: "Informe o titulo da meta", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      await createProjectGoal(token, projectId, {
        title: trimmedTitle,
        description: description.trim() || null,
      });
      toast({ title: "Meta criada" });
      setDialogOpen(false);
      setTitle("");
      setDescription("");
      await load();
    } catch (error) {
      const message =
        error && typeof error === "object" && "message" in error
          ? String((error as { message?: string }).message)
          : "Nao foi possivel criar a meta.";
      toast({ title: "Falha ao criar meta", description: message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  // ListView recalcula a selecao (novo array, mesmo conteudo) a cada
  // render e notifica via efeito - updater funcional evita loop infinito
  // (mesma lógica de `action-occurrences-section.tsx`).
  const handleSelectionChange = React.useCallback((nextRows: ApiGoal[]) => {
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

  const handleBulkDelete = React.useCallback(async () => {
    if (readOnly || selectedRows.length === 0 || !token) return;
    const confirmed = await confirm({
      title: "Excluir metas selecionadas",
      description: `Remover ${selectedRows.length} meta(s) selecionada(s)? Essa ação não pode ser desfeita.`,
      confirmLabel: "Excluir",
      confirmVariant: "destructive",
    });
    if (!confirmed) return;

    setBulkDeleting(true);
    let removed = 0;
    let failed = 0;
    try {
      for (const goal of selectedRows) {
        try {
          await deleteProjectGoal(token, projectId, goal.id);
          removed += 1;
        } catch {
          failed += 1;
        }
      }
      toast({
        title: "Exclusão concluída",
        description: [removed ? `Excluídas: ${removed}` : null, failed ? `Falharam: ${failed}` : null]
          .filter(Boolean)
          .join(" — "),
        variant: failed > 0 ? "destructive" : "default",
      });
      setSelectedRows([]);
      await load();
    } finally {
      setBulkDeleting(false);
    }
  }, [confirm, readOnly, selectedRows, token, projectId, toast, load]);

  return (
    <RelationListHost<ApiGoal>
      flushToolbar
      data={filteredRows}
      searchText={searchText}
      onSearchTextChange={setSearchText}
      domain={domain}
      onDomainChange={setDomain}
      searchPlaceholder="Pesquisar metas"
      filteredCount={filteredRows.length}
      filterFields={filterFields}
      buildSearchRecord={buildSearchRecord}
      searchActionId="project.goals"
      columns={columns}
      onAdd={!readOnly ? () => setDialogOpen(true) : undefined}
    >
      {loading ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">Carregando metas...</p>
      ) : filteredRows.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">
          {goals.length === 0
            ? "Nenhuma meta cadastrada. Oficinas podem ser vinculadas a uma meta para rastrear o cumprimento."
            : "Nenhum resultado para a busca/filtro atual."}
        </p>
      ) : (
        <ListView<ApiGoal>
          data={filteredRows}
          columns={columns}
          getRowId={(row) => row.id}
          enableRowSelection={!readOnly}
          onSelectionChange={handleSelectionChange}
          bulkActions={() => (
            <Button
              type="button"
              size="sm"
              variant="destructive"
              disabled={bulkDeleting}
              onClick={() => void handleBulkDelete()}
            >
              {bulkDeleting ? "Excluindo..." : "Excluir selecionados"}
            </Button>
          )}
          showColumnVisibilityButton={false}
          bordered={false}
          stickyHeaderOffsetPx={117}
        />
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nova meta</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Titulo</label>
              <Input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Ex.: Aumentar a frequencia media do Coral"
                disabled={saving}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">
                Descricao (opcional)
              </label>
              <Textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                disabled={saving}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDialogOpen(false)} disabled={saving}>
              Cancelar
            </Button>
            <Button onClick={() => void handleCreate()} disabled={saving}>
              {saving ? "Salvando..." : "Criar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </RelationListHost>
  );
}
