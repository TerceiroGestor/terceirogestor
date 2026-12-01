"use client";

import * as React from "react";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useRegisterUsageDocumentation } from "@/components/UsageDocumentation/UsageDocumentationProvider";
import { buildUsageDocumentationItems } from "@/components/UsageDocumentation/usage-documentation.helpers";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/features/auth/auth-context";
import { useCurrentUser } from "@/features/auth/current-user-context";
import { getTenantSlugFromPath, withTenantPath } from "@/lib/tenant-path";
import type { ApiPercurso } from "@/modules/percursos/api";
import { PERCURSOS_ROUTES, percursosDetailModuleDefinition } from "@/modules/percursos/config/percursos-module-contract";
import {
  type PercursoDetailDraft,
  type PercursosDetailLayoutContext,
} from "@/modules/percursos/config/percursos-detail-layout-contract";
import { PERCURSO_USAGE_TEXT } from "@/modules/percursos/shared/domain/percursos.constants";
import { createRestDataProvider } from "@/web-client/data-provider";
import { DetailShellEngine } from "@/web-client/detail/DetailShellEngine";
import { useDetailAutoSaveController } from "@/web-client/detail/useDetailAutoSaveController";
import {
  canUseModuleAction,
  getModuleDetailEditingConfig,
  hasModulePermission,
} from "@/web-client/registry/module-utils";

function buildDraft(percurso?: ApiPercurso | null): PercursoDetailDraft {
  return {
    eixoId: percurso?.eixoId ?? "",
    name: percurso?.name ?? "",
    description: percurso?.description ?? "",
    sensitive: percurso?.sensitive ?? false,
    isActive: percurso?.isActive ?? true,
  };
}

function normalizeDraft(draft: PercursoDetailDraft): PercursoDetailDraft {
  return {
    eixoId: draft.eixoId,
    name: draft.name.trim(),
    description: draft.description.trim(),
    sensitive: draft.sensitive,
    isActive: draft.isActive,
  };
}

function toPayload(draft: PercursoDetailDraft) {
  const normalized = normalizeDraft(draft);
  return {
    eixoId: normalized.eixoId,
    name: normalized.name,
    description: normalized.description || null,
    sensitive: normalized.sensitive,
    isActive: normalized.isActive,
  };
}

