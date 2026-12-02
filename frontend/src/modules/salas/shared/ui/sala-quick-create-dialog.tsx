"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createSala, type ApiSala } from "@/modules/salas/api";

/**
 * Fase 11 (sub-entrega 1, plano Oficinas/Percursos): criação rápida de
 * Sala sem sair do diálogo de agendamento em lote - mesmo molde de
 * `project-action-quick-create-dialog.tsx` (campos mínimos, cria e
 * devolve o registro pro chamador decidir o que fazer, ex. selecionar
 * automaticamente). Não existe hoje um padrão de "criar dentro do
 * Select" no projeto - este é um diálogo simples, disparado por um
 * botão ao lado do seletor.
 */
export function SalaQuickCreateDialog({
  open,
  onOpenChange,
  token,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  token: string;
  onCreated: (sala: ApiSala) => void;
}) {
  const [name, setName] = React.useState("");
  const [capacity, setCapacity] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setName("");
    setCapacity("");
    setError(null);
  }, [open]);

  const handleSubmit = async () => {
    const trimmedName = name.trim();
    if (!trimmedName) return;
    setSaving(true);
    setError(null);
    try {
      const parsedCapacity = capacity.trim() ? Number.parseInt(capacity, 10) : null;
      const created = await createSala(token, {
        name: trimmedName,
        capacity: parsedCapacity && Number.isFinite(parsedCapacity) ? parsedCapacity : null,
      });
      onCreated(created);
      onOpenChange(false);
    } catch (err) {
      const message =
        err && typeof err === "object" && "message" in err
          ? String((err as { message?: string }).message)
          : "Falha ao criar sala.";
      setError(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nova sala</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">Nome</label>
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ex.: Sala 1, Auditório"
              disabled={saving}
              autoFocus
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">Capacidade (opcional)</label>
            <Input
              type="number"
              min={1}
              max={10000}
              value={capacity}
              onChange={(event) => setCapacity(event.target.value)}
              placeholder="Ex.: 30"
              disabled={saving}
            />
          </div>
          {error ? <p className="text-xs text-destructive">{error}</p> : null}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancelar
          </Button>
          <Button onClick={() => void handleSubmit()} disabled={saving || !name.trim()}>
            {saving ? "Criando..." : "Criar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
