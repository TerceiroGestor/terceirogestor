"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";
import { getTenantSlugFromPath } from "@/lib/tenant-path";
import {
  listMeetingAttendances,
  upsertMeetingAttendances,
  type AttendanceStatus,
  type MeetingAttendancesListItem,
} from "@/modules/actions/api";
import { PersonIdentityAvatarTrigger } from "@/modules/people/shared/ui/person-identity-card";
import { ListView } from "@/web-client/views/ListView";

/**
 * Presença de um único Encontro, na tela de Detail. Fase 3 do plano de
 * Oficinas/Percursos (2026-11-29): checkbox (marcado = presente) +
 * "selecionar todos" no cabeçalho, em vez do Select de 3 opções antigo.
 * A avaliação (nota 1-5 + observação) saiu desta tela de propósito -
 * volta como aba própria quando a avaliação por Percurso existir (Fase 7
 * do mesmo plano); os campos continuam no banco/API, só não são mais
 * editados aqui.
 */
type AttendanceDraftRow = {
  present: boolean;
  notes: string;
};

function resolveAttendanceStatus(
  effective: Pick<AttendanceDraftRow, "present" | "notes">,
): AttendanceStatus {
  if (effective.present) return "PRESENT";
  // Desmarcado sem justificativa = falta simples; com justificativa
  // preenchida = falta justificada - reaproveita o EXCUSED que já existe,
  // sem precisar de um status novo no banco.
  return effective.notes.trim() ? "EXCUSED" : "ABSENT";
}

function resolveErrorMessage(err: unknown, fallback: string) {
  return err && typeof err === "object" && "message" in err
    ? String((err as { message?: string }).message)
    : fallback;
}

/**
 * Campo de justificativa isolado num componente próprio, com estado local
 * (nao controlado pelo `drafts` do pai a cada tecla). Commit só no blur -
 * pedido explícito do usuário ("autosave deve ser feito ao sair do
 * texto") e, de quebra, resolve o bug de perder foco a cada letra: como
 * digitar não dispara `setDrafts` no componente pai, a tabela não
 * recalcula `columns` (que depende de `drafts`) nem remonta a célula no
 * meio da digitação.
 */
function JustificationInput({
  value,
  disabled,
  onCommit,
}: {
  value: string;
  disabled: boolean;
  onCommit: (value: string) => void;
}) {
  const [draftValue, setDraftValue] = React.useState(value);

  React.useEffect(() => {
    setDraftValue(value);
  }, [value]);

  return (
    <Input
      value={draftValue}
      onChange={(event) => setDraftValue(event.target.value)}
      onBlur={() => {
        if (draftValue !== value) onCommit(draftValue);
      }}
      disabled={disabled}
      placeholder="Motivo da falta (opcional)"
      className="h-8 text-xs"
    />
  );
}