export function PercursosDetailEngineClientPage() {
  const params = useParams<{ id?: string }>();
  const { token } = useAuth();
  const { permissions } = useCurrentUser();
  const { toast } = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const tenantSlug = getTenantSlugFromPath(pathname) ?? "";

  const id = params?.id ? String(params.id) : "";
  const mode = id === "new" || pathname.endsWith("/percursos/new") ? "create" : "edit";
  const isEdit = mode === "edit";

  const canRead = hasModulePermission(percursosDetailModuleDefinition, "canRead", permissions);
  const canCreate = canUseModuleAction(percursosDetailModuleDefinition, "create", permissions);
  const canEdit = canUseModuleAction(percursosDetailModuleDefinition, "edit", permissions);
  const canAudit = canUseModuleAction(percursosDetailModuleDefinition, "audit", permissions);

  const canAccessPage = mode === "create" ? canCreate : canRead;
  const dataProvider = React.useMemo(() => createRestDataProvider({ token }), [token]);

  const [percurso, setPercurso] = React.useState<ApiPercurso | null>(null);
  const [draft, setDraft] = React.useState<PercursoDetailDraft>(buildDraft(null));
  const [loading, setLoading] = React.useState(isEdit);
  const [busy, setBusy] = React.useState(false);
  const [auditVisibleCount, setAuditVisibleCount] = React.useState(24);

  const usageItems = React.useMemo(
    () => buildUsageDocumentationItems("percursos-detail", PERCURSO_USAGE_TEXT.detail.sections),
    [],
  );

  useRegisterUsageDocumentation({
    title: PERCURSO_USAGE_TEXT.detail.title,
    items: usageItems,
  });

  const persistDraft = React.useCallback(
    async (nextDraft: PercursoDetailDraft) => {
      const updated = await dataProvider.update<ApiPercurso>(
        percursosDetailModuleDefinition.queryAdapters.detailDataProvider?.model ?? "percursos.detail",
        id,
        toPayload(nextDraft),
      );
      const savedDraft = buildDraft(updated);
      setPercurso(updated);
      setDraft(savedDraft);
      return savedDraft;
    },
    [dataProvider, id],
  );

  const autoSave = useDetailAutoSaveController<PercursoDetailDraft>({
    draft,
    enabled: isEdit && canEdit,
    config: getModuleDetailEditingConfig(percursosDetailModuleDefinition),
    normalizeDraft,
    onSave: persistDraft,
    onError: (error) => {
      const message =
        error && typeof error === "object" && "message" in error
          ? String((error as { message?: string }).message)
          : "Falha ao salvar percurso.";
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
      .read<ApiPercurso>("percursos.detail", id)
      .then((loaded) => {
        const nextDraft = buildDraft(loaded);
        setPercurso(loaded);
        setDraft(nextDraft);
        replaceSavedDraft(nextDraft);
      })
      .catch((error) => {
        const message =
          error && typeof error === "object" && "message" in error
            ? String((error as { message?: string }).message)
            : "Falha ao carregar percurso.";
        toast({ variant: "destructive", title: "Falha ao carregar", description: message });
      })
      .finally(() => setLoading(false));
  }, [canAccessPage, dataProvider, id, isEdit, replaceSavedDraft, toast, token]);

  const handleCreate = React.useCallback(async () => {
    if (!canCreate) return;
    const payload = toPayload(draft);
    if (!payload.name) {
      toast({ variant: "destructive", title: "Dados inválidos", description: "Informe o nome do percurso." });
      return;
    }
    if (!payload.eixoId) {
      toast({ variant: "destructive", title: "Dados inválidos", description: "Selecione o Eixo." });
      return;
    }

    setBusy(true);
    try {
      const created = await dataProvider.create<ApiPercurso>("percursos.detail", payload);
      toast({ variant: "success", title: "Percurso criado" });
      router.replace(withTenantPath(`${PERCURSOS_ROUTES.detail}/${created.id}`, tenantSlug));
    } catch (error) {
      const message =
        error && typeof error === "object" && "message" in error
          ? String((error as { message?: string }).message)
          : "Falha ao criar percurso.";
      toast({ variant: "destructive", title: "Falha ao criar", description: message });
    } finally {
      setBusy(false);
    }
  }, [canCreate, dataProvider, draft, router, tenantSlug, toast]);

  const context = React.useMemo<PercursosDetailLayoutContext>(
    () => ({
      mode,
      readOnly: mode === "create" ? !canCreate : !canEdit,
      canAudit,
      percurso,
      draft,
      setDraft,
      onCommitField: (field, nextValue) => void commitField(field, nextValue),
      auditVisibleCount,
      onAuditVisibleCountChange: setAuditVisibleCount,
    }),
    [auditVisibleCount, canAudit, canCreate, canEdit, commitField, draft, percurso, mode],
  );

  if (!canAccessPage) {
    return <div className="px-4 py-6 text-sm text-muted-foreground">Sem permissão.</div>;
  }

  const headerTitle = mode === "create" ? "Novo percurso" : percurso?.name || draft.name || "Percurso";

  return (
    <DetailShellEngine<PercursosDetailLayoutContext>
      moduleDefinition={percursosDetailModuleDefinition}
      context={context}
      dataProvider={dataProvider}
      auditEnabled={canAudit}
      mode={mode}
      headerTitle={headerTitle}
      saving={saving}
      loading={loading}
      readOnly={context.readOnly}
      onSave={mode === "create" ? handleCreate : undefined}
      onClose={() => router.push(withTenantPath(PERCURSOS_ROUTES.list, tenantSlug))}
      breadcrumbTitle={headerTitle}
      breadcrumbItems={[
        { label: "Percursos", href: PERCURSOS_ROUTES.list },
        ...(mode === "edit" ? [{ label: headerTitle }] : []),
      ]}
    />
  );
}
