"use client";

import * as React from "react";
import { CalendarRange, Plus, Trash2 } from "lucide-react";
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
import {
  createProjectEtapa,
  deleteProjectEtapa,
  listProjectEtapas,
  type ApiEtapa,
} from "@/modules/projects/api";

function formatDateOnly(value: string | null) {
  if (!value) return null;
  return value.slice(0, 10).split("-").reverse().join("/");
}

type ProjectEtapasSectionProps = {
  projectId: string;
  readOnly?: boolean;
  onCountChange?: (count: number) => void;
};

/**
 * Fase 8 (plano Oficinas/Percursos): bloco de calendario do Projeto, so
 * o "quando" - mesmo padrao autocontido de ProjectGoalsSection (fetch
 * proprio via useAuth, sem acoplar ao engine de abas).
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

  const handleDelete = async (etapa: ApiEtapa) => {
    if (!token) return;
    const confirmed = await confirm({
      title: "Excluir etapa",
      description: `Remover a etapa "${etapa.name}"? Essa acao nao pode ser desfeita.`,
      confirmLabel: "Excluir",
      confirmVariant: "destructive",
    });
    if (!confirmed) return;
    try {
      await deleteProjectEtapa(token, projectId, etapa.id);
      toast({ title: "Etapa removida" });
      await load();
    } catch (error) {
      const message =
        error && typeof error === "object" && "message" in error
          ? String((error as { message?: string }).message)
          : "Nao foi possivel remover a etapa.";
      toast({ title: "Falha ao remover", description: message, variant: "destructive" });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Blocos de calendário deste projeto. Oficinas podem ser vinculadas a
          uma etapa para organizar o período em que ocorrem.
        </p>
        {!readOnly ? (
          <Button size="sm" onClick={() => setDialogOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Nova etapa
          </Button>
        ) : null}
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Carregando...</p>
      ) : etapas.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma etapa cadastrada.</p>
      ) : (
        <ul className="divide-y divide-border/60 rounded-md border border-border/60">
          {etapas.map((etapa) => {
            const from = formatDateOnly(etapa.startsAt);
            const to = formatDateOnly(etapa.endsAt);
            return (
              <li key={etapa.id} className="flex items-start justify-between gap-3 p-3">
                <div className="flex items-start gap-2">
                  <CalendarRange className="mt-0.5 h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium">{etapa.name}</p>
                    {from || to ? (
                      <p className="text-sm text-muted-foreground">
                        {from ?? "?"} - {to ?? "?"}
                      </p>
                    ) : null}
                  </div>
                </div>
                {!readOnly ? (
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => void handleDelete(etapa)}
                    aria-label="Excluir etapa"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ul>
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
    </div>
  );
}
