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
import { Textarea } from "@/components/ui/textarea";
import type { ApiEixo } from "@/modules/eixos/api";
import { EIXO_AUDIT_FIELD_LABELS, EIXO_STATUS_OPTIONS } from "@/modules/eixos/shared/domain/eixos.constants";
import { DetailSectionField } from "@/web-client/detail/DetailFormSection";
import { StandardDetailMetadataSide } from "@/web-client/detail/StandardDetailMetadataSide";
import {
  buildGroupedAuditFeed,
  resolveAuditActionLabel,
  resolveAuditChangedFieldsSummary,
} from "@/web-client/detail/audit-feed-utils";
import type { DetailShellAuditContext } from "@/web-client/detail/DetailShellEngine";
import type { DetailLayoutConfig } from "@/web-client/registry/types";

const EIXO_DETAIL_INPUT_CLASS =
  "h-10 rounded-none border-0 border-b border-border/70 bg-transparent px-0 text-sm shadow-none focus-visible:border-primary focus-visible:ring-0";
const EIXO_DETAIL_TEXTAREA_CLASS =
  "min-h-[120px] rounded-none border-0 border-b border-border/70 bg-transparent px-0 py-3 text-sm shadow-none resize-none focus-visible:border-primary focus-visible:ring-0";
const EIXO_DETAIL_SECTION_CLASS = "border-y border-border/60 bg-transparent px-0 py-4";

const AUTO_SAVE_EDITING = {
  saveMode: "auto",
  autoSave: {
    trigger: "field-commit",
  },
} as const;

export type EixoDetailDraft = {
  name: string;
  description: string;
  isActive: boolean;
};

export type EixosDetailLayoutContext = DetailShellAuditContext & {
  mode: "create" | "edit";
  readOnly: boolean;
  canAudit: boolean;
  eixo: ApiEixo | null;
  draft: EixoDetailDraft;
  setDraft: React.Dispatch<React.SetStateAction<EixoDetailDraft>>;
  onCommitField: <K extends keyof EixoDetailDraft>(field: K, nextValue?: EixoDetailDraft[K]) => void;
  auditVisibleCount: number;
  onAuditVisibleCountChange: React.Dispatch<React.SetStateAction<number>>;
};

function EixoDetailMain({
  draft,
  setDraft,
  readOnly,
  onCommitField,
}: Pick<EixosDetailLayoutContext, "draft" | "setDraft" | "readOnly" | "onCommitField">) {
  return (
    <div className={EIXO_DETAIL_SECTION_CLASS}>
      <DetailSectionField label="Nome">
        <Input
          value={draft.name}
          onChange={(event) => setDraft((previous) => ({ ...previous, name: event.target.value }))}
          onBlur={() => onCommitField("name")}
          className={EIXO_DETAIL_INPUT_CLASS}
          placeholder="Ex.: Convivência e fortalecimento de vínculos"
          readOnly={readOnly}
        />
      </DetailSectionField>

      <div className="mt-6">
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
            <SelectTrigger className={EIXO_DETAIL_INPUT_CLASS}>
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              {EIXO_STATUS_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </DetailSectionField>
      </div>

      <div className="mt-6">
        <DetailSectionField label="Descrição">
          <Textarea
            value={draft.description}
            onChange={(event) => setDraft((previous) => ({ ...previous, description: event.target.value }))}
            onBlur={() => onCommitField("description")}
            className={EIXO_DETAIL_TEXTAREA_CLASS}
            placeholder="Opcional"
            readOnly={readOnly}
          />
        </DetailSectionField>
      </div>
    </div>
  );
}

function buildEixoHistoryItems(logs: NonNullable<EixosDetailLayoutContext["detailAudit"]>["logs"]) {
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
        group.action === "CREATE" ? "Eixo criado" : group.action === "DELETE" ? "Eixo removido" : "Eixo atualizado",
      description: changedLabel ?? undefined,
      meta: `${resolveAuditActionLabel(group.action)} por ${actorName}`,
      createdAt: group.createdAt,
    };
  });
}

export const eixosDetailLayout: DetailLayoutConfig<EixosDetailLayoutContext> = {
  editing: AUTO_SAVE_EDITING,
  header: {
    title: ({ eixo, draft, mode }) => (mode === "create" ? "Novo eixo" : (eixo?.name ?? draft.name) || "Eixo"),
  },
  mainTab: true,
  main: ({ draft, setDraft, readOnly, onCommitField }) => (
    <EixoDetailMain draft={draft} setDraft={setDraft} readOnly={readOnly} onCommitField={onCommitField} />
  ),
  side: ({ mode, canAudit, readOnly, detailAudit, auditVisibleCount, onAuditVisibleCountChange }) => (
    <StandardDetailMetadataSide
      mode={mode}
      canAudit={canAudit}
      readOnly={readOnly}
      detailAudit={detailAudit}
      auditVisibleCount={auditVisibleCount}
      onAuditVisibleCountChange={onAuditVisibleCountChange}
      history={{
        items: buildEixoHistoryItems(detailAudit?.logs ?? []),
        emptyLabel: mode === "create" ? "O histórico aparece após salvar o eixo." : "Nenhum histórico disponível.",
      }}
      defaultTab="activity"
    />
  ),
  auditSources: {
    primaryEntity: {
      key: "eixo",
      entity: "Eixo",
      model: "audit.logs",
      label: "Eixo",
      fieldLabels: EIXO_AUDIT_FIELD_LABELS,
      resolveEntityId: ({ eixo }) => eixo?.id,
    },
    sort: [{ field: "createdAt", direction: "desc" }],
    pagination: { limit: 120 },
  },
};
