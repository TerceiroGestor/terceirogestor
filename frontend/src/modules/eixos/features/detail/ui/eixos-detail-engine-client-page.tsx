"use client";

import * as React from "react";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useRegisterUsageDocumentation } from "@/components/UsageDocumentation/UsageDocumentationProvider";
import { buildUsageDocumentationItems } from "@/components/UsageDocumentation/usage-documentation.helpers";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/features/auth/auth-context";
import { useCurrentUser } from "@/features/auth/current-user-context";
import { getTenantSlugFromPath, withTenantPath } from "@/lib/tenant-path";
import type { ApiEixo } from "@/modules/eixos/api";
import { EIXOS_ROUTES, eixosDetailModuleDefinition } from "@/modules/eixos/config/eixos-module-contract";
import { type EixoDetailDraft, type EixosDetailLayoutContext } from "@/modules/eixos/config/eixos-detail-layout-contract";
import { EIXO_USAGE_TEXT } from "@/modules/eixos/shared/domain/eixos.constants";
import { createRestDataProvider } from "@/web-client/data-provider";
import { DetailShellEngine } from "@/web-client/detail/DetailShellEngine";
import { useDetailAutoSaveController } from "@/web-client/detail/useDetailAutoSaveController";
import {
  canUseModuleAction,
  getModuleDetailEditingConfig,
  hasModulePermission,
} from "@/web-client/registry/module-utils";

function buildDraft(eixo?: ApiEixo | null): EixoDetailDraft {
  return {
    name: eixo?.name ?? "",
    description: eixo?.description ?? "",
    isActive: eixo?.isActive ?? true,
  };
}

function normalizeDraft(draft: EixoDetailDraft): EixoDetailDraft {
  return {
    name: draft.name.trim(),
    description: draft.description.trim(),
    isActive: draft.isActive,
  };
}

function toPayload(draft: EixoDetailDraft) {
  const normalized = normalizeDraft(draft);
  return {
    name: normalized.name,
    description: normalized.description || null,
    isActive: normalized.isActive,
  };
}

