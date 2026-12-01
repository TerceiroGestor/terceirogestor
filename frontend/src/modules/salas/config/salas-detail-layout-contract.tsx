"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ApiSala } from "@/modules/salas/api";
import { SALA_AUDIT_FIELD_LABELS, SALA_STATUS_OPTIONS } from "@/modules/salas/shared/domain/salas.constants";
import { SalaOccupancySection } from "@/modules/salas/features/detail/ui/sala-occupancy-section";
import { DetailSectionField } from "@/web-client/detail/DetailFormSection";
import { StandardDetailMetadataSide } from "@/web-client/detail/StandardDetailMetadataSide";
import {
  buildGroupedAuditFeed,
  resolveAuditActionLabel,
  resolveAuditChangedFieldsSummary,
} from "@/web-client/detail/audit-feed-utils";
import type { DetailShellAuditContext } from "@/web-client/detail/DetailShellEngine";
import type { DetailLayoutConfig } from "@/web-client/registry/types";

const SALA_DETAIL_INPUT_CLASS =
  "h-10 rounded-none border-0 border-b border-border/70 bg-transparent px-0 text-sm shadow-none focus-visible:border-primary focus-visible:ring-0";
const SALA_DETAIL_SECTION_CLASS = "border-y border-border/60 bg-transparent px-0 py-4";

const AUTO_SAVE_EDITING = {
  saveMode: "auto",
  autoSave: {
    trigger: "field-commit",
  },
} as const;

export type SalaDetailDraft = {
  name: string;
  capacity: string;
  isActive: boolean;
};

export type SalasDetailLayoutContext = DetailShellAuditContext & {
  mode: "create" | "edit";
  readOnly: boolean;
  canAudit: boolean;
  token: string;
  sala: ApiSala | null;
  draft: SalaDetailDraft;
  setDraft: React.Dispatch<React.SetStateAction<SalaDetailDraft>>;
  onCommitField: <K extends keyof SalaDetailDraft>(field: K, nextValue?: SalaDetailDraft[K]) => void;
  auditVisibleCount: number;
  onAuditVisibleCountChange: React.Dispatch<React.SetStateAction<number>>;
};

function SalaDetailMain({
  draft,
  setDraft,
  readOnly,
  onCommitField,
}: Pick<SalasDetailLayoutContext, "draft" | "setDraft" | "readOnly" | "onCommitField">) {
  return (
    <div className={SALA_DETAIL_SECTION_CLASS}>
      <DetailSectionField label="Nome">
        <Input
          value={draft.name}
          onChange={(event) => setDraft((previous) => ({ ...previous, name: event.target.value }))}
          onBlur={() => onCommitField("name")}
          className={SALA_DETAIL_INPUT_CLASS}
          placeholder="Ex.: Sala 1, Auditório, Quadra"
          readOnly={readOnly}
        />
      </DetailSectionField>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <DetailSectionField label="Capacidade (opcional)">
          <Input
            type="number"
            min={1}
            max={10000}
            value={draft.capacity}
            onChange={(event) => setDraft((previous) => ({ ...previous, capacity: event.target.value }))}
            onBlur={() => onCommitField("capacity")}
            className={SALA_DETAIL_INPUT_CLASS}
            placeholder="Ex.: 30"
            readOnly={readOnly}
          />
        </DetailSectionField>

        <DetailSectionField label="Status">
          <Select
            value={draft.isActive ? "active" : "inactive"}
            onValueChange={(value) => {
              const nextValue = value === "active";
              setDraft((previous) => ({ ...previous, isActive: nextValue }));
              onCommitField("isActive", nextValue);
            }}
            disabled={readOnly}
          >
            <SelectTrigger className={SALA_DETAIL_INPUT_CLASS}>
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              {SALA_STATUS_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </DetailSectionField>
      </div>
    </div>
  );
}

function buildSalaHistoryItems(logs: NonNullable<SalasDetailLayoutContext["detailAudit"]>["logs"]) {
  return buildGroupedAuditFeed(logs).map((group) => {
    const actorName = group.logs[0]?.user?.name?.trim() || group.logs[0]?.user?.email?.trim() || "Sistema";
    const changedFields = resolveAuditChangedFieldsSummary(group.rows, 3);
    const changedLabel = changedFields.labels.length
      ? changedFields.hiddenCount > 0
        ? `${changedFields.labels.join(", ")} e +${changedFields.hiddenCount}`
        : changedFields.labels.join(", ")
      : null;

    return {
      id: group.id,
      title:
        group.action === "CREATE" ? "Sala criada" : group.action === "DELETE" ? "Sala removida" : "Sala atualizada",
      description: changedLabel ?? undefined,
      meta: `${resolveAuditActionLabel(group.action)} por ${actorName}`,
      createdAt: group.createdAt,
    };
  });
}

export const salasDetailLayout: DetailLayoutConfig<SalasDetailLayoutContext> = {
  editing: AUTO_SAVE_EDITING,
  header: {
    title: ({ sala, draft, mode }) => (mode === "create" ? "Nova sala" : (sala?.name ?? draft.name) || "Sala"),
  },
  mainTab: { key: "details", label: "Detalhes" },
  main: ({ draft, setDraft, readOnly, onCommitField }) => (
    <SalaDetailMain draft={draft} setDraft={setDraft} readOnly={readOnly} onCommitField={onCommitField} />
  ),
  tabTemplates: [
    {
      key: "occupancy",
      label: "Ocupação",
      visible: ({ mode }) => mode === "edit",
      content: ({ token, sala }) => (sala ? <SalaOccupancySection token={token} salaId={sala.id} /> : null),
      emptyLabel: "Salve a sala para ver os Encontros agendados.",
    },
  ],
  side: ({ mode, canAudit, readOnly, detailAudit, auditVisibleCount, onAuditVisibleCountChange }) => (
    <StandardDetailMetadataSide
      mode={mode}
      canAudit={canAudit}
      readOnly={readOnly}
      detailAudit={detailAudit}
      auditVisibleCount={auditVisibleCount}
      onAuditVisibleCountChange={onAuditVisibleCountChange}
      history={{
        items: buildSalaHistoryItems(detailAudit?.logs ?? []),
        emptyLabel: mode === "create" ? "O histórico aparece após salvar a sala." : "Nenhum histórico disponível.",
      }}
      defaultTab="activity"
    />
  ),
  auditSources: {
    primaryEntity: {
      key: "sala",
      entity: "Sala",
      model: "audit.logs",
      label: "Sala",
      fieldLabels: SALA_AUDIT_FIELD_LABELS,
      resolveEntityId: ({ sala }) => sala?.id,
    },
    sort: [{ field: "createdAt", direction: "desc" }],
    pagination: { limit: 120 },
  },
};
