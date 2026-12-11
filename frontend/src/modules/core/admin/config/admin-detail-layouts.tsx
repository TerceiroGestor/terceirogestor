"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { RichText } from "@/components/ui/richtext/RichText";
import { RichTextReadonly } from "@/components/ui/richtext/RichTextReadonly";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  RBAC_ACTION_LABELS,
  RBAC_ACTION_ORDER,
  RBAC_MODULE_LABELS,
  splitPermissionKey,
} from "@/features/admin/config/rbac.constants";
import { resolveMediaUrl } from "@/lib/api";
import { formatDateTimePtBR } from "@/lib/date";
import { repairTextDecoding } from "@/lib/utils";
import type {
  AdminAuditRecord,
  AdminPermissionRecord,
  AdminRoleFormDraft,
  AdminRolePermissionOption,
  AdminRoleRecord,
  AdminSettingsOverviewRecord,
  AdminTenantFormDraft,
  AdminTenantRecord,
  AdminUserFormDraft,
  AdminUserRecord,
  AdminUserRoleOption,
} from "@/modules/core/admin/admin.types";
import type { DetailShellAuditContext } from "@/web-client/detail/DetailShellEngine";
import { DetailIdentityMediaField } from "@/web-client/detail/DetailIdentityMediaField";
import { StandardDetailMetadataSide } from "@/web-client/detail/StandardDetailMetadataSide";
import { AdminUserRolesSection } from "@/modules/core/admin/ui/admin-user-roles-section";
import { AdminRolePermissionsSection } from "@/modules/core/admin/ui/admin-role-permissions-section";
import {
  formatAuditValueStable,
  resolveAuditActionLabel,
  resolveAuditTone,
} from "@/web-client/detail/audit-feed-utils";
import {
  resolveAuditEntityLabel,
  resolveAuditFieldLabel,
} from "@/web-client/detail/audit-entity-labels";
import type { DetailLayoutConfig } from "@/web-client/registry/types";
import { ModuleMetricsStrip, type ModuleMetricItem } from "@/web-client/ui/ModuleMetricsStrip";
import { ModuleEmptyState, ModuleSectionHeader, ModuleSurface } from "@/web-client/ui/ModulePrimitives";
import {
  DETAIL_FIELD_LABEL_CLASS_NAME as fieldLabelClassName,
  DetailSectionField as SectionField,
} from "@/web-client/detail/DetailFormSection";

const AUTO_EDITING = {
  saveMode: "auto",
  autoSave: {
    trigger: "field-commit",
  },
} as const;

const lineInputClassName =
  "h-10 rounded-none border-0 border-b border-border/60 bg-transparent px-0 shadow-none focus-visible:border-primary focus-visible:ring-0";
const lineTextareaClassName =
  "min-h-[120px] rounded-none border-0 border-b border-border/60 bg-transparent px-0 py-3 shadow-none resize-none focus-visible:border-primary focus-visible:ring-0";
const summaryValueClassName = "text-sm text-foreground";