export function EixosDetailEngineClientPage() {
  const params = useParams<{ id?: string }>();
  const { token } = useAuth();
  const { permissions } = useCurrentUser();
  const { toast } = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const tenantSlug = getTenantSlugFromPath(pathname) ?? "";

  const id = params?.id ? String(params.id) : "";
  const mode = id === "new" || pathname.endsWith("/eixos/new") ? "create" : "edit";
  const isEdit = mode === "edit";

  const canRead = hasModulePermission(eixosDetailModuleDefinition, "canRead", permissions);
  const canCreate = canUseModuleAction(eixosDetailModuleDefinition, "create", permissions);
  const canEdit = canUseModuleAction(eixosDetailModuleDefinition, "edit", permissions);
  const canAudit = canUseModuleAction(eixosDetailModuleDefinition, "audit", permissions);

  const canAccessPage = mode === "create" ? canCreate : canRead;
  const dataProvider = React.useMemo(() => createRestDataProvider({ token }), [token]);

  const [eixo, setEixo] = React.useState<ApiEixo | null>(null);
  const [draft, setDraft] = React.useState<EixoDetailDraft>(buildDraft(null));
  const [loading, setLoading] = React.useState(isEdit);
  const [busy, setBusy] = React.useState(false);
  const [auditVisibleCount, setAuditVisibleCount] = React.useState(24);

  const usageItems = React.useMemo(
    () => buildUsageDocumentationItems("eixos-detail", EIXO_USAGE_TEXT.detail.sections),
    [],
  );

  useRegisterUsageDocumentation({
    title: EIXO_USAGE_TEXT.detail.title,
    items: usageItems,
  });

  const persistDraft = React.useCallback(
    async (nextDraft: EixoDetailDraft) => {
      const updated = await dataProvider.update<ApiEixo>(
        eixosDetailModuleDefinition.queryAdapters.detailDataProvider?.model ?? "eixos.detail",
        id,
        toPayload(nextDraft),
      );
      const savedDraft = buildDraft(updated);
      setEixo(updated);
      setDraft(savedDraft);
      return savedDraft;
    },
    [dataProvider, id],
  );

  const autoSave = useDetailAutoSaveController<EixoDetailDraft>({
    draft,
    enabled: isEdit && canEdit,
    config: getModuleDetailEditingConfig(eixosDetailModuleDefinition),
    normalizeDraft,
    onSave: persistDraft,
    onError: (error) => {
      const message =
        error && typeof error === "object" && "message" in error
          ? String((error as { message?: string }).message)
          : "Falha ao salvar eixo.";
      toast({ variant: "destructive", title: "Falha ao salvar", description: message });
    },
  });
  const { saving: autoSaving, replaceSavedDraft, commitField } = autoSave;
  const saving = busy || autoSaving;

  React.useEffect(() => {
    setAuditVisibleCount(24);
  }, [id, mode]);

  React.useEffect(() => {
    if (!token || !canAccessPage || !isEdit || !id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    dataProvider
      .read<ApiEixo>("eixos.detail", id)
      .then((loaded) => {
        const nextDraft = buildDraft(loaded);
        setEixo(loaded);
        setDraft(nextDraft);
        replaceSavedDraft(nextDraft);
      })
      .catch((error) => {
        const message =
          error && typeof error === "object" && "message" in error
            ? String((error as { message?: string }).message)
            : "Falha ao carregar eixo.";
        toast({ variant: "destructive", title: "Falha ao carregar", description: message });
      })
      .finally(() => setLoading(false));
  }, [canAccessPage, dataProvider, id, isEdit, replaceSavedDraft, toast, token]);

  const handleCreate = React.useCallback(async () => {
    if (!canCreate) return;
    const payload = toPayload(draft);
    if (!payload.name) {
      toast({ variant: "destructive", title: "Dados inválidos", description: "Informe o nome do eixo." });
      return;
    }

    setBusy(true);
    try {
      const created = await dataProvider.create<ApiEixo>("eixos.detail", payload);
      toast({ variant: "success", title: "Eixo criado" });
      router.replace(withTenantPath(`${EIXOS_ROUTES.detail}/${created.id}`, tenantSlug));
    } catch (error) {
      const message =
        error && typeof error === "object" && "message" in error
          ? String((error as { message?: string }).message)
          : "Falha ao criar eixo.";
      toast({ variant: "destructive", title: "Falha ao criar", description: message });
    } finally {
      setBusy(false);
    }
  }, [canCreate, dataProvider, draft, router, tenantSlug, toast]);

  const context = React.useMemo<EixosDetailLayoutContext>(
    () => ({
      mode,
      readOnly: mode === "create" ? !canCreate : !canEdit,
      canAudit,
      eixo,
      draft,
      setDraft,
      onCommitField: (field, nextValue) => void commitField(field, nextValue),
      auditVisibleCount,
      onAuditVisibleCountChange: setAuditVisibleCount,
    }),
    [auditVisibleCount, canAudit, canCreate, canEdit, commitField, draft, eixo, mode],
  );

  if (!canAccessPage) {
    return <div className="px-4 py-6 text-sm text-muted-foreground">Sem permissão.</div>;
  }

  const headerTitle = mode === "create" ? "Novo eixo" : eixo?.name || draft.name || "Eixo";

  return (
    <DetailShellEngine<EixosDetailLayoutContext>
      moduleDefinition={eixosDetailModuleDefinition}
      context={context}
      dataProvider={dataProvider}
      auditEnabled={canAudit}
      mode={mode}
      headerTitle={headerTitle}
      saving={saving}
      loading={loading}
      readOnly={context.readOnly}
      onSave={mode === "create" ? handleCreate : undefined}
      onClose={() => router.push(withTenantPath(EIXOS_ROUTES.list, tenantSlug))}
      breadcrumbTitle={headerTitle}
      breadcrumbItems={[
        { label: "Eixos", href: EIXOS_ROUTES.list },
        ...(mode === "edit" ? [{ label: headerTitle }] : []),
      ]}
    />
  );
}
