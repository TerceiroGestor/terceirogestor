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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/features/auth/auth-context";
import { listEixos, type ApiEixo } from "@/modules/eixos/api";
import type { ApiPercurso } from "@/modules/percursos/api";
import { PERCURSO_AUDIT_FIELD_LABELS, PERCURSO_STATUS_OPTIONS } from "@/modules/percursos/shared/domain/percursos.constants";
import { DetailSectionField } from "@/web-client/detail/DetailFormSection";
import { StandardDetailMetadataSide } from "@/web-client/detail/StandardDetailMetadataSide";
import {
  buildGroupedAuditFeed,
  resolveAuditActionLabel,
  resolveAuditChangedFieldsSummary,
} from "@/web-client/detail/audit-feed-utils";
import type { DetailShellAuditContext } from "@/web-client/detail/DetailShellEngine";
import type { DetailLayoutConfig } from "@/web-client/registry/types";

const PERCURSO_DETAIL_INPUT_CLASS =
  "h-10 rounded-none border-0 border-b border-border/70 bg-transparent px-0 text-sm shadow-none focus-visible:border-primary focus-visible:ring-0";
const PERCURSO_DETAIL_TEXTAREA_CLASS =
  "min-h-[120px] rounded-none border-0 border-b border-border/70 bg-transparent px-0 py-3 text-sm shadow-none resize-none focus-visible:border-primary focus-visible:ring-0";
const PERCURSO_DETAIL_SECTION_CLASS = "border-y border-border/60 bg-transparent px-0 py-4";

const AUTO_SAVE_EDITING = {
  saveMode: "auto",
  autoSave: {
    trigger: "field-commit",
  },
} as const;

export type PercursoDetailDraft = {
  eixoId: string;
  name: string;
  description: string;
  sensitive: boolean;
  isActive: boolean;
};

export type PercursosDetailLayoutContext = DetailShellAuditContext & {
  mode: "create" | "edit";
  readOnly: boolean;
  canAudit: boolean;
  percurso: ApiPercurso | null;
  draft: PercursoDetailDraft;
  setDraft: React.Dispatch<React.SetStateAction<PercursoDetailDraft>>;
  onCommitField: <K extends keyof PercursoDetailDraft>(field: K, nextValue?: PercursoDetailDraft[K]) => void;
  auditVisibleCount: number;
  onAuditVisibleCountChange: React.Dispatch<React.SetStateAction<number>>;
};

function PercursoDetailMain({
  draft,
  setDraft,
  readOnly,
  onCommitField,
}: Pick<PercursosDetailLayoutContext, "draft" | "setDraft" | "readOnly" | "onCommitField">) {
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
    <div className={PERCURSO_DETAIL_SECTION_CLASS}>
      <DetailSectionField label="Nome">
        <Input
          value={draft.name}
          onChange={(event) => setDraft((previous) => ({ ...previous, name: event.target.value }))}
          onBlur={() => onCommitField("name")}
          className={PERCURSO_DETAIL_INPUT_CLASS}
          placeholder="Ex.: Judô - introdução"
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
            <SelectTrigger className={PERCURSO_DETAIL_INPUT_CLASS}>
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
            <SelectTrigger className={PERCURSO_DETAIL_INPUT_CLASS}>
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              {PERCURSO_STATUS_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </DetailSectionField>
      </div>

      <div className="mt-6">
        <DetailSectionField label="Conteúdo sensível">
          <div className="flex h-10 items-center justify-between border-b border-border/70">
            <div className="text-sm text-muted-foreground">
              Trata de tema que exige cuidado extra (ex.: saúde mental, abuso)
            </div>
            <Switch
              checked={draft.sensitive}
              disabled={readOnly}
              onCheckedChange={(checked) => {
                setDraft((previous) => ({ ...previous, sensitive: checked }));
                onCommitField("sensitive", checked);
              }}
            />
          </div>
        </DetailSectionField>
      </div>

      <div className="mt-6">
        <DetailSectionField label="Descrição">
          <Textarea
            value={draft.description}
            onChange={(event) => setDraft((previous) => ({ ...previous, description: event.target.value }))}
            onBlur={() => onCommitField("description")}
            className={PERCURSO_DETAIL_TEXTAREA_CLASS}
            placeholder="Opcional"
            readOnly={readOnly}
          />
        </DetailSectionField>
      </div>
    </div>
  );
}

function buildPercursoHistoryItems(logs: NonNullable<PercursosDetailLayoutContext["detailAudit"]>["logs"]) {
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
          ? "Percurso criado"
          : group.action === "DELETE"
            ? "Percurso removido"
            : "Percurso atualizado",
      description: changedLabel ?? undefined,
      meta: `${resolveAuditActionLabel(group.action)} por ${actorName}`,
      createdAt: group.createdAt,
    };
  });
}

export const percursosDetailLayout: DetailLayoutConfig<PercursosDetailLayoutContext> = {
  editing: AUTO_SAVE_EDITING,
  header: {
    title: ({ percurso, draft, mode }) =>
      (mode === "create" ? "Novo percurso" : (percurso?.name ?? draft.name) || "Percurso"),
  },
  mainTab: true,
  main: ({ draft, setDraft, readOnly, onCommitField }) => (
    <PercursoDetailMain draft={draft} setDraft={setDraft} readOnly={readOnly} onCommitField={onCommitField} />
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
        items: buildPercursoHistoryItems(detailAudit?.logs ?? []),
        emptyLabel: mode === "create" ? "O histórico aparece após salvar o percurso." : "Nenhum histórico disponível.",
      }}
      defaultTab="activity"
    />
  ),
  auditSources: {
    primaryEntity: {
      key: "percurso",
      entity: "Percurso",
      model: "audit.logs",
      label: "Percurso",
      fieldLabels: PERCURSO_AUDIT_FIELD_LABELS,
      resolveEntityId: ({ percurso }) => percurso?.id,
    },
    sort: [{ field: "createdAt", direction: "desc" }],
    pagination: { limit: 120 },
  },
};