function OverviewMain({
  record,
  canReadInstitution,
  canReadUsers,
  canReadRoles,
  canReadAudit,
  onOpenInstitution,
  onOpenUsers,
  onOpenRoles,
  onOpenAudit,
}: Omit<AdminOverviewLayoutContext, keyof DetailShellAuditContext>) {
  const items = React.useMemo<ModuleMetricItem[]>(
    () => [
      {
        key: "users",
        label: "Usuários",
        value: record.usersTotal,
        description: `${record.activeUsersTotal} ativos`,
        tone: "info",
        onClick: canReadUsers ? onOpenUsers : undefined,
      },
      {
        key: "roles",
        label: "Perfis",
        value: record.rolesTotal,
        description: "Estrutura de acesso",
        tone: "warning",
        onClick: canReadRoles ? onOpenRoles : undefined,
      },
      {
        key: "permissions",
        label: "Permissões",
        value: record.permissionsTotal,
        description: "Chaves registradas",
        tone: "default",
      },
      {
        key: "inactive",
        label: "Inativos",
        value: record.inactiveUsersTotal,
        description: "Usuários fora de operação",
        tone: record.inactiveUsersTotal ? "danger" : "success",
      },
      {
        key: "audit",
        label: "Auditoria",
        value: canReadAudit ? "Ativa" : "Restrita",
        description: "Rastreabilidade do módulo",
        tone: canReadAudit ? "success" : "default",
        onClick: canReadAudit ? onOpenAudit : undefined,
      },
    ],
    [
      canReadAudit,
      canReadRoles,
      canReadUsers,
      onOpenAudit,
      onOpenRoles,
      onOpenUsers,
      record.activeUsersTotal,
      record.inactiveUsersTotal,
      record.permissionsTotal,
      record.rolesTotal,
      record.usersTotal,
    ],
  );

  return (
    <div className="space-y-6">
      <ModuleMetricsStrip items={items} />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.38fr)]">
        <ModuleSurface className="p-4">
          <ModuleSectionHeader
            title="Resumo da administração"
            actionSlot={
              canReadInstitution ? (
                <Button variant="outline" size="sm" onClick={onOpenInstitution}>
                  Abrir instituição
                </Button>
              ) : null
            }
          />

          <div className="grid gap-4 pt-4 md:grid-cols-2">
            <SectionField label="Instituicao">
              <div className={summaryValueClassName}>{record.name}</div>
            </SectionField>
            <SectionField label="Status">
              <div className={summaryValueClassName}>{record.status ?? "-"}</div>
            </SectionField>
            <SectionField label="Slug">
              <div className="font-mono text-sm text-foreground">{record.slug ?? "-"}</div>
            </SectionField>
            <SectionField label="CNPJ">
              <div className={summaryValueClassName}>{record.cnpj ?? "-"}</div>
            </SectionField>
            <SectionField label="Ano de inicio">
              <div className={summaryValueClassName}>{record.startYear ?? "-"}</div>
            </SectionField>
            <SectionField label="Atualizado">
              <div className={summaryValueClassName}>{formatDateTimePtBR(record.updatedAt)}</div>
            </SectionField>
          </div>
        </ModuleSurface>

        <ModuleSurface className="p-4">
          <ModuleSectionHeader title="Navegação" />
          <div className="grid gap-2 pt-4">
            <Button variant="ghost" className="justify-between rounded-none px-0" onClick={onOpenInstitution} disabled={!canReadInstitution}>
              Instituicao
              <span className="text-xs text-muted-foreground">Detalhe</span>
            </Button>
            <Button variant="ghost" className="justify-between rounded-none px-0" onClick={onOpenUsers} disabled={!canReadUsers}>
              Usuários
              <span className="text-xs text-muted-foreground">{record.usersTotal}</span>
            </Button>
            <Button variant="ghost" className="justify-between rounded-none px-0" onClick={onOpenRoles} disabled={!canReadRoles}>
              Perfis
              <span className="text-xs text-muted-foreground">{record.rolesTotal}</span>
            </Button>
            <Button variant="ghost" className="justify-between rounded-none px-0" onClick={onOpenAudit} disabled={!canReadAudit}>
              Auditoria
              <span className="text-xs text-muted-foreground">Logs</span>
            </Button>
          </div>
        </ModuleSurface>
      </div>

      <ModuleSurface className="p-4">
        <ModuleSectionHeader title="Descrição" />
        <div className="pt-4">
          {record.description ? (
            <RichTextReadonly value={record.description} bodyClassName="max-h-none" />
          ) : (
            <ModuleEmptyState
              title={null}
              description="Nenhuma descrição institucional cadastrada."
              compact
              className="border border-dashed border-border/50"
            />
          )}
        </div>
      </ModuleSurface>
    </div>
  );
}

function TenantForm({
  draft,
  canEdit,
  onDraftChange,
  onCommitField,
}: {
  draft: AdminTenantFormDraft;
  canEdit: boolean;
  onDraftChange: React.Dispatch<React.SetStateAction<AdminTenantFormDraft>>;
  onCommitField?: <K extends keyof AdminTenantFormDraft>(
    field: K,
    nextValue?: AdminTenantFormDraft[K],
  ) => void;
}) {
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <SectionField label="Instituicao">
        <Input
          value={draft.name}
          onChange={(event) =>
            onDraftChange((previous) => ({ ...previous, name: event.target.value }))
          }
          className={lineInputClassName}
          readOnly={!canEdit}
          onBlur={() => onCommitField?.("name")}
        />
      </SectionField>

      <SectionField label="Slug">
        <Input
          value={draft.slug}
          onChange={(event) =>
            onDraftChange((previous) => ({ ...previous, slug: event.target.value }))
          }
          className={lineInputClassName}
          readOnly={!canEdit}
          onBlur={() => onCommitField?.("slug")}
        />
      </SectionField>

      <SectionField label="CNPJ">
        <Input
          value={draft.cnpj}
          onChange={(event) =>
            onDraftChange((previous) => ({ ...previous, cnpj: event.target.value }))
          }
          className={lineInputClassName}
          readOnly={!canEdit}
          onBlur={() => onCommitField?.("cnpj")}
        />
      </SectionField>

      <SectionField label="Ano de inicio">
        <Input
          type="number"
          value={draft.startYear}
          onChange={(event) =>
            onDraftChange((previous) => ({ ...previous, startYear: event.target.value }))
          }
          className={lineInputClassName}
          readOnly={!canEdit}
          onBlur={() => onCommitField?.("startYear")}
        />
      </SectionField>

      <div className="xl:col-span-2 space-y-2">
        <div className={fieldLabelClassName}>Descrição</div>
        <div className="rounded-lg border border-border/60 bg-background/50 p-3">
          <RichText
            value={draft.description}
            onChange={(value) =>
              onDraftChange((previous) => ({ ...previous, description: value }))
            }
            disabled={!canEdit}
            onBlur={() => onCommitField?.("description")}
          />
        </div>
      </div>
    </div>
  );
}

function buildTenantAttachmentItems(attachments: AdminTenantRecord["attachments"]) {
  return (attachments ?? []).map((attachment) => ({
    id: attachment.id,
    label: attachment.label,
    href: resolveMediaUrl(attachment.filePath),
    description: attachment.uploadedBy?.name
      ? `Enviado por ${attachment.uploadedBy.name}`
      : "Anexo da instituição",
    mimeType: attachment.mimeType ?? null,
    sizeLabel:
      typeof attachment.fileSizeBytes === "number" && attachment.fileSizeBytes > 0
        ? attachment.fileSizeBytes >= 1024 * 1024
          ? `${(attachment.fileSizeBytes / (1024 * 1024)).toFixed(1)} MB`
          : attachment.fileSizeBytes >= 1024
            ? `${Math.round(attachment.fileSizeBytes / 1024)} KB`
            : `${attachment.fileSizeBytes} B`
        : null,
    statusLabel: attachment.createdAt
      ? attachment.createdAt.slice(0, 16).replace("T", ", ")
      : null,
  }));
}