export function MeetingParticipantsSection({
  token,
  projectId,
  actionId,
  occurrenceId,
  canUpdate,
  onCountChange,
}: {
  token: string;
  projectId: string;
  actionId: string;
  occurrenceId: string;
  canUpdate: boolean;
  onCountChange?: (count: number) => void;
}) {
  const { toast } = useToast();
  const pathname = usePathname();
  const tenantSlug = getTenantSlugFromPath(pathname);

  const [rows, setRows] = React.useState<MeetingAttendancesListItem[]>([]);
  const [drafts, setDrafts] = React.useState<Record<string, AttendanceDraftRow>>({});
  const [loading, setLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const response = await listMeetingAttendances(token, projectId, actionId, occurrenceId, {
        limit: 200,
      });
      setRows(response.data);
      setDrafts({});
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [token, projectId, actionId, occurrenceId]);

  React.useEffect(() => {
    void load();
  }, [load]);

  React.useEffect(() => {
    onCountChange?.(rows.length);
  }, [rows, onCountChange]);

  const getEffective = React.useCallback(
    (row: MeetingAttendancesListItem): AttendanceDraftRow =>
      drafts[row.enrollment.id] ?? {
        present: (row.attendance?.status ?? "PRESENT") === "PRESENT",
        notes: row.attendance?.notes ?? "",
      },
    [drafts],
  );

  const updateDraft = React.useCallback(
    (row: MeetingAttendancesListItem, patch: Partial<AttendanceDraftRow>) => {
      setDrafts((previous) => ({
        ...previous,
        [row.enrollment.id]: { ...getEffective(row), ...patch },
      }));
    },
    [getEffective],
  );

  const handleToggleAll = React.useCallback(
    (present: boolean) => {
      setDrafts(() => {
        const next: Record<string, AttendanceDraftRow> = {};
        for (const row of rows) {
          next[row.enrollment.id] = { present, notes: getEffective(row).notes };
        }
        return next;
      });
    },
    [rows, getEffective],
  );

  const headerCheckedState = React.useMemo<boolean | "indeterminate">(() => {
    if (rows.length === 0) return false;
    const presentCount = rows.filter((row) => getEffective(row).present).length;
    if (presentCount === rows.length) return true;
    if (presentCount === 0) return false;
    return "indeterminate";
  }, [rows, getEffective]);

  const handleSave = React.useCallback(async () => {
    const entries = Object.entries(drafts);
    if (!entries.length) return;
    setSaving(true);
    try {
      const items = entries.map(([enrollmentId, draft]) => ({
        enrollmentId,
        status: resolveAttendanceStatus(draft),
        notes: draft.notes.trim() ? draft.notes.trim() : null,
      }));
      const result = await upsertMeetingAttendances(token, projectId, actionId, occurrenceId, items);
      toast({
        title: "Presença salva",
        description: `${result.created + result.updated} registro(s) atualizado(s).`,
      });
      await load();
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Erro",
        description: resolveErrorMessage(err, "Falha ao salvar presença."),
      });
    } finally {
      setSaving(false);
    }
  }, [drafts, token, projectId, actionId, occurrenceId, toast, load]);

  const columns = React.useMemo<ColumnDef<MeetingAttendancesListItem>[]>(
    () => [
      {
        id: "person",
        header: "Participante",
        accessorFn: (row) => row.enrollment.person.fullName,
        cell: ({ row }) => {
          const changed = Boolean(drafts[row.original.enrollment.id]);
          return (
            <div className="flex items-center gap-3">
              <PersonIdentityAvatarTrigger
                personId={row.original.enrollment.person.id}
                tenantSlug={tenantSlug}
                fullName={row.original.enrollment.person.fullName}
                birthDate={row.original.enrollment.person.birthDate ?? null}
                avatarUrl={row.original.enrollment.person.avatarUrl}
              />
              <span className="font-medium">
                {row.original.enrollment.person.fullName}
              </span>
              {changed ? <span className="size-1.5 rounded-full bg-primary" /> : null}
            </div>
          );
        },
      },
      {
        id: "present",
        header: () => (
          <div className="flex items-center gap-2">
            <Checkbox
              checked={headerCheckedState}
              onCheckedChange={(checked) => handleToggleAll(checked === true)}
              disabled={!canUpdate || saving || rows.length === 0}
              aria-label="Marcar todos como presentes"
            />
            <span>Presença</span>
          </div>
        ),
        accessorFn: (row) => getEffective(row).present,
        cell: ({ row }) => {
          const effective = getEffective(row.original);
          return (
            <Checkbox
              checked={effective.present}
              onCheckedChange={(checked) =>
                updateDraft(row.original, { present: checked === true })
              }
              disabled={!canUpdate || saving}
              aria-label={effective.present ? "Presente" : "Ausente"}
            />
          );
        },
      },
      {
        id: "notes",
        header: "Justificativa (se ausente)",
        accessorFn: (row) => getEffective(row).notes,
        cell: ({ row }) => {
          const effective = getEffective(row.original);
          if (effective.present) {
            return <span className="text-xs text-muted-foreground">—</span>;
          }
          return (
            <JustificationInput
              key={row.original.enrollment.id}
              value={effective.notes}
              disabled={!canUpdate || saving}
              onCommit={(nextValue) => updateDraft(row.original, { notes: nextValue })}
            />
          );
        },
      },
    ],
    [
      canUpdate,
      drafts,
      getEffective,
      handleToggleAll,
      headerCheckedState,
      rows.length,
      saving,
      tenantSlug,
      updateDraft,
    ],
  );

  const changedCount = Object.keys(drafts).length;

  return (
    <div className="flex flex-col gap-3">
      {loading ? (
        <p className="text-xs text-muted-foreground">Carregando...</p>
      ) : rows.length === 0 ? (
        <p className="px-1 py-6 text-sm text-muted-foreground">
          Nenhum participante elegível pra este Encontro (confira os Grupos vinculados).
        </p>
      ) : (
        <ListView<MeetingAttendancesListItem>
          data={rows}
          columns={columns}
          getRowId={(row) => row.enrollment.id}
          showColumnVisibilityButton={false}
          bordered={false}
        />
      )}

      {canUpdate && rows.length > 0 ? (
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">
            {changedCount > 0 ? `${changedCount} alteração(ões) não salva(s)` : "Tudo salvo."}
          </span>
          <Button type="button" size="sm" disabled={saving || changedCount === 0} onClick={() => void handleSave()}>
            {saving ? "Salvando..." : "Salvar presença"}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
