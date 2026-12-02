"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { useAuth } from "@/features/auth/auth-context";
import { listEixos, type ApiEixo } from "@/modules/eixos/api";
import {
  createPersonTrilhaMatricula,
  listPersonTrilhas,
  removePersonTrilhaMatricula,
  updatePersonTrilhaMatricula,
  type ApiMatriculaTrilha,
  type ApiTrilhaProgress,
} from "@/modules/people/api";
import { DetailRelationTablePanel } from "@/web-client/detail/DetailRelationTablePanel";

/**
 * Fase 14 (plano Oficinas/Percursos, Trilha): aba "Trilhas" no Detail
 * de Pessoa - sub-recurso leve (MatriculaTrilha), mesmo padrao de
 * health-conditions/educations. Progresso (Nivel atual/proximo) vem
 * pre-calculado do backend (on-read, nunca armazenado) - esta tela so
 * exibe e resume em texto curto, sem recalcular nada aqui. Fase 15
 * (Conquistas): os selos tambem vem prontos do backend (concedidos na
 * hora em que o progresso e lido) - coluna "Selos" so exibe, sem
 * logica de concessao aqui.
 */

function resolveErrorMessage(err: unknown, fallback: string) {
  return err && typeof err === "object" && "message" in err
    ? String((err as { message?: string }).message)
    : fallback;
}

function describeNextNivel(progress: ApiTrilhaProgress): string {
  if (!progress.nextNivel) {
    return progress.currentNivel ? "Trilha concluída" : "Nenhum nível configurado";
  }
  const { nivel, ageOk, requisitos } = progress.nextNivel;
  if (!ageOk) return `${nivel.name} - fora da faixa etária`;
  const unmet = requisitos.find((requisito) => !requisito.met);
  if (!unmet) return nivel.name;
  return `${nivel.name} - nota ≥ ${unmet.minAverageScore} em ${unmet.percursoName}`;
}

function resolveStatusBadge(status: ApiMatriculaTrilha["status"]) {
  return status === "ACTIVE" ? (
    <Badge className="border-transparent bg-emerald-600 text-white">Ativa</Badge>
  ) : (
    <Badge variant="secondary">Encerrada</Badge>
  );
}