function TenantSide({
  record,
  draft,
  canEdit,
  canAudit,
  attachmentUploading,
  detailAudit,
  auditVisibleCount,
  onAuditVisibleCountChange,
  onDraftChange,
  onCommitField,
  onUploadAttachment,
  onDeleteAttachment,
}: {
  record: AdminTenantRecord;
  draft: AdminTenantFormDraft;
  canEdit: boolean;
  canAudit: boolean;
  attachmentUploading?: boolean;
  detailAudit?: DetailShellAuditContext["detailAudit"];
  auditVisibleCount: number;
  onAuditVisibleCountChange: React.Dispatch<React.SetStateAction<number>>;
  onDraftChange: React.Dispatch<React.SetStateAction<AdminTenantFormDraft>>;
  onCommitField?: AdminTenantLayoutContext["onCommitField"];
  onUploadAttachment?: () => void;
  onDeleteAttachment?: (attachmentId: string) => void;
}) {
  return (
    <StandardDetailMetadataSide
      mode="edit"
      readOnly={!canEdit}
      detailAudit={detailAudit}
      auditVisibleCount={auditVisibleCount}
      onAuditVisibleCountChange={onAuditVisibleCountChange}
      canAudit={canAudit}
      tags={{
        value: draft.tags,
        onChange: (nextTags) => onDraftChange((previous) => ({ ...previous, tags: nextTags })),
        onCommit: (next) => onCommitField?.("tags", next),
        readOnly: !canEdit,
        emptyLabel: "Nenhuma tag registrada.",
      }}
      notes={{
        value: draft.internalNotes,
        onChange: (next) => onDraftChange((previous) => ({ ...previous, internalNotes: next ?? "" })),
        onBlur: () => onCommitField?.("internalNotes"),
        readOnly: !canEdit,
      }}
      attachments={{
        items: buildTenantAttachmentItems(record.attachments),
        onUpload: canEdit ? onUploadAttachment : undefined,
        onDelete: canEdit ? onDeleteAttachment : undefined,
        readOnly: !canEdit,
        emptyLabel: attachmentUploading
          ? "Enviando anexo..."
          : "Nenhum anexo registrado para esta instituição.",
      }}
      tabOrder={["tags", "notes", "attachments", "activity"]}
      defaultTab="activity"
    />
  );
}

function UserForm({
  draft,
  canEdit,
  onDraftChange,
  isCreate = false,
  onCommitField,
}: {
  draft: AdminUserFormDraft;
  canEdit: boolean;
  onDraftChange: React.Dispatch<React.SetStateAction<AdminUserFormDraft>>;
  isCreate?: boolean;
  onCommitField?: <K extends keyof AdminUserFormDraft>(
    field: K,
    nextValue?: AdminUserFormDraft[K],
  ) => void;
}) {
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <SectionField label="Nome">
        <Input
          value={draft.name}
          onChange={(event) =>
            onDraftChange((previous) => ({ ...previous, name: event.target.value }))
          }
          className={lineInputClassName}
          readOnly={!canEdit}
          onBlur={() => onCommitField?.("name")}
        />
      </SectionField>

      <SectionField label="Email">
        <Input
          type="email"
          value={draft.email}
          onChange={(event) =>
            onDraftChange((previous) => ({ ...previous, email: event.target.value }))
          }
          className={lineInputClassName}
          readOnly={!canEdit}
          onBlur={() => onCommitField?.("email")}
        />
      </SectionField>

      <SectionField label="Senha">
        <Input
          type="password"
          value={draft.password}
          onChange={(event) =>
            onDraftChange((previous) => ({ ...previous, password: event.target.value }))
          }
          className={lineInputClassName}
          readOnly={!canEdit}
          placeholder={isCreate ? "Obrigatoria no cadastro" : "Preencha apenas para alterar"}
          onBlur={() => onCommitField?.("password")}
        />
      </SectionField>

      <SectionField label="Status">
        <div className="flex h-10 items-center">
          <label className="flex items-center gap-3 text-sm text-foreground">
            <Switch
              checked={draft.isActive}
              onCheckedChange={(next) => {
                onDraftChange((previous) => ({ ...previous, isActive: next }));
                onCommitField?.("isActive", next);
              }}
              disabled={!canEdit}
            />
            <span>{draft.isActive ? "Ativo" : "Inativo"}</span>
          </label>
        </div>
      </SectionField>
    </div>
  );
}

