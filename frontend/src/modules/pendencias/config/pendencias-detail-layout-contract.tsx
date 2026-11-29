"use client";

import * as React from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { listAssignableUsers, type ApiAssignableUser, type ApiPendencia } from "@/modules/pendencias/api";
import {
  PENDENCIA_ENTITY_LABELS,
  PENDENCIA_STATUS_LABELS,
  PENDENCIA_STATUS_OPTIONS,
  PENDENCIA_TIPO_LABELS,
} from "@/modules/pendencias/shared/domain/pendencias.constants";
import { DetailSectionField, DetailSectionHeading } from "@/web-client/detail/DetailFormSection";
import { StandardDetailMetadataSide } from "@/web-client/detail/StandardDetailMetadataSide";
import {
  buildGroupedAuditFeed,
  resolveAuditActionLabel,
  resolveAuditChangedFieldsSummary,
} from "@/web-client/detail/audit-feed-utils";
import type { DetailShellAuditContext } from "@/web-client/detail/DetailShellEngine";
import type { DetailLayoutConfig } from "@/web-client/registry/types";

const NONE_VALUE = "__none__";

const PENDENCIA_DETAIL_INPUT_CLASS =
  "h-10 rounded-none border-0 border-b border-border/70 bg-transparent px-0 text-sm shadow-none focus-visible:border-primary focus-visible:ring-0";
const PENDENCIA_DETAIL_TEXTAREA_CLASS =
  "min-h-[120px] rounded-none border-0 border-b border-border/70 bg-transparent px-0 py-3 text-sm shadow-none resize-none focus-visible:border-primary focus-visible:ring-0";
const PENDENCIA_DETAIL_SECTION_CLASS = "border-y border-border/60 bg-transparent px-0 py-4";

const AUTO_SAVE_EDITING = {
  saveMode: "auto",
  autoSave: {
    trigger: "field-commit",
  },
} as const;

export type PendenciaDetailDraft = {
  status: ApiPendencia["status"];
  assignedToUserId: string;
  resolutionNotes: string;
};

export type PendenciasDetailLayoutContext = DetailShellAuditContext & {
  mode: "edit";
  readOnly: boolean;
  canAudit: boolean;
  token: string;
  pendencia: ApiPendencia | null;
  draft: PendenciaDetailDraft;
  setDraft: React.Dispatch<React.SetStateAction<PendenciaDetailDraft>>;
  onCommitField: <K extends keyof PendenciaDetailDraft>(
    field: K,
    nextValue?: PendenciaDetailDraft[K],
  ) => void;
  auditVisibleCount: number;
  onAuditVisibleCountChange: React.Dispatch<React.SetStateAction<number>>;
};

