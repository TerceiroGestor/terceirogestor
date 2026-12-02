"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
import {
  previewMeetingBatchUpdate,
  updateMeetingBatch,
  type ApiMeeting,
  type PreviewMeetingBatchUpdateResponse,
} from "@/modules/actions/api";
import { type ApiSala } from "@/modules/salas/api";
import { SalaQuickCreateDialog } from "@/modules/salas/shared/ui/sala-quick-create-dialog";

/**
 * Fase 11 (sub-entrega 2, plano Oficinas/Percursos): aba "Série" no
 * Detail do Encontro - visível só quando `meeting.recurrenceBatchId`
 * existe. J2-05 (cancelar + recriar): 2 ações separadas por decisão do
 * usuário - "Cancelar a partir desta data" aqui, reaproveita
 * `updateActionOccurrenceBatch` sem mudar o caminho antigo; a nova
 * série se cria de novo em "Agendar encontros" (sub-entrega 1), fora
 * desta tela. J2-03 (editar série): `EditSeriesDialog` abaixo.
 */

const NONE_VALUE = "__none__";

function resolveErrorMessage(err: unknown, fallback: string) {
  return err && typeof err === "object" && "message" in err
    ? String((err as { message?: string }).message)
    : fallback;
}

function formatDateWithWeekday(value: string) {
  const date = new Date(value);
  const weekday = date.toLocaleDateString("pt-BR", { timeZone: "UTC", weekday: "short" });
  const dateOnly = date.toLocaleDateString("pt-BR", { timeZone: "UTC" });
  return `${dateOnly} (${weekday})`;
}