function UserSide({
  draft,
  canEdit,
  isCreate,
  canAudit,
  detailAudit,
  auditVisibleCount,
  onAuditVisibleCountChange,
  onDraftChange,
  onCommitField,
}: {
  draft: AdminUserFormDraft;
  canEdit: boolean;
  isCreate?: boolean;
  canAudit: boolean;
  detailAudit?: DetailShellAuditContext["detailAudit"];
  auditVisibleCount: number;
  onAuditVisibleCountChange: React.Dispatch<React.SetStateAction<number>>;
  onDraftChange: React.Dispatch<React.SetStateAction<AdminUserFormDraft>>;
  onCommitField?: AdminUserDetailLayoutContext["onCommitField"];
}) {
  return (
    <StandardDetailMetadataSide
      mode={isCreate ? "create" : "edit"}
      readOnly={!canEdit}
      detailAudit={detailAudit}
      auditVisibleCount={auditVisibleCount}
      onAuditVisibleCountChange={onAuditVisibleCountChange}
      canAudit={canAudit}
      tags={{
        value: draft.tags,
        onChange: (nextTags) => onDraftChange((previous) => ({ ...previous, tags: nextTags })),
        onCommit: (next) => onCommitField?.("tags", next),
        readOnly: !canEdit,
        emptyLabel: "Nenhuma tag registrada.",
      }}
      notes={{
        value: draft.internalNotes,
        onChange: (next) => onDraftChange((previous) => ({ ...previous, internalNotes: next ?? "" })),
        onBlur: () => onCommitField?.("internalNotes"),
        readOnly: !canEdit,
      }}
      tabOrder={["tags", "notes", "activity"]}
      defaultTab="activity"
    />
  );
}

