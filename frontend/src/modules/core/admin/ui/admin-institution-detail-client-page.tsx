"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { ConfirmActionDialog } from "@/components/confirm-action-dialog";
import { useToast } from "@/components/ui/use-toast";
import { addTenantAttachment, deleteTenantAttachment } from "@/features/auth/api";
import { useAuth } from "@/features/auth/auth-context";
import { useCurrentUser } from "@/features/auth/current-user-context";
import { uploadTenantAttachment, uploadTenantLogo } from "@/features/uploads/api";
import { getTenantSlugFromPath, withTenantPath } from "@/lib/tenant-path";
import { createRestDataProvider } from "@/web-client/data-provider";
import { DetailShellEngine } from "@/web-client/detail/DetailShellEngine";
import {
  resumeDetailAutoSave,
  suspendDetailAutoSave,
} from "@/web-client/detail/detail-media-autosave-guard";
import { useDetailAutoSaveController } from "@/web-client/detail/useDetailAutoSaveController";
import {
  canUseModuleAction,
  getModuleDetailEditingConfig,
  hasModulePermission,
} from "@/web-client/registry/module-utils";
import { adminInstitutionModuleDefinition } from "@/modules/core/admin/config/admin-module-contract";
import type { AdminTenantLayoutContext } from "@/modules/core/admin/config/admin-detail-layouts";
import type { AdminTenantFormDraft, AdminTenantRecord } from "@/modules/core/admin/admin.types";
import { ADMIN_ROUTES } from "@/modules/core/admin/admin.constants";

function buildTenantDraft(record: AdminTenantRecord): AdminTenantFormDraft {
  return {
    name: record.name ?? "",
    slug: record.slug ?? "",
    cnpj: record.cnpj ?? "",
    startYear: record.startYear ? String(record.startYear) : "",
    description: record.description ?? "",
    logoUrl: record.logoUrl ?? null,
    logoFile: null,
    tags: record.tags ?? [],
    internalNotes: record.internalNotes ?? "",
  };
}

function normalizeTenantDraft(draft: AdminTenantFormDraft): AdminTenantFormDraft {
  return {
    name: draft.name.trim(),
    slug: draft.slug.trim(),
    cnpj: draft.cnpj.trim(),
    startYear: draft.startYear.trim(),
    description: draft.description.trim(),
    logoUrl: draft.logoUrl?.trim() || null,
    logoFile: draft.logoFile ?? null,
    tags: draft.tags,
    internalNotes: draft.internalNotes,
  };
}