function EditSeriesDialog({
  open,
  onOpenChange,
  token,
  projectId,
  actionId,
  recurrenceBatchId,
  fromDate,
  salas,
  onSalaCreated,
  onCompleted,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  token: string;
  projectId: string;
  actionId: string;
  recurrenceBatchId: string;
  fromDate: string;
  salas: ApiSala[];
  onSalaCreated: (sala: ApiSala) => void;
  onCompleted: () => void;
}) {
  const { toast } = useToast();
  const [step, setStep] = React.useState<"form" | "preview">("form");
  const [startTime, setStartTime] = React.useState("");
  const [endTime, setEndTime] = React.useState("");
  const [salaId, setSalaId] = React.useState("");
  const [salaQuickCreateOpen, setSalaQuickCreateOpen] = React.useState(false);
  const [preview, setPreview] = React.useState<PreviewMeetingBatchUpdateResponse | null>(null);
  const [loadingPreview, setLoadingPreview] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setStep("form");
    setStartTime("");
    setEndTime("");
    setSalaId("");
    setPreview(null);
    setError(null);
  }, [open]);

  const handlePreview = async () => {
    if (!startTime) {
      setError("Informe o horário de início.");
      return;
    }
    setLoadingPreview(true);
    setError(null);
    try {
      const result = await previewMeetingBatchUpdate(token, projectId, actionId, recurrenceBatchId, {
        fromDate,
        startTime,
        endTime: endTime || null,
        salaId: salaId || null,
      });
      setPreview(result);
      setStep("preview");
    } catch (err) {
      setError(resolveErrorMessage(err, "Falha ao calcular o impacto da mudança."));
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleConfirm = async () => {
    setSaving(true);
    setError(null);
    try {
      const result = await updateMeetingBatch(token, projectId, actionId, recurrenceBatchId, {
        fromDate,
        startTime,
        endTime: endTime || null,
        salaId: salaId || null,
      });
      const parts = [`${result.updated} encontro(s) atualizado(s).`];
      if (result.skippedMeetings?.length) {
        parts.push(`${result.skippedMeetings.length} pulado(s) (já realizados, com registro ou conflito).`);
      }
      toast({ title: "Série atualizada", description: parts.join(" ") });
      if (result.scheduleWarnings?.length) {
        toast({ title: "Aviso de agenda", description: result.scheduleWarnings.join(" ") });
      }
      onCompleted();
      onOpenChange(false);
    } catch (err) {
      setError(resolveErrorMessage(err, "Falha ao atualizar a série."));
    } finally {
      setSaving(false);
    }
  };

  const changed = preview?.changed ?? [];
  const blockedCount = changed.filter((item) => item.blocked).length;
  const willUpdateCount = changed.length - blockedCount;

  const errorBanner = error ? (
    <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
      {error}
    </div>
  ) : null;

  return (
    <>
      <SectionDialog
        open={open}
        onOpenChange={onOpenChange}
        title="Editar série"
        description={
          step === "form"
            ? "Muda horário/sala dos Encontros futuros desta série, a partir desta data."
            : "Revise o impacto antes de confirmar."
        }
        contentClassName="max-w-[560px]"
        footer={
          step === "form" ? (
            <div className="flex flex-col gap-3">
              {errorBanner}
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                  Cancelar
                </Button>
                <Button type="button" disabled={loadingPreview} onClick={() => void handlePreview()}>
                  {loadingPreview ? "Calculando..." : "Ver impacto"}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {errorBanner}
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={() => setStep("form")}>
                  Voltar
                </Button>
                <Button
                  type="button"
                  disabled={saving || willUpdateCount === 0}
                  onClick={() => void handleConfirm()}
                >
                  {saving ? "Confirmando..." : `Confirmar (${willUpdateCount})`}
                </Button>
              </div>
            </div>
          )
        }
      >
        {step === "form" ? (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label>Início</Label>
                <Input type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} />
              </div>
              <div className="flex flex-col gap-2">
                <Label>Término (opcional)</Label>
                <Input type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} />
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <Label>Sala</Label>
              <div className="flex items-center gap-2">
                <Select
                  value={salaId || NONE_VALUE}
                  onValueChange={(next) => setSalaId(next === NONE_VALUE ? "" : next)}
                >
                  <SelectTrigger className="flex-1">
                    <SelectValue placeholder="Sem sala vinculada" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE_VALUE}>Sem sala vinculada</SelectItem>
                    {salas.map((sala) => (
                      <SelectItem key={sala.id} value={sala.id}>
                        {sala.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  className="shrink-0"
                  onClick={() => setSalaQuickCreateOpen(true)}
                  aria-label="Nova sala"
                >
                  <Plus className="size-4" />
                </Button>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Afeta os Encontros desta série a partir de {formatDateWithWeekday(fromDate)} - os já
              realizados ou com registro não mudam.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-muted-foreground">
              {willUpdateCount} de {changed.length} encontro(s) serão atualizados.
              {preview?.skippedMeetings.length
                ? ` ${preview.skippedMeetings.length} fora da série não entram (já realizados, com registro ou conflito entre si).`
                : ""}
            </p>
            <div className="flex max-h-[320px] flex-col gap-1 overflow-y-auto rounded-md border border-border/60 p-2">
              {changed.map((item) => (
                <div key={item.meetingId} className="flex items-center gap-2 rounded px-1 py-1 text-sm">
                  <span>{formatDateWithWeekday(item.date)}</span>
                  {item.blocked ? (
                    <Badge variant="destructive" title={item.blocked}>
                      Conflito - será pulado
                    </Badge>
                  ) : item.warnings.length ? (
                    <Badge variant="secondary" title={item.warnings.join(" ")}>
                      Aviso
                    </Badge>
                  ) : null}
                </div>
              ))}
              {preview?.skippedMeetings.map((item) => (
                <div
                  key={item.meetingId}
                  className="flex items-center gap-2 rounded px-1 py-1 text-sm text-muted-foreground"
                >
                  <span className="line-through">{formatDateWithWeekday(item.date)}</span>
                  <span className="text-xs">{item.reason}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </SectionDialog>
      <SalaQuickCreateDialog
        open={salaQuickCreateOpen}
        onOpenChange={setSalaQuickCreateOpen}
        token={token}
        onCreated={(sala) => {
          onSalaCreated(sala);
          setSalaId(sala.id);
        }}
      />
    </>
  );
}

export function MeetingSeriesSection({
  token,
  projectId,
  actionId,
  meeting,
  readOnly,
  salas,
  onSalaCreated,
  onReload,
}: {
  token: string;
  projectId: string;
  actionId: string;
  meeting: ApiMeeting;
  readOnly: boolean;
  salas: ApiSala[];
  onSalaCreated: (sala: ApiSala) => void;
  onReload: () => void;
}) {
  const { toast } = useToast();
  const { confirm } = useConfirm();
  const [editOpen, setEditOpen] = React.useState(false);
  const [cancelling, setCancelling] = React.useState(false);

  const recurrenceBatchId = meeting.recurrenceBatchId;
  if (!recurrenceBatchId) return null;

  const handleCancelFromHere = async () => {
    const confirmed = await confirm({
      title: "Cancelar a partir desta data",
      description: `Cancela este Encontro e todos os seguintes desta série, a partir de ${formatDateWithWeekday(meeting.scheduledDate)}. Encontros já realizados ou com registro continuam no histórico, só mudam de status.`,
      confirmLabel: "Cancelar",
      confirmVariant: "destructive",
    });
    if (!confirmed) return;
    setCancelling(true);
    try {
      const result = await updateMeetingBatch(token, projectId, actionId, recurrenceBatchId, {
        status: "CANCELED",
        fromDate: meeting.scheduledDate,
      });
      toast({ title: "Série cancelada", description: `${result.updated} encontro(s) cancelado(s).` });
      onReload();
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Erro",
        description: resolveErrorMessage(err, "Falha ao cancelar a série."),
      });
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 px-1 py-4">
      <p className="text-sm text-muted-foreground">Este Encontro faz parte de uma série.</p>
      {!readOnly ? (
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => setEditOpen(true)}>
            Editar série a partir desta data
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={cancelling}
            onClick={() => void handleCancelFromHere()}
          >
            {cancelling ? "Cancelando..." : "Cancelar a partir desta data"}
          </Button>
        </div>
      ) : null}
      <p className="text-xs text-muted-foreground">
        Pra criar uma nova série em outro horário depois de cancelar, use &quot;Agendar
        encontros&quot; na lista de Encontros da Oficina.
      </p>
      <EditSeriesDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        token={token}
        projectId={projectId}
        actionId={actionId}
        recurrenceBatchId={recurrenceBatchId}
        fromDate={meeting.scheduledDate}
        salas={salas}
        onSalaCreated={onSalaCreated}
        onCompleted={onReload}
      />
    </div>
  );
}