function PendenciaDetailMain({
  pendencia,
  draft,
  setDraft,
  readOnly,
  onCommitField,
  token,
}: Pick<
  PendenciasDetailLayoutContext,
  "pendencia" | "draft" | "setDraft" | "readOnly" | "onCommitField" | "token"
>) {
  const [assignableUsers, setAssignableUsers] = React.useState<ApiAssignableUser[]>([]);

  React.useEffect(() => {
    if (!token) return;
    listAssignableUsers(token)
      .then(setAssignableUsers)
      .catch(() => setAssignableUsers([]));
  }, [token]);

  if (!pendencia) return null;

  return (
    <div className={PENDENCIA_DETAIL_SECTION_CLASS}>
      <DetailSectionField label="Título">
        <div className="flex h-10 items-center border-b border-border/70 text-sm">
          {pendencia.title}
        </div>
      </DetailSectionField>

      <div className="mt-6 space-y-4">
        <DetailSectionHeading title="Origem" />
        <div className="grid gap-6 md:grid-cols-2">
          <DetailSectionField label="Tipo">
            <div className="flex h-10 items-center border-b border-border/70 text-sm text-muted-foreground">
              {PENDENCIA_TIPO_LABELS[pendencia.tipo] ?? pendencia.tipo}
            </div>
          </DetailSectionField>
          <DetailSectionField label="Entidade de origem">
            <div className="flex h-10 items-center border-b border-border/70 text-sm text-muted-foreground">
              {PENDENCIA_ENTITY_LABELS[pendencia.entity] ?? pendencia.entity}
            </div>
          </DetailSectionField>
        </div>
        {pendencia.description ? (
          <div className="mt-2">
            <DetailSectionField label="Descrição">
              <div className="border-b border-border/70 py-2 text-sm text-muted-foreground">
                {pendencia.description}
              </div>
            </DetailSectionField>
          </div>
        ) : null}
      </div>

      <div className="mt-6 space-y-4">
        <DetailSectionHeading title="Tratamento" />
        <div className="grid gap-6 md:grid-cols-2">
          <DetailSectionField label="Status">
            <Select
              value={draft.status}
              onValueChange={(value) => {
                const nextValue = value as ApiPendencia["status"];
                setDraft((previous) => ({ ...previous, status: nextValue }));
                onCommitField("status", nextValue);
              }}
              disabled={readOnly}
            >
              <SelectTrigger className={PENDENCIA_DETAIL_INPUT_CLASS}>
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                {PENDENCIA_STATUS_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </DetailSectionField>

          <DetailSectionField label="Atribuída a">
            <Select
              value={draft.assignedToUserId || NONE_VALUE}
              onValueChange={(next) => {
                const nextValue = next === NONE_VALUE ? "" : next;
                setDraft((previous) => ({ ...previous, assignedToUserId: nextValue }));
                onCommitField("assignedToUserId", nextValue);
              }}
              disabled={readOnly}
            >
              <SelectTrigger className={PENDENCIA_DETAIL_INPUT_CLASS}>
                <SelectValue placeholder="Sem responsável" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE_VALUE}>Sem responsável</SelectItem>
                {assignableUsers.map((user) => (
                  <SelectItem key={user.id} value={user.id}>
                    {user.name?.trim() || user.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </DetailSectionField>
        </div>
      </div>

      <div className="mt-6">
        <DetailSectionField label="Desfecho">
          <Textarea
            value={draft.resolutionNotes}
            onChange={(event) => setDraft((previous) => ({ ...previous, resolutionNotes: event.target.value }))}
            onBlur={() => onCommitField("resolutionNotes")}
            className={PENDENCIA_DETAIL_TEXTAREA_CLASS}
            placeholder="O que foi feito pra tratar esta pendência"
            readOnly={readOnly}
          />
        </DetailSectionField>
      </div>
    </div>
  );
}

function buildPendenciaHistoryItems(logs: NonNullable<PendenciasDetailLayoutContext["detailAudit"]>["logs"]) {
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
      title: group.action === "CREATE" ? "Pendência criada" : "Pendência atualizada",
      description: changedLabel ?? undefined,
      meta: `${resolveAuditActionLabel(group.action)} por ${actorName}`,
      createdAt: group.createdAt,
    };
  });
}

export const pendenciasDetailLayout: DetailLayoutConfig<PendenciasDetailLayoutContext> = {
  editing: AUTO_SAVE_EDITING,
  header: {
    title: ({ pendencia }) => pendencia?.title || "Pendência",
  },
  mainTab: true,
  main: ({ pendencia, draft, setDraft, readOnly, onCommitField, token }) => (
    <PendenciaDetailMain
      pendencia={pendencia}
      draft={draft}
      setDraft={setDraft}
      readOnly={readOnly}
      onCommitField={onCommitField}
      token={token}
    />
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
        items: buildPendenciaHistoryItems(detailAudit?.logs ?? []),
        emptyLabel: "Nenhum histórico disponível.",
      }}
      defaultTab="activity"
    />
  ),
  auditSources: {
    primaryEntity: {
      key: "pendencia",
      entity: "Pendencia",
      model: "audit.logs",
      label: "Pendência",
      fieldLabels: {
        status: "Status",
        assignedToUserId: "Atribuída a",
        resolutionNotes: "Desfecho",
      },
      valueFormatters: {
        status: (value) => PENDENCIA_STATUS_LABELS[value as string] ?? String(value),
      },
      resolveEntityId: ({ pendencia }) => pendencia?.id,
    },
    sort: [{ field: "createdAt", direction: "desc" }],
    pagination: { limit: 120 },
  },
};