export function AdminInstitutionDetailClientPage() {
  const { token, isLoading: authLoading } = useAuth();
  const { permissions, isLoading: userLoading } = useCurrentUser();
  const { toast } = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const tenantSlug = getTenantSlugFromPath(pathname);
  const dataProvider = React.useMemo(() => createRestDataProvider({ token }), [token]);
  const canRead = hasModulePermission(adminInstitutionModuleDefinition, "canRead", permissions);
  const canEdit = canUseModuleAction(adminInstitutionModuleDefinition, "edit", permissions);
  const canAudit = canUseModuleAction(adminInstitutionModuleDefinition, "audit", permissions);

  const [record, setRecord] = React.useState<AdminTenantRecord | null>(null);
  const [draft, setDraft] = React.useState<AdminTenantFormDraft | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [logoUploading, setLogoUploading] = React.useState(false);
  const [attachmentUploading, setAttachmentUploading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [auditVisibleCount, setAuditVisibleCount] = React.useState(24);
  const [attachmentPendingDeleteId, setAttachmentPendingDeleteId] = React.useState<string | null>(null);
  const attachmentInputRef = React.useRef<HTMLInputElement | null>(null);

  const persistDraft = React.useCallback(
    async (nextDraft: AdminTenantFormDraft) => {
      if (!canEdit || !token) {
        return nextDraft;
      }

      const normalized = normalizeTenantDraft(nextDraft);
      let logoUrl = normalized.logoUrl ?? undefined;
      if (normalized.logoFile) {
        const uploaded = await uploadTenantLogo(token, normalized.logoFile);
        logoUrl = uploaded.path;
      }

      const updated = await dataProvider.update<AdminTenantRecord>(
        adminInstitutionModuleDefinition.queryAdapters.detailDataProvider?.model ?? "admin.tenant",
        "singleton",
        {
          name: normalized.name,
          slug: normalized.slug || undefined,
          cnpj: normalized.cnpj || undefined,
          startYear: normalized.startYear ? Number(normalized.startYear) : undefined,
          description: normalized.description || undefined,
          logoUrl,
          tags: normalized.tags,
          internalNotes: normalized.internalNotes,
        },
      );
      const savedDraft = buildTenantDraft(updated);
      setRecord(updated);
      setDraft(savedDraft);
      return savedDraft;
    },
    [canEdit, dataProvider, token],
  );

  const autoSave = useDetailAutoSaveController<AdminTenantFormDraft>({
    draft,
    enabled: Boolean(record) && canEdit && Boolean(token),
    config: getModuleDetailEditingConfig(adminInstitutionModuleDefinition),
    normalizeDraft: normalizeTenantDraft,
    onSave: persistDraft,
    onError: (nextError) => {
      const message =
        nextError && typeof nextError === "object" && "message" in nextError
          ? String((nextError as { message?: string }).message)
          : "Falha ao salvar instituicao.";
      setError(message);
      toast({ variant: "destructive", title: "Falha ao salvar", description: message });
    },
  });
  const { saving, replaceSavedDraft, commitField } = autoSave;

  React.useEffect(() => {
    if (authLoading || userLoading) {
      setLoading(true);
      return;
    }
    if (!token || !canRead) {
      setRecord(null);
      setDraft(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    void dataProvider
      .read<AdminTenantRecord>(
        adminInstitutionModuleDefinition.queryAdapters.detailDataProvider?.model ?? "admin.tenant",
        "singleton",
      )
      .then((response) => {
        if (cancelled) return;
        const nextDraft = buildTenantDraft(response);
        setRecord(response);
        setDraft(nextDraft);
        replaceSavedDraft(nextDraft);
      })
      .catch((nextError) => {
        const message =
          nextError && typeof nextError === "object" && "message" in nextError
            ? String((nextError as { message?: string }).message)
            : "Falha ao carregar instituicao.";
        if (!cancelled) {
          setRecord(null);
          setDraft(null);
          setError(message);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, canRead, dataProvider, replaceSavedDraft, token, userLoading]);

  const handleDraftChange = React.useCallback<
    React.Dispatch<React.SetStateAction<AdminTenantFormDraft>>
  >((next) => {
    setDraft((previous) =>
      previous
        ? typeof next === "function"
          ? (next as (prevState: AdminTenantFormDraft) => AdminTenantFormDraft)(previous)
          : next
        : previous,
    );
  }, []);

  const handleLogoUpdate = React.useCallback(
    async (file: File | null) => {
      if (!record || !canEdit || !token) {
        return;
      }

      setLogoUploading(true);
      setError(null);

      try {
        const logoUrl = file ? (await uploadTenantLogo(token, file)).path : "";
        const updated = await dataProvider.update<AdminTenantRecord>(
          adminInstitutionModuleDefinition.queryAdapters.detailDataProvider?.model ?? "admin.tenant",
          "singleton",
          { logoUrl },
        );
        const nextDraft = buildTenantDraft(updated);
        setRecord(updated);
        setDraft(nextDraft);
        replaceSavedDraft(nextDraft);
      } catch (nextError) {
        const message =
          nextError && typeof nextError === "object" && "message" in nextError
            ? String((nextError as { message?: string }).message)
            : "Falha ao atualizar logo.";
        setError(message);
        toast({ variant: "destructive", title: "Falha ao atualizar logo", description: message });
      } finally {
        setLogoUploading(false);
      }
    },
    [canEdit, dataProvider, record, replaceSavedDraft, toast, token],
  );

  const handleSelectAttachment = React.useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (!file || !token || !canEdit) {
        resumeDetailAutoSave();
        return;
      }

      setAttachmentUploading(true);
      setError(null);
      try {
        const uploaded = await uploadTenantAttachment(token, file);
        const updated = await addTenantAttachment(token, {
          label: uploaded.originalName?.trim() || file.name.trim() || "Anexo",
          filePath: uploaded.path,
          mimeType: uploaded.mimeType ?? file.type ?? null,
          fileSizeBytes: uploaded.size ?? file.size,
        });
        const nextDraft = buildTenantDraft(updated);
        setRecord(updated);
        setDraft(nextDraft);
        replaceSavedDraft(nextDraft);
      } catch (nextError) {
        const message =
          nextError && typeof nextError === "object" && "message" in nextError
            ? String((nextError as { message?: string }).message)
            : "Falha ao enviar anexo.";
        toast({ variant: "destructive", title: "Falha ao enviar", description: message });
      } finally {
        setAttachmentUploading(false);
        resumeDetailAutoSave();
      }
    },
    [canEdit, replaceSavedDraft, toast, token],
  );

  const handleDeleteAttachment = React.useCallback(
    async (attachmentId: string) => {
      if (!token || !canEdit) return;

      setAttachmentUploading(true);
      setError(null);
      try {
        const updated = await deleteTenantAttachment(token, attachmentId);
        const nextDraft = buildTenantDraft(updated);
        setRecord(updated);
        setDraft(nextDraft);
        replaceSavedDraft(nextDraft);
      } catch (nextError) {
        const message =
          nextError && typeof nextError === "object" && "message" in nextError
            ? String((nextError as { message?: string }).message)
            : "Falha ao excluir anexo.";
        toast({ variant: "destructive", title: "Falha ao excluir", description: message });
      } finally {
        setAttachmentUploading(false);
      }
    },
    [canEdit, replaceSavedDraft, toast, token],
  );

  if (!canRead) {
    return <div className="px-4 py-6 text-sm text-muted-foreground">Voce nao tem permissao para acessar esta area.</div>;
  }

  if (loading) {
    return <div className="px-4 py-6 text-sm text-muted-foreground">Carregando instituicao...</div>;
  }

  if (error && (!record || !draft)) {
    return <div className="px-4 py-6 text-sm text-destructive">{error}</div>;
  }

  if (!record || !draft) {
    return <div className="px-4 py-6 text-sm text-muted-foreground">Instituicao nao encontrada.</div>;
  }

  const context: AdminTenantLayoutContext = {
    record,
    draft,
    canEdit,
    canAudit,
    logoUploading,
    attachmentUploading,
    auditVisibleCount,
    onAuditVisibleCountChange: setAuditVisibleCount,
    onDraftChange: handleDraftChange,
    onCommitField: commitField,
    onLogoFileChange: (file) => handleLogoUpdate(file),
    onUploadAttachment: () => {
      suspendDetailAutoSave();
      attachmentInputRef.current?.click();
    },
    onDeleteAttachment: (attachmentId) => setAttachmentPendingDeleteId(attachmentId),
  };

  return (
    <>
      <input
        ref={attachmentInputRef}
        type="file"
        className="hidden"
        onChange={handleSelectAttachment}
      />

      <ConfirmActionDialog
        open={Boolean(attachmentPendingDeleteId)}
        onOpenChange={(open) => {
          if (!open) setAttachmentPendingDeleteId(null);
        }}
        title="Excluir anexo"
        description="Tem certeza que deseja excluir este anexo? Essa ação não pode ser desfeita."
        confirmLabel="Excluir"
        onConfirm={async () => {
          if (attachmentPendingDeleteId) {
            await handleDeleteAttachment(attachmentPendingDeleteId);
          }
          setAttachmentPendingDeleteId(null);
        }}
      />

      {error ? <div className="px-4 pt-4 text-sm text-destructive">{error}</div> : null}

      <DetailShellEngine<AdminTenantLayoutContext>
        moduleDefinition={adminInstitutionModuleDefinition}
        context={context}
        dataProvider={dataProvider}
        auditEnabled={canAudit}
        mode="edit"
        headerTitle={record.name}
        saving={saving || logoUploading || attachmentUploading}
        readOnly={!canEdit}
        onClose={() => router.push(withTenantPath(ADMIN_ROUTES.overview, tenantSlug))}
        breadcrumbTitle="Instituicao"
        breadcrumbItems={[
          { label: "Geral", href: ADMIN_ROUTES.overview },
          { label: "Instituicao" },
        ]}
      />
    </>
  );
}