function MatricularDialog({
  open,
  onOpenChange,
  token,
  excludeEixoIds,
  saving,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  token: string;
  excludeEixoIds: string[];
  saving: boolean;
  onConfirm: (eixoId: string) => void;
}) {
  const [eixos, setEixos] = React.useState<ApiEixo[]>([]);
  const [eixoId, setEixoId] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setEixoId("");
    setError(null);
    listEixos(token, { isActive: true, all: true })
      .then((response) => setEixos(response.data))
      .catch(() => setEixos([]));
  }, [open, token]);

  const options = eixos.filter((eixo) => !excludeEixoIds.includes(eixo.id));

  return (
    <SectionDialog
      title="Matricular em Trilha"
      open={open}
      onOpenChange={onOpenChange}
      footer={
        <div className="flex flex-col gap-2">
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={saving}
              onClick={() => {
                if (!eixoId) {
                  setError("Selecione um Eixo.");
                  return;
                }
                setError(null);
                onConfirm(eixoId);
              }}
            >
              {saving ? "Salvando..." : "Matricular"}
            </Button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-1.5">
        <Label>Eixo</Label>
        <Select value={eixoId} onValueChange={setEixoId}>
          <SelectTrigger>
            <SelectValue placeholder="Selecione um Eixo" />
          </SelectTrigger>
          <SelectContent>
            {options.map((eixo) => (
              <SelectItem key={eixo.id} value={eixo.id}>
                {eixo.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {options.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Nenhum Eixo disponível (ou a pessoa já está matriculada em todos).
          </p>
        ) : null}
      </div>
    </SectionDialog>
  );
}

export function TrilhasPanel({ personId }: { personId: string }) {
  const { token } = useAuth();
  const { toast } = useToast();
  const { confirm } = useConfirm();
  const [rows, setRows] = React.useState<ApiMatriculaTrilha[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [matricularOpen, setMatricularOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const load = React.useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const data = await listPersonTrilhas(token, personId);
      setRows(data);
    } catch (err) {
      setRows([]);
      setError(resolveErrorMessage(err, "Falha ao carregar trilhas."));
    } finally {
      setLoading(false);
    }
  }, [token, personId]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const handleMatricular = React.useCallback(
    async (eixoId: string) => {
      if (!token) return;
      setSaving(true);
      try {
        await createPersonTrilhaMatricula(token, personId, { eixoId });
        toast({ title: "Matrícula criada" });
        setMatricularOpen(false);
        await load();
      } catch (err) {
        toast({
          variant: "destructive",
          title: "Erro",
          description: resolveErrorMessage(err, "Falha ao matricular."),
        });
      } finally {
        setSaving(false);
      }
    },
    [token, personId, toast, load],
  );

  const handleEncerrar = React.useCallback(
    async (matricula: ApiMatriculaTrilha) => {
      if (!token) return;
      const confirmed = await confirm({
        title: "Encerrar matrícula",
        description: `Encerrar a matrícula na Trilha "${matricula.eixo.name}"? O histórico continua disponível.`,
        confirmLabel: "Encerrar",
        confirmVariant: "destructive",
      });
      if (!confirmed) return;
      try {
        await updatePersonTrilhaMatricula(token, personId, matricula.id, { status: "ENDED" });
        await load();
      } catch (err) {
        toast({
          variant: "destructive",
          title: "Erro",
          description: resolveErrorMessage(err, "Falha ao encerrar matrícula."),
        });
      }
    },
    [token, personId, confirm, toast, load],
  );

  const handleRemover = React.useCallback(
    async (matricula: ApiMatriculaTrilha) => {
      if (!token) return;
      const confirmed = await confirm({
        title: "Remover matrícula",
        description: `Remover a matrícula na Trilha "${matricula.eixo.name}"? Use isso só para corrigir uma matrícula feita por engano.`,
        confirmLabel: "Remover",
        confirmVariant: "destructive",
      });
      if (!confirmed) return;
      try {
        await removePersonTrilhaMatricula(token, personId, matricula.id);
        await load();
      } catch (err) {
        toast({
          variant: "destructive",
          title: "Erro",
          description: resolveErrorMessage(err, "Falha ao remover matrícula."),
        });
      }
    },
    [token, personId, confirm, toast, load],
  );

  const columns = React.useMemo<ColumnDef<ApiMatriculaTrilha, unknown>[]>(
    () => [
      {
        id: "eixo",
        header: "Eixo",
        accessorFn: (row) => row.eixo.name,
        cell: ({ row }) => <span className="font-medium">{row.original.eixo.name}</span>,
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => resolveStatusBadge(row.original.status),
      },
      {
        id: "currentNivel",
        header: "Nível atual",
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground">
            {row.original.progress.currentNivel?.name ?? "Nenhum ainda"}
          </span>
        ),
      },
      {
        id: "nextNivel",
        header: "Próximo nível",
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground">{describeNextNivel(row.original.progress)}</span>
        ),
      },
      {
        id: "conquistas",
        header: "Selos",
        cell: ({ row }) => {
          const conquistas = row.original.progress.conquistas;
          if (conquistas.length === 0) {
            return <span className="text-sm text-muted-foreground">-</span>;
          }
          return (
            <div className="flex flex-wrap gap-1">
              {conquistas.map((conquista) => (
                <Badge key={conquista.nivelId} variant="outline" title={`Concedido em ${new Date(conquista.grantedAt).toLocaleDateString("pt-BR")}`}>
                  {conquista.nivelName}
                </Badge>
              ))}
            </div>
          );
        },
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => (
          <div className="flex justify-end gap-1">
            {row.original.status === "ACTIVE" ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-8 rounded-none border-b border-border/60 px-1"
                onClick={(event) => {
                  event.stopPropagation();
                  void handleEncerrar(row.original);
                }}
              >
                Encerrar
              </Button>
            ) : null}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-8 rounded-none border-b border-border/60 px-1"
              onClick={(event) => {
                event.stopPropagation();
                void handleRemover(row.original);
              }}
            >
              Remover
            </Button>
          </div>
        ),
      },
    ],
    [handleEncerrar, handleRemover],
  );

  return (
    <>
      <DetailRelationTablePanel<ApiMatriculaTrilha>
        data={rows}
        columns={columns}
        getRowId={(row) => row.id}
        searchPlaceholder="Pesquisar trilhas"
        filterRow={(row, query) => row.eixo.name.toLowerCase().includes(query)}
        onAdd={() => setMatricularOpen(true)}
        loading={loading}
        error={error}
        emptyMessage="Nenhuma matrícula em Trilha ainda."
        tableInitialColumnPinning={{ left: ["eixo"], right: ["actions"] }}
      />
      <MatricularDialog
        open={matricularOpen}
        onOpenChange={setMatricularOpen}
        token={token ?? ""}
        excludeEixoIds={rows.filter((row) => row.status === "ACTIVE").map((row) => row.eixoId)}
        saving={saving}
        onConfirm={(eixoId) => void handleMatricular(eixoId)}
      />
    </>
  );
}
