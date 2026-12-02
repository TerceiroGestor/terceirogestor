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
import { useAuth } from "@/features/auth/auth-context";
import { listEixos, type ApiEixo } from "@/modules/eixos/api";
import type { ApiNivel } from "@/modules/trilhas/api";
import { NIVEL_AUDIT_FIELD_LABELS, NIVEL_STATUS_OPTIONS } from "@/modules/trilhas/shared/domain/trilhas.constants";
import { NivelRequisitosSection } from "@/modules/trilhas/features/detail/ui/nivel-requisitos-section";
import { DetailSectionField } from "@/web-client/detail/DetailFormSection";
import { StandardDetailMetadataSide } from "@/web-client/detail/StandardDetailMetadataSide";
import {
  buildGroupedAuditFeed,
  resolveAuditActionLabel,
  resolveAuditChangedFieldsSummary,
} from "@/web-client/detail/audit-feed-utils";
import type { DetailShellAuditContext } from "@/web-client/detail/DetailShellEngine";
import type { DetailLayoutConfig } from "@/web-client/registry/types";

const NIVEL_DETAIL_INPUT_CLASS =
  "h-10 rounded-none border-0 border-b border-border/70 bg-transparent px-0 text-sm shadow-none focus-visible:border-primary focus-visible:ring-0";
const NIVEL_DETAIL_TEXTAREA_CLASS =
  "min-h-[120px] rounded-none border-0 border-b border-border/70 bg-transparent px-0 py-3 text-sm shadow-none resize-none focus-visible:border-primary focus-visible:ring-0";
const NIVEL_DETAIL_SECTION_CLASS = "border-y border-border/60 bg-transparent px-0 py-4";

const AUTO_SAVE_EDITING = {
  saveMode: "auto",
  autoSave: {
    trigger: "field-commit",
  },
} as const;

export type NivelDetailDraft = {
  eixoId: string;
  name: string;
  description: string;
  order: string;
  ageMin: string;
  ageMax: string;
  isActive: boolean;
};

export type NivelDetailLayoutContext = DetailShellAuditContext & {
  mode: "create" | "edit";
  readOnly: boolean;
  canAudit: boolean;
  token: string;
  nivel: ApiNivel | null;
  draft: NivelDetailDraft;
  setDraft: React.Dispatch<React.SetStateAction<NivelDetailDraft>>;
  onCommitField: <K extends keyof NivelDetailDraft>(field: K, nextValue?: NivelDetailDraft[K]) => void;
  auditVisibleCount: number;
  onAuditVisibleCountChange: React.Dispatch<React.SetStateAction<number>>;
};

