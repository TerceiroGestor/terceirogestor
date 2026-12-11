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
import { useToast } from "@/components/ui/use-toast";
import { useConfirm } from "@/components/confirm/use-confirm";
import { useAuth } from "@/features/auth/auth-context";
import { formatDateOnlyPtBR } from "@/lib/date";
import {
  createProjectEtapa,
  deleteProjectEtapa,
  listProjectEtapas,
  type ApiEtapa,
} from "@/modules/projects/api";
import { RelationListHost } from "@/web-client/relation/RelationListHost";
import { ListView } from "@/web-client/views/ListView";
import { matchesDomainRecord } from "@/web-client/domain/evaluate";
import type { Domain } from "@/web-client/domain/types";
import type { SearchFieldDefinition } from "@/web-client/search/types";

type ProjectEtapasSectionProps = {
  projectId: string;
  readOnly?: boolean;
  onCountChange?: (count: number) => void;
};

function filterEtapaRows(rows: ApiEtapa[], query: string) {
  const normalized = query.trim().toLocaleLowerCase("pt-BR");
  if (!normalized) return rows;
  return rows.filter((row) => {
    const values = [row.name, formatDateOnlyPtBR(row.startsAt), formatDateOnlyPtBR(row.endsAt)]
      .join(" ")
      .toLocaleLowerCase("pt-BR");
    return values.includes(normalized);
  });
}

function buildColumns(): ColumnDef<ApiEtapa>[] {
  return [
    {
      id: "name",
      header: "Nome",
      accessorFn: (row) => row.name,
      cell: ({ row }) => <span className="font-medium text-foreground">{row.original.name}</span>,
    },
    {
      id: "startsAt",
      header: "Início",
      accessorFn: (row) => row.startsAt ?? "",
      cell: ({ row }) => <span className="text-sm text-foreground">{formatDateOnlyPtBR(row.original.startsAt)}</span>,
    },
    {
      id: "endsAt",
      header: "Término",
      accessorFn: (row) => row.endsAt ?? "",
      cell: ({ row }) => <span className="text-sm text-foreground">{formatDateOnlyPtBR(row.original.endsAt)}</span>,
    },
  ];
}

/**
 * Fase 8 (plano Oficinas/Percursos): bloco de calendario do Projeto, so
 * o "quando" - mesmo padrao autocontido de ProjectGoalsSection (fetch
 * proprio via useAuth, sem acoplar ao engine de abas); padronizada em
 * `RelationListHost` em 2026-12-11, mesmo padrao do P2 (Metas).
 */
export function ProjectEtapasSection({
  projectId,
  readOnly = false,
  onCountChange,
}: ProjectEtapasSectionProps) {
  const { token } = useAuth();
  const { toast } = useToast();
  const { confirm } = useConfirm();

  const [etapas, setEtapas] = React.useState<ApiEtapa[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [name, setName] = React.useState("");
  const [startsAt, setStartsAt] = React.useState("");
  const [endsAt, setEndsAt] = React.useState("");
  const [searchText, setSearchText] = React.useState("");
  const [domain, setDomain] = React.useState<Domain>(null);
  const [selectedRows, setSelectedRows] = React.useState<ApiEtapa[]>([]);
  const [bulkDeleting, setBulkDeleting] = React.useState(false);

  const load = React.useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const rows = await listProjectEtapas(token, projectId);
      setEtapas(rows);
    } catch {
      setEtapas([]);
    } finally {
      setLoading(false);
    }
  }, [projectId, token]);

  React.useEffect(() => {
    void load();
  }, [load]);

  React.useEffect(() => {
    onCountChange?.(etapas.length);
  }, [etapas, onCountChange]);

  const columns = React.useMemo(() => buildColumns(), []);

  const filterFields = React.useMemo<SearchFieldDefinition[]>(
    () => [
      { name: "name", label: "Nome", type: "text" },
      { name: "startsAt", label: "Início", type: "date" },
      { name: "endsAt", label: "Término", type: "date" },
    ],
    [],
  );

  const buildSearchRecord = React.useCallback(
    (row: ApiEtapa) => ({ name: row.name, startsAt: row.startsAt, endsAt: row.endsAt }),
    [],
  );

  const filteredRows = React.useMemo(() => {
    const matchedByDomain = etapas.filter((row) =>
      matchesDomainRecord(buildSearchRecord(row), domain, (record, field) => record[field as keyof typeof record]),
    );
    return filterEtapaRows(matchedByDomain, searchText);
  }, [etapas, searchText, domain, buildSearchRecord]);

  const handleCreate = async () => {
    if (!token) return;
    const trimmedName = name.trim();
    if (!trimmedName) {
      toast({ title: "Informe o nome da etapa", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      await createProjectEtapa(token, projectId, {
        name: trimmedName,
        startsAt: startsAt || null,
        endsAt: endsAt || null,
      });
      toast({ title: "Etapa criada" });
      setDialogOpen(false);
      setName("");
      setStartsAt("");
      setEndsAt("");
      await load();
    } catch (error) {
      const message =
        error && typeof error === "object" && "message" in error
          ? String((error as { message?: string }).message)
          : "Nao foi possivel criar a etapa.";
      toast({ title: "Falha ao criar etapa", description: message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  // ListView recalcula a selecao (novo array, mesmo conteudo) a cada
  // render e notifica via efeito - updater funcional evita loop infinito
  // (mesma lógica de `action-occurrences-section.tsx`).
  const handleSelectionChange = React.useCallback((nextRows: ApiEtapa[]) => {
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
      title: "Excluir etapas selecionadas",
      description: `Remover ${selectedRows.length} etapa(s) selecionada(s)? Essa ação não pode ser desfeita.`,
      confirmLabel: "Excluir",
      confirmVariant: "destructive",
    });
    if (!confirmed) return;

    setBulkDeleting(true);
    let removed = 0;
    let failed = 0;
    try {
      for (const etapa of selectedRows) {
        try {
          await deleteProjectEtapa(token, projectId, etapa.id);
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
    <RelationListHost<ApiEtapa>
      flushToolbar
      data={filteredRows}
      searchText={searchText}
      onSearchTextChange={setSearchText}
      domain={domain}
      onDomainChange={setDomain}
      searchPlaceholder="Pesquisar etapas"
      filteredCount={filteredRows.length}
      filterFields={filterFields}
      buildSearchRecord={buildSearchRecord}
      searchActionId="project.etapas"
      columns={columns}
      onAdd={!readOnly ? () => setDialogOpen(true) : undefined}
    >
      {loading ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">Carregando etapas...</p>
      ) : filteredRows.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">
          {etapas.length === 0
            ? "Nenhuma etapa cadastrada. Oficinas podem ser vinculadas a uma etapa para organizar o período em que ocorrem."
            : "Nenhum resultado para a busca/filtro atual."}
        </p>
      ) : (
        <ListView<ApiEtapa>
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
            <DialogTitle>Nova etapa</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Nome</label>
              <Input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Ex.: 1º Semestre"
                disabled={saving}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">
                  De (opcional)
                </label>
                <Input
                  type="date"
                  value={startsAt}
                  onChange={(event) => setStartsAt(event.target.value)}
                  disabled={saving}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">
                  Até (opcional)
                </label>
                <Input
                  type="date"
                  value={endsAt}
                  onChange={(event) => setEndsAt(event.target.value)}
                  disabled={saving}
                />
              </div>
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
