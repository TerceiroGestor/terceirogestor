"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/use-toast";
import { useConfirm } from "@/components/confirm/use-confirm";
import { useAuth } from "@/features/auth/auth-context";
import {
  createProjectFundingSource,
  deleteProjectFundingSource,
  listProjectFundingSources,
  type ApiProjectFundingSource,
  type FundingSourceType,
} from "@/modules/projects/api";
import { RelationListHost } from "@/web-client/relation/RelationListHost";
import { ListView } from "@/web-client/views/ListView";
import { TruncatedTextCell } from "@/web-client/ui/TruncatedTextCell";
import { matchesDomainRecord } from "@/web-client/domain/evaluate";
import type { Domain } from "@/web-client/domain/types";
import type { SearchFieldDefinition } from "@/web-client/search/types";

const FUNDING_SOURCE_LABELS: Record<FundingSourceType, string> = {
  MUNICIPAL: "Municipal",
  ESTADUAL: "Estadual",
  FEDERAL: "Federal",
  TERCEIRO: "Terceiro",
};

const FUNDING_SOURCE_OPTIONS = Object.entries(FUNDING_SOURCE_LABELS).map(
  ([value, label]) => ({ value: value as FundingSourceType, label }),
);

type ProjectFundingSourcesSectionProps = {
  projectId: string;
  readOnly?: boolean;
  onCountChange?: (count: number) => void;
};

function filterFundingRows(rows: ApiProjectFundingSource[], query: string) {
  const normalized = query.trim().toLocaleLowerCase("pt-BR");
  if (!normalized) return rows;
  return rows.filter((row) => {
    const values = [FUNDING_SOURCE_LABELS[row.source], row.name ?? "", row.notes ?? ""]
      .join(" ")
      .toLocaleLowerCase("pt-BR");
    return values.includes(normalized);
  });
}

function buildColumns(): ColumnDef<ApiProjectFundingSource>[] {
  return [
    {
      id: "source",
      header: "Fonte",
      accessorFn: (row) => FUNDING_SOURCE_LABELS[row.source],
      cell: ({ row }) => <Badge variant="secondary">{FUNDING_SOURCE_LABELS[row.original.source]}</Badge>,
    },
    {
      id: "name",
      header: "Nome",
      accessorFn: (row) => row.name ?? "",
      cell: ({ row }) => <span className="text-sm text-foreground">{row.original.name || "-"}</span>,
    },
    {
      id: "notes",
      header: "Observações",
      accessorFn: (row) => row.notes ?? "",
      cell: ({ row }) => <TruncatedTextCell text={row.original.notes} />,
    },
  ];
}

export function ProjectFundingSourcesSection({
  projectId,
  readOnly = false,
  onCountChange,
}: ProjectFundingSourcesSectionProps) {
  const { token } = useAuth();
  const { toast } = useToast();
  const { confirm } = useConfirm();

  const [rows, setRows] = React.useState<ApiProjectFundingSource[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [source, setSource] = React.useState<FundingSourceType>("MUNICIPAL");
  const [name, setName] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [searchText, setSearchText] = React.useState("");
  const [domain, setDomain] = React.useState<Domain>(null);
  const [selectedRows, setSelectedRows] = React.useState<ApiProjectFundingSource[]>([]);
  const [bulkDeleting, setBulkDeleting] = React.useState(false);

  const load = React.useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const data = await listProjectFundingSources(token, projectId);
      setRows(data);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [projectId, token]);

  React.useEffect(() => {
    void load();
  }, [load]);

  React.useEffect(() => {
    onCountChange?.(rows.length);
  }, [rows, onCountChange]);

  const columns = React.useMemo(() => buildColumns(), []);

  const filterFields = React.useMemo<SearchFieldDefinition[]>(
    () => [
      { name: "source", label: "Fonte", type: "select", options: FUNDING_SOURCE_OPTIONS },
      { name: "name", label: "Nome", type: "text" },
      { name: "notes", label: "Observações", type: "text" },
    ],
    [],
  );

  const buildSearchRecord = React.useCallback(
    (row: ApiProjectFundingSource) => ({ source: row.source, name: row.name ?? null, notes: row.notes ?? null }),
    [],
  );

  const filteredRows = React.useMemo(() => {
    const matchedByDomain = rows.filter((row) =>
      matchesDomainRecord(buildSearchRecord(row), domain, (record, field) => record[field as keyof typeof record]),
    );
    return filterFundingRows(matchedByDomain, searchText);
  }, [rows, searchText, domain, buildSearchRecord]);

  const handleCreate = async () => {
    if (!token) return;
    setSaving(true);
    try {
      await createProjectFundingSource(token, projectId, {
        source,
        name: name.trim() || null,
        notes: notes.trim() || null,
      });
      toast({ title: "Fonte de financiamento adicionada" });
      setDialogOpen(false);
      setSource("MUNICIPAL");
      setName("");
      setNotes("");
      await load();
    } catch (error) {
      const message =
        error && typeof error === "object" && "message" in error
          ? String((error as { message?: string }).message)
          : "Nao foi possivel adicionar a fonte de financiamento.";
      toast({ title: "Falha ao adicionar", description: message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  // ListView recalcula a selecao (novo array, mesmo conteudo) a cada
  // render e notifica via efeito - updater funcional evita loop infinito
  // (mesma lógica de `action-occurrences-section.tsx`).
  const handleSelectionChange = React.useCallback((nextRows: ApiProjectFundingSource[]) => {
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
      title: "Remover fontes de financiamento selecionadas",
      description: `Remover ${selectedRows.length} fonte(s) de financiamento selecionada(s)? Essa ação não pode ser desfeita.`,
      confirmLabel: "Remover",
      confirmVariant: "destructive",
    });
    if (!confirmed) return;

    setBulkDeleting(true);
    let removed = 0;
    let failed = 0;
    try {
      for (const row of selectedRows) {
        try {
          await deleteProjectFundingSource(token, projectId, row.id);
          removed += 1;
        } catch {
          failed += 1;
        }
      }
      toast({
        title: "Remoção concluída",
        description: [removed ? `Removidas: ${removed}` : null, failed ? `Falharam: ${failed}` : null]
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
    <RelationListHost<ApiProjectFundingSource>
      flushToolbar
      data={filteredRows}
      searchText={searchText}
      onSearchTextChange={setSearchText}
      domain={domain}
      onDomainChange={setDomain}
      searchPlaceholder="Pesquisar fontes de financiamento"
      filteredCount={filteredRows.length}
      filterFields={filterFields}
      buildSearchRecord={buildSearchRecord}
      searchActionId="project.fundingSources"
      columns={columns}
      onAdd={!readOnly ? () => setDialogOpen(true) : undefined}
    >
      {loading ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">Carregando fontes de financiamento...</p>
      ) : filteredRows.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">
          {rows.length === 0
            ? "Nenhuma fonte de financiamento cadastrada. Um projeto pode ter financiamento misto (municipal, estadual, federal e/ou de terceiros) ao mesmo tempo."
            : "Nenhum resultado para a busca/filtro atual."}
        </p>
      ) : (
        <ListView<ApiProjectFundingSource>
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
              {bulkDeleting ? "Removendo..." : "Remover selecionados"}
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
            <DialogTitle>Nova fonte de financiamento</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Fonte</label>
              <Select
                value={source}
                onValueChange={(next) => setSource(next as FundingSourceType)}
                disabled={saving}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FUNDING_SOURCE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">
                Nome do convenio/edital (opcional)
              </label>
              <Input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Ex.: Convenio SMADS 2026"
                disabled={saving}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">
                Observacoes (opcional)
              </label>
              <Textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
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