function NivelDetailMain({
  draft,
  setDraft,
  readOnly,
  onCommitField,
}: Pick<NivelDetailLayoutContext, "draft" | "setDraft" | "readOnly" | "onCommitField">) {
  const { token } = useAuth();
  const [eixos, setEixos] = React.useState<ApiEixo[]>([]);

  React.useEffect(() => {
    if (!token) {
      setEixos([]);
      return;
    }
    listEixos(token, { isActive: true, all: true })
      .then((response) => setEixos(response.data))
      .catch(() => setEixos([]));
  }, [token]);

  return (
    <div className={NIVEL_DETAIL_SECTION_CLASS}>
      <DetailSectionField label="Nome">
        <Input
          value={draft.name}
          onChange={(event) => setDraft((previous) => ({ ...previous, name: event.target.value }))}
          onBlur={() => onCommitField("name")}
          className={NIVEL_DETAIL_INPUT_CLASS}
          placeholder="Ex.: Nível 1 - Introdução"
          readOnly={readOnly}
        />
      </DetailSectionField>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <DetailSectionField label="Eixo">
          <Select
            value={draft.eixoId}
            onValueChange={(next) => {
              setDraft((previous) => ({ ...previous, eixoId: next }));
              onCommitField("eixoId", next);
            }}
            disabled={readOnly}
          >
            <SelectTrigger className={NIVEL_DETAIL_INPUT_CLASS}>
              <SelectValue placeholder="Selecione um Eixo" />
            </SelectTrigger>
            <SelectContent>
              {eixos.map((eixo) => (
                <SelectItem key={eixo.id} value={eixo.id}>
                  {eixo.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </DetailSectionField>

        <DetailSectionField label="Ordem" required>
          <Input
            type="number"
            min={1}
            value={draft.order}
            onChange={(event) => setDraft((previous) => ({ ...previous, order: event.target.value }))}
            onBlur={() => onCommitField("order")}
            className={NIVEL_DETAIL_INPUT_CLASS}
            placeholder="Ex.: 1"
            readOnly={readOnly}
          />
        </DetailSectionField>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <DetailSectionField label="Idade mínima (opcional)">
          <Input
            type="number"
            min={0}
            max={130}
            value={draft.ageMin}
            onChange={(event) => setDraft((previous) => ({ ...previous, ageMin: event.target.value }))}
            onBlur={() => onCommitField("ageMin")}
            className={NIVEL_DETAIL_INPUT_CLASS}
            placeholder="Sem mínimo"
            readOnly={readOnly}
          />
        </DetailSectionField>

        <DetailSectionField label="Idade máxima (opcional)">
          <Input
            type="number"
            min={0}
            max={130}
            value={draft.ageMax}
            onChange={(event) => setDraft((previous) => ({ ...previous, ageMax: event.target.value }))}
            onBlur={() => onCommitField("ageMax")}
            className={NIVEL_DETAIL_INPUT_CLASS}
            placeholder="Sem máximo"
            readOnly={readOnly}
          />
        </DetailSectionField>
      </div>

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
            <SelectTrigger className={NIVEL_DETAIL_INPUT_CLASS}>
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              {NIVEL_STATUS_OPTIONS.map((option) => (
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
            className={NIVEL_DETAIL_TEXTAREA_CLASS}
            placeholder="Opcional"
            readOnly={readOnly}
          />
        </DetailSectionField>
      </div>
    </div>
  );
}

function buildNivelHistoryItems(logs: NonNullable<NivelDetailLayoutContext["detailAudit"]>["logs"]) {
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
        group.action === "CREATE"
          ? "Nível criado"
          : group.action === "DELETE"
            ? "Nível removido"
            : "Nível atualizado",
      description: changedLabel ?? undefined,
      meta: `${resolveAuditActionLabel(group.action)} por ${actorName}`,
      createdAt: group.createdAt,
    };
  });
}

export const trilhasDetailLayout: DetailLayoutConfig<NivelDetailLayoutContext> = {
  editing: AUTO_SAVE_EDITING,
  header: {
    title: ({ nivel, draft, mode }) =>
      (mode === "create" ? "Novo nível" : (nivel?.name ?? draft.name) || "Nível"),
  },
  mainTab: { key: "details", label: "Detalhes" },
  main: ({ draft, setDraft, readOnly, onCommitField }) => (
    <NivelDetailMain draft={draft} setDraft={setDraft} readOnly={readOnly} onCommitField={onCommitField} />
  ),
  tabTemplates: [
    {
      key: "requisitos",
      label: "Requisitos",
      visible: ({ mode }) => mode === "edit",
      content: ({ token, nivel, readOnly }) =>
        nivel ? <NivelRequisitosSection token={token} nivel={nivel} canUpdate={!readOnly} /> : null,
      emptyLabel: "Salve o nível para gerenciar os requisitos.",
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
        items: buildNivelHistoryItems(detailAudit?.logs ?? []),
        emptyLabel: mode === "create" ? "O histórico aparece após salvar o nível." : "Nenhum histórico disponível.",
      }}
      defaultTab="activity"
    />
  ),
  auditSources: {
    primaryEntity: {
      key: "nivel",
      entity: "Nivel",
      model: "audit.logs",
      label: "Nível",
      fieldLabels: NIVEL_AUDIT_FIELD_LABELS,
      resolveEntityId: ({ nivel }) => nivel?.id,
    },
    sort: [{ field: "createdAt", direction: "desc" }],
    pagination: { limit: 120 },
  },
};