export function AdminPermissionMatrix({
  permissionOptions,
  selectedPermissionKeys,
  readOnly,
  onChange,
}: {
  permissionOptions: AdminRolePermissionOption[];
  selectedPermissionKeys: string[];
  readOnly: boolean;
  onChange: (next: string[]) => void;
}) {
  const modules = React.useMemo(() => {
    const grouped = new Map<
      string,
      {
        moduleLabel: string;
        actions: Map<
          string,
          {
            key: string;
            description: string | null | undefined;
          }
        >;
      }
    >();

    permissionOptions.forEach((permission) => {
      const parsed = splitPermissionKey(permission.key);
      const moduleKey = parsed?.moduleKey ?? "outros";
      const action = parsed?.action ?? permission.key;
      const current = grouped.get(moduleKey) ?? {
        moduleLabel: RBAC_MODULE_LABELS[moduleKey] ?? moduleKey,
        actions: new Map(),
      };
      current.actions.set(action, {
        key: permission.key,
        description: repairTextDecoding(permission.description),
      });
      grouped.set(moduleKey, current);
    });

    return Array.from(grouped.entries())
      .map(([moduleKey, group]) => ({
        moduleKey,
        moduleLabel: group.moduleLabel,
        actions: Array.from(group.actions.entries())
          .map(([action, value]) => ({
            action,
            key: value.key,
            description: value.description,
          }))
          .sort((left, right) => {
          const leftIndex = RBAC_ACTION_ORDER.indexOf(left.action as never);
          const rightIndex = RBAC_ACTION_ORDER.indexOf(right.action as never);
          return (leftIndex >= 0 ? leftIndex : 99) - (rightIndex >= 0 ? rightIndex : 99);
          }),
      }))
      .sort((left, right) => left.moduleLabel.localeCompare(right.moduleLabel));
  }, [permissionOptions]);

  const actionColumns = React.useMemo(() => {
    const actions = Array.from(
      new Set(modules.flatMap((module) => module.actions.map((action) => action.action))),
    );
    return actions.sort((left, right) => {
      const leftIndex = RBAC_ACTION_ORDER.indexOf(left as never);
      const rightIndex = RBAC_ACTION_ORDER.indexOf(right as never);
      return (leftIndex >= 0 ? leftIndex : 99) - (rightIndex >= 0 ? rightIndex : 99);
    });
  }, [modules]);

  const [moduleQuery, setModuleQuery] = React.useState("");

  const filteredModules = React.useMemo(() => {
    const query = moduleQuery.trim().toLocaleLowerCase();
    if (!query) return modules;
    return modules.filter(
      (module) =>
        module.moduleLabel.toLocaleLowerCase().includes(query) ||
        module.moduleKey.toLocaleLowerCase().includes(query),
    );
  }, [modules, moduleQuery]);

  const toggleColumnSelection = React.useCallback(
    (action: string) => {
      if (readOnly) return;
      const keysInColumn = filteredModules
        .map((module) => module.actions.find((entry) => entry.action === action)?.key)
        .filter((key): key is string => Boolean(key));
      if (!keysInColumn.length) return;

      const allSelected = keysInColumn.every((key) => selectedPermissionKeys.includes(key));
      onChange(
        allSelected
          ? selectedPermissionKeys.filter((key) => !keysInColumn.includes(key))
          : Array.from(new Set([...selectedPermissionKeys, ...keysInColumn])),
      );
    },
    [filteredModules, onChange, readOnly, selectedPermissionKeys],
  );

  return (
    <div className="space-y-3">
      <Input
        value={moduleQuery}
        onChange={(event) => setModuleQuery(event.target.value)}
        placeholder="Buscar módulo..."
        className="h-9"
      />

      <div className="max-h-[50vh] overflow-auto rounded-lg border border-border/60 bg-background/50">
        <table className="min-w-full border-collapse text-sm">
          <thead>
            <tr className="sticky top-0 z-10 border-b border-border/60 bg-background">
              <th className="w-[240px] px-3 py-2 text-left text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                Módulo
              </th>
              {actionColumns.map((action) => {
                const keysInColumn = filteredModules
                  .map((module) => module.actions.find((entry) => entry.action === action)?.key)
                  .filter((key): key is string => Boolean(key));
                const allChecked =
                  keysInColumn.length > 0 &&
                  keysInColumn.every((key) => selectedPermissionKeys.includes(key));
                const label = RBAC_ACTION_LABELS[action as keyof typeof RBAC_ACTION_LABELS] ?? action;
                return (
                  <th
                    key={action}
                    className="min-w-[104px] px-3 py-2 text-center text-[11px] uppercase tracking-[0.18em] text-muted-foreground"
                  >
                    <button
                      type="button"
                      className="inline-flex flex-col items-center gap-1.5 disabled:cursor-not-allowed disabled:opacity-50"
                      onClick={() => toggleColumnSelection(action)}
                      disabled={readOnly || !keysInColumn.length}
                      title={allChecked ? `Desmarcar tudo: ${label}` : `Marcar tudo: ${label}`}
                    >
                      <span>{label}</span>
                      <Checkbox checked={allChecked} disabled={readOnly || !keysInColumn.length} />
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {!filteredModules.length ? (
              <tr>
                <td
                  colSpan={actionColumns.length + 1}
                  className="px-3 py-6 text-center text-sm text-muted-foreground"
                >
                  Nenhum módulo encontrado.
                </td>
              </tr>
            ) : null}
            {filteredModules.map((module) => (
            <tr key={module.moduleKey} className="border-b border-border/40 last:border-b-0">
              <td className="px-3 py-3 align-middle">
                <div className="space-y-1">
                  <div className="font-medium text-foreground">
                    {repairTextDecoding(module.moduleLabel) ?? module.moduleLabel}
                  </div>
                  <div className="font-mono text-[11px] text-muted-foreground">{module.moduleKey}</div>
                </div>
              </td>
              {actionColumns.map((action) => {
                const permission = module.actions.find((entry) => entry.action === action);
                const checked = permission ? selectedPermissionKeys.includes(permission.key) : false;
                return (
                  <td key={`${module.moduleKey}:${action}`} className="px-3 py-3 text-center align-middle">
                    {permission ? (
                      <Checkbox
                        checked={checked}
                        title={repairTextDecoding(permission.description?.trim() || permission.key) ?? permission.key}
                        onCheckedChange={(next) => {
                          if (readOnly) return;
                          onChange(
                            next
                              ? [...selectedPermissionKeys, permission.key]
                              : selectedPermissionKeys.filter((entry) => entry !== permission.key),
                          );
                        }}
                        disabled={readOnly}
                      />
                    ) : (
                      <span className="text-xs text-muted-foreground">-</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}

function RoleForm({
  draft,
  canEdit,
  onDraftChange,
  onCommitField,
}: {
  draft: AdminRoleFormDraft;
  canEdit: boolean;
  onDraftChange: React.Dispatch<React.SetStateAction<AdminRoleFormDraft>>;
  onCommitField?: <K extends keyof AdminRoleFormDraft>(
    field: K,
    nextValue?: AdminRoleFormDraft[K],
  ) => void;
}) {
  return (
    <div className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-2">
        <SectionField label="Perfil">
          <Input
            value={draft.name}
            onChange={(event) =>
            onDraftChange((previous) => ({ ...previous, name: event.target.value }))
          }
          className={lineInputClassName}
          readOnly={!canEdit}
          onBlur={() => onCommitField?.("name")}
        />
        </SectionField>

        <SectionField label="Descrição">
          <Textarea
            value={draft.description}
            onChange={(event) =>
            onDraftChange((previous) => ({ ...previous, description: event.target.value }))
          }
          className={lineTextareaClassName}
          readOnly={!canEdit}
          rows={3}
          onBlur={() => onCommitField?.("description")}
        />
        </SectionField>
      </div>

    </div>
  );
}

function RoleSide({
  draft,
  canEdit,
  canAudit,
  detailAudit,
  auditVisibleCount,
  onAuditVisibleCountChange,
  onDraftChange,
  onCommitField,
}: {
  draft: AdminRoleFormDraft;
  canEdit: boolean;
  canAudit: boolean;
  detailAudit?: DetailShellAuditContext["detailAudit"];
  auditVisibleCount: number;
  onAuditVisibleCountChange: React.Dispatch<React.SetStateAction<number>>;
  onDraftChange: React.Dispatch<React.SetStateAction<AdminRoleFormDraft>>;
  onCommitField?: AdminRoleDetailLayoutContext["onCommitField"];
}) {
  return (
    <StandardDetailMetadataSide
      mode="edit"
      readOnly={!canEdit}
      detailAudit={detailAudit}
      auditVisibleCount={auditVisibleCount}
      onAuditVisibleCountChange={onAuditVisibleCountChange}
      canAudit={canAudit}
      tags={{
        value: draft.tags,
        onChange: (nextTags) => onDraftChange((previous) => ({ ...previous, tags: nextTags })),
        onCommit: (next) => onCommitField?.("tags", next),
        readOnly: !canEdit,
        emptyLabel: "Nenhuma tag registrada.",
      }}
      notes={{
        value: draft.internalNotes,
        onChange: (next) => onDraftChange((previous) => ({ ...previous, internalNotes: next ?? "" })),
        onBlur: () => onCommitField?.("internalNotes"),
        readOnly: !canEdit,
      }}
      tabOrder={["tags", "notes", "activity"]}
      defaultTab="activity"
    />
  );
}


export type AdminOverviewLayoutContext = DetailShellAuditContext & {
  record: AdminSettingsOverviewRecord;
  canReadInstitution: boolean;
  canReadUsers: boolean;
  canReadRoles: boolean;
  canReadAudit: boolean;
  onOpenInstitution: () => void;
  onOpenUsers: () => void;
  onOpenRoles: () => void;
  onOpenAudit: () => void;
};

export type AdminTenantLayoutContext = DetailShellAuditContext & {
  record: AdminTenantRecord;
  draft: AdminTenantFormDraft;
  canEdit: boolean;
  canAudit: boolean;
  logoUploading?: boolean;
  attachmentUploading?: boolean;
  auditVisibleCount: number;
  onAuditVisibleCountChange: React.Dispatch<React.SetStateAction<number>>;
  onDraftChange: React.Dispatch<React.SetStateAction<AdminTenantFormDraft>>;
  onCommitField?: <K extends keyof AdminTenantFormDraft>(
    field: K,
    nextValue?: AdminTenantFormDraft[K],
  ) => void;
  onLogoFileChange: (file: File | null) => Promise<void> | void;
  onUploadAttachment?: () => void;
  onDeleteAttachment?: (attachmentId: string) => void;
};

export type AdminUserDetailLayoutContext = DetailShellAuditContext & {
  user: AdminUserRecord;
  draft: AdminUserFormDraft;
  roleOptions: AdminUserRoleOption[];
  selectedRoleOptions: AdminUserRoleOption[];
  canEdit: boolean;
  canAudit: boolean;
  isCreate?: boolean;
  avatarUploading?: boolean;
  resettingMfa?: boolean;
  auditVisibleCount: number;
  onAuditVisibleCountChange: React.Dispatch<React.SetStateAction<number>>;
  onDraftChange: React.Dispatch<React.SetStateAction<AdminUserFormDraft>>;
  onResetMfa?: () => void;
  onAvatarFileSelect?: (file: File) => Promise<void> | void;
  onOpenRolePicker?: () => void;
  onBulkRemoveRoleIds?: (roleIds: string[]) => void;
  onOpenRoleDetail?: (roleId: string) => void;
  onCommitField?: <K extends keyof AdminUserFormDraft>(
    field: K,
    nextValue?: AdminUserFormDraft[K],
  ) => void;
  onCommitDraft?: (nextDraft: AdminUserFormDraft) => void;
};

export type AdminRoleDetailLayoutContext = DetailShellAuditContext & {
  role: AdminRoleRecord;
  draft: AdminRoleFormDraft;
  permissionOptions: AdminRolePermissionOption[];
  selectedPermissionRecords: AdminPermissionRecord[];
  canEdit: boolean;
  canAudit: boolean;
  isCreate?: boolean;
  auditVisibleCount: number;
  onAuditVisibleCountChange: React.Dispatch<React.SetStateAction<number>>;
  onDraftChange: React.Dispatch<React.SetStateAction<AdminRoleFormDraft>>;
  onOpenPermissionPicker?: () => void;
  onBulkRemovePermissionKeys?: (permissionKeys: string[]) => void;
  onCommitField?: <K extends keyof AdminRoleFormDraft>(
    field: K,
    nextValue?: AdminRoleFormDraft[K],
  ) => void;
  onCommitDraft?: (nextDraft: AdminRoleFormDraft) => void;
};

export type AdminAuditDetailLayoutContext = {
  record: AdminAuditRecord;
};

function buildAuditChangeRows(record: AdminAuditRecord) {
  const before = record.before && typeof record.before === "object" ? (record.before as Record<string, unknown>) : {};
  const after = record.after && typeof record.after === "object" ? (record.after as Record<string, unknown>) : {};
  const fieldNames = Array.from(new Set([...Object.keys(before), ...Object.keys(after)]));

  return fieldNames
    .map((field) => ({
      field,
      fieldLabel: resolveAuditFieldLabel(field),
      before: formatAuditValueStable(before[field]),
      after: formatAuditValueStable(after[field]),
    }))
    .filter((entry) => entry.before !== entry.after);
}

function AuditDetailMain({ record }: AdminAuditDetailLayoutContext) {
  const changeRows = React.useMemo(() => buildAuditChangeRows(record), [record]);
  const entityLabel = resolveAuditEntityLabel(record.entity);
  const actionLabel = resolveAuditActionLabel(record.action);
  const tone = resolveAuditTone(record.action);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border/60 bg-background/50 p-4">
        <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium ${tone.badgeClass}`}>
          {actionLabel}
        </span>
        <div className="text-base font-semibold text-foreground">{entityLabel}</div>
        <div className="text-sm text-muted-foreground">
          por <span className="font-medium text-foreground">{record.userName || "Sistema"}</span> em{" "}
          {formatDateTimePtBR(record.createdAt)}
        </div>
      </div>

      <section className="space-y-3">
        <ModuleSectionHeader title="Alterações" meta={changeRows.length} />
        {changeRows.length ? (
          <div className="overflow-x-auto rounded-lg border border-border/60 bg-background/50">
            <table className="min-w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-border/60 bg-muted/30">
                  <th className="px-3 py-2 text-left text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Campo</th>
                  <th className="px-3 py-2 text-left text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Antes</th>
                  <th className="px-3 py-2 text-left text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Depois</th>
                </tr>
              </thead>
              <tbody>
                {changeRows.map((entry) => (
                  <tr key={entry.field} className="border-b border-border/40 last:border-b-0">
                    <td className="px-3 py-3 font-medium text-foreground">{entry.fieldLabel}</td>
                    <td className="px-3 py-3 whitespace-pre-wrap text-muted-foreground">{entry.before}</td>
                    <td className="px-3 py-3 whitespace-pre-wrap text-foreground">{entry.after}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <ModuleEmptyState
            title="Sem diff detalhado"
            description="Este registro não possui campos comparáveis no antes/depois."
            compact
          />
        )}
      </section>

      <section className="space-y-3">
        <ModuleSectionHeader title="Detalhes técnicos" />
        <div className="grid gap-4 rounded-lg border border-border/60 bg-background/50 p-4 sm:grid-cols-2 xl:grid-cols-4">
          <SectionField label="ID da entidade">
            <div className="font-mono text-xs text-muted-foreground">{record.entityId || "-"}</div>
          </SectionField>
          <SectionField label="Email do usuário">
            <div className="text-sm text-muted-foreground">{record.userEmail || "-"}</div>
          </SectionField>
          <SectionField label="Request ID">
            <div className="font-mono text-xs text-muted-foreground">{record.requestId || "-"}</div>
          </SectionField>
          <SectionField label="IP">
            <div className="font-mono text-xs text-muted-foreground">{record.ipAddress || "-"}</div>
          </SectionField>
        </div>
      </section>

      <details className="group rounded-lg border border-border/60 bg-background/50">
        <summary className="cursor-pointer select-none px-4 py-3 text-sm font-medium text-muted-foreground group-open:text-foreground">
          Dados completos (antes / depois)
        </summary>
        <div className="grid gap-6 border-t border-border/60 p-4 xl:grid-cols-2">
          <SectionField label="Antes">
            <pre className="min-h-[180px] overflow-auto rounded-none border border-border/60 bg-background/50 p-3 text-xs text-muted-foreground">
              {JSON.stringify(record.before ?? null, null, 2)}
            </pre>
          </SectionField>
          <SectionField label="Depois">
            <pre className="min-h-[180px] overflow-auto rounded-none border border-border/60 bg-background/50 p-3 text-xs text-muted-foreground">
              {JSON.stringify(record.after ?? null, null, 2)}
            </pre>
          </SectionField>
        </div>
      </details>
    </div>
  );
}

export const adminOverviewLayout: DetailLayoutConfig<AdminOverviewLayoutContext> = {
  mainTab: true,
  header: {
    title: ({ record }) => record.name,
  },
  main: (context) => <OverviewMain {...context} />,
};

export const adminTenantDetailLayout: DetailLayoutConfig<AdminTenantLayoutContext> = {
  editing: AUTO_EDITING,
  mainTab: true,
  header: {
    title: ({ record }) => record.name,
    leadingSlot: ({ draft, canEdit, logoUploading, onLogoFileChange }) => (
      <DetailIdentityMediaField
        variant="header"
        name={draft.name || "Instituicao"}
        value={draft.logoFile ?? draft.logoUrl ?? null}
        shape="rounded"
        readOnly={!canEdit}
        busy={logoUploading}
        onFileSelect={onLogoFileChange ? (file) => onLogoFileChange(file) : undefined}
      />
    ),
  },
  main: ({ draft, canEdit, onDraftChange, onCommitField }) => (
    <TenantForm
      draft={draft}
      canEdit={canEdit}
      onDraftChange={onDraftChange}
      onCommitField={onCommitField}
    />
  ),
  side: ({
    record,
    draft,
    canEdit,
    canAudit,
    attachmentUploading,
    detailAudit,
    auditVisibleCount,
    onAuditVisibleCountChange,
    onDraftChange,
    onCommitField,
    onUploadAttachment,
    onDeleteAttachment,
  }) => (
    <TenantSide
      record={record}
      draft={draft}
      canEdit={canEdit}
      canAudit={canAudit}
      attachmentUploading={attachmentUploading}
      detailAudit={detailAudit}
      auditVisibleCount={auditVisibleCount}
      onAuditVisibleCountChange={onAuditVisibleCountChange}
      onDraftChange={onDraftChange}
      onCommitField={onCommitField}
      onUploadAttachment={onUploadAttachment}
      onDeleteAttachment={onDeleteAttachment}
    />
  ),
  auditSources: {
    primaryEntity: {
      key: "tenant",
      entity: "Tenant",
      model: "audit.logs",
      label: "Instituicao",
      fieldLabels: {
        name: "Instituicao",
        slug: "Slug",
        logoUrl: "Logo",
        cnpj: "CNPJ",
        startYear: "Ano de inicio",
        description: "Descrição",
        status: "Status",
      },
      resolveEntityId: ({ record }) => record.id,
      valueFormatters: {
        logoUrl: (value) => (value ? "Logo definida" : "Sem logo"),
      },
    },
    sort: [{ field: "createdAt", direction: "desc" }],
    pagination: { limit: 120 },
  },
};

export const adminUserDetailLayout: DetailLayoutConfig<AdminUserDetailLayoutContext> = {
  editing: AUTO_EDITING,
  mainTab: true,
  header: {
    title: ({ user }) => user.name?.trim() || user.email,
    leadingSlot: ({ draft, canEdit, avatarUploading, onAvatarFileSelect }) => (
      <DetailIdentityMediaField
        variant="header"
        name={draft.name || draft.email || "Usuário"}
        value={draft.avatarUrl}
        readOnly={!canEdit}
        busy={avatarUploading}
        onFileSelect={onAvatarFileSelect}
      />
    ),
  },
  main: ({
    draft,
    canEdit,
    onDraftChange,
    isCreate,
    onCommitField,
  }) => (
    <UserForm
      draft={draft}
      canEdit={canEdit}
      onDraftChange={onDraftChange}
      isCreate={isCreate}
      onCommitField={onCommitField}
    />
  ),
  side: ({
    draft,
    canEdit,
    isCreate,
    canAudit,
    detailAudit,
    auditVisibleCount,
    onAuditVisibleCountChange,
    onDraftChange,
    onCommitField,
  }) => (
    <UserSide
      draft={draft}
      canEdit={canEdit}
      isCreate={isCreate}
      canAudit={canAudit}
      detailAudit={detailAudit}
      auditVisibleCount={auditVisibleCount}
      onAuditVisibleCountChange={onAuditVisibleCountChange}
      onDraftChange={onDraftChange}
      onCommitField={onCommitField}
    />
  ),
  tabTemplates: [
    {
      key: "roles",
      label: "Perfis",
      badge: ({ selectedRoleOptions }) => selectedRoleOptions.length,
      content: ({ selectedRoleOptions, canEdit, onOpenRolePicker, onOpenRoleDetail, onBulkRemoveRoleIds }) => (
        <AdminUserRolesSection
          rows={selectedRoleOptions}
          canEdit={canEdit}
          onOpenRolePicker={onOpenRolePicker}
          onOpenRoleDetail={onOpenRoleDetail}
          onBulkRemoveRoleIds={onBulkRemoveRoleIds}
        />
      ),
      flushContent: true,
    },
  ],
  auditSources: {
    primaryEntity: {
      key: "user",
      entity: "User",
      model: "audit.logs",
      label: "Usuário",
      fieldLabels: {
        name: "Nome",
        email: "Email",
        phone: "Telefone",
        bio: "Bio",
        avatarUrl: "Foto",
        isActive: "Status",
        mfaTotpEnabled: "MFA",
      },
      resolveEntityId: ({ user }) => user.id,
      valueFormatters: {
        isActive: (value) => (value ? "Ativo" : "Inativo"),
        mfaTotpEnabled: (value) => (value ? "Ativo" : "Inativo"),
        avatarUrl: (value) => (value ? "Foto definida" : "Sem foto"),
      },
    },
    sort: [{ field: "createdAt", direction: "desc" }],
    pagination: { limit: 120 },
  },
};

export const adminRoleDetailLayout: DetailLayoutConfig<AdminRoleDetailLayoutContext> = {
  editing: AUTO_EDITING,
  mainTab: true,
  header: {
    title: ({ role }) => role.name,
  },
  main: ({
    draft,
    canEdit,
    onDraftChange,
    onCommitField,
  }) => (
    <RoleForm
      draft={draft}
      canEdit={canEdit}
      onDraftChange={onDraftChange}
      onCommitField={onCommitField}
    />
  ),
  side: ({
    draft,
    canEdit,
    canAudit,
    detailAudit,
    auditVisibleCount,
    onAuditVisibleCountChange,
    onDraftChange,
    onCommitField,
  }) => (
    <RoleSide
      draft={draft}
      canEdit={canEdit}
      canAudit={canAudit}
      detailAudit={detailAudit}
      auditVisibleCount={auditVisibleCount}
      onAuditVisibleCountChange={onAuditVisibleCountChange}
      onDraftChange={onDraftChange}
      onCommitField={onCommitField}
    />
  ),
  tabTemplates: [
    {
      key: "permissions",
      label: "Permissões",
      badge: ({ selectedPermissionRecords }) => selectedPermissionRecords.length,
      content: ({ selectedPermissionRecords, canEdit, onOpenPermissionPicker, onBulkRemovePermissionKeys }) => (
        <AdminRolePermissionsSection
          rows={selectedPermissionRecords}
          canEdit={canEdit}
          onOpenPermissionPicker={onOpenPermissionPicker}
          onBulkRemovePermissionKeys={onBulkRemovePermissionKeys}
        />
      ),
      flushContent: true,
    },
  ],
  auditSources: {
    primaryEntity: {
      key: "role",
      entity: "Role",
      model: "audit.logs",
      label: "Perfil",
      fieldLabels: {
        name: "Perfil",
        description: "Descrição",
      },
      resolveEntityId: ({ role }) => role.id,
    },
    sort: [{ field: "createdAt", direction: "desc" }],
    pagination: { limit: 120 },
  },
};

export const adminAuditDetailLayout: DetailLayoutConfig<AdminAuditDetailLayoutContext> = {
  mainTab: true,
  header: {
    title: ({ record }) =>
      `${resolveAuditEntityLabel(record.entity)} • ${resolveAuditActionLabel(record.action)}`,
  },
  main: (context) => <AuditDetailMain {...context} />,
};
