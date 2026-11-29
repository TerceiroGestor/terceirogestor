"use client";

import * as React from "react";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useRegisterUsageDocumentation } from "@/components/UsageDocumentation/UsageDocumentationProvider";
import { buildUsageDocumentationItems } from "@/components/UsageDocumentation/usage-documentation.helpers";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/features/auth/auth-context";
import { useCurrentUser } from "@/features/auth/current-user-context";
import { getTenantSlugFromPath, withTenantPath } from "@/lib/tenant-path";
import type { ApiPendencia } from "@/modules/pendencias/api";
import {
  PENDENCIAS_ROUTES,
  pendenciasDetailModuleDefinition,
} from "@/modules/pendencias/config/pendencias-module-contract";
import {
  type PendenciaDetailDraft,
  type PendenciasDetailLayoutContext,
} from "@/modules/pendencias/config/pendencias-detail-layout-contract";
import { PENDENCIA_USAGE_TEXT } from "@/modules/pendencias/shared/domain/pendencias.constants";
import { createRestDataProvider } from "@/web-client/data-provider";
import { DetailShellEngine } from "@/web-client/detail/DetailShellEngine";
import { useDetailAutoSaveController } from "@/web-client/detail/useDetailAutoSaveController";
import {
  canUseModuleAction,
  getModuleDetailEditingConfig,
  hasModulePermission,
} from "@/web-client/registry/module-utils";

function buildDraft(pendencia?: ApiPendencia | null): PendenciaDetailDraft {
  return {
    status: pendencia?.status ?? "ABERTA",
    assignedToUserId: pendencia?.assignedToUserId ?? "",
    resolutionNotes: pendencia?.resolutionNotes ?? "",
  };
}

function normalizeDraft(draft: PendenciaDetailDraft): PendenciaDetailDraft {
  return {
    status: draft.status,
    assignedToUserId: draft.assignedToUserId ?? "",
    resolutionNotes: draft.resolutionNotes.trim(),
  };
}

function toPayload(draft: PendenciaDetailDraft) {
  const normalized = normalizeDraft(draft);
  return {
    status: normalized.status,
    assignedToUserId: normalized.assignedToUserId || null,
    resolutionNotes: normalized.resolutionNotes || null,
  };
}

export function PendenciasDetailEngineClientPage() {
  const params = useParams<{ id?: string }>();
  const { token } = useAuth();
  const { permissions } = useCurrentUser();
  const { toast } = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const tenantSlug = getTenantSlugFromPath(pathname) ?? "";

  const id = params?.id ? String(params.id) : "";

  const canRead = hasModulePermission(pendenciasDetailModuleDefinition, "canRead", permissions);
  const canEdit = canUseModuleAction(pendenciasDetailModuleDefinition, "edit", permissions);
  const canAudit = canUseModuleAction(pendenciasDetailModuleDefinition, "audit", permissions);

  const dataProvider = React.useMemo(() => createRestDataProvider({ token }), [token]);

  const [pendencia, setPendencia] = React.useState<ApiPendencia | null>(null);
  const [draft, setDraft] = React.useState<PendenciaDetailDraft>(buildDraft(null));
  const [loading, setLoading] = React.useState(true);
  const [auditVisibleCount, setAuditVisibleCount] = React.useState(24);

  const usageItems = React.useMemo(
    () => buildUsageDocumentationItems("pendencias-detail", PENDENCIA_USAGE_TEXT.detail.sections),
    [],
  );

  useRegisterUsageDocumentation({
    title: PENDENCIA_USAGE_TEXT.detail.title,
    items: usageItems,
  });

  const persistDraft = React.useCallback(
    async (nextDraft: PendenciaDetailDraft) => {
      const updated = await dataProvider.update<ApiPendencia>(
        pendenciasDetailModuleDefinition.queryAdapters.detailDataProvider?.model ?? "pendencias.detail",
        id,
        toPayload(nextDraft),
      );
      const savedDraft = buildDraft(updated);
      setPendencia(updated);
      setDraft(savedDraft);
      return savedDraft;
    },
    [dataProvider, id],
  );

  const autoSave = useDetailAutoSaveController<PendenciaDetailDraft>({
    draft,
    enabled: canEdit,
    config: getModuleDetailEditingConfig(pendenciasDetailModuleDefinition),
    normalizeDraft,
    onSave: persistDraft,
    onError: (error) => {
      const message =
        error && typeof error === "object" && "message" in error
          ? String((error as { message?: string }).message)
          : "Falha ao salvar pendência.";
      toast({ variant: "destructive", title: "Falha ao salvar", description: message });
    },
  });
  const { saving, replaceSavedDraft, commitField } = autoSave;

  React.useEffect(() => {
    setAuditVisibleCount(24);
  }, [id]);

  React.useEffect(() => {
    if (!token || !canRead || !id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    dataProvider
      .read<ApiPendencia>("pendencias.detail", id)
      .then((loaded) => {
        const nextDraft = buildDraft(loaded);
        setPendencia(loaded);
        setDraft(nextDraft);
        replaceSavedDraft(nextDraft);
      })
      .catch((error) => {
        const message =
          error && typeof error === "object" && "message" in error
            ? String((error as { message?: string }).message)
            : "Falha ao carregar pendência.";
        toast({ variant: "destructive", title: "Falha ao carregar", description: message });
      })
      .finally(() => setLoading(false));
  }, [canRead, dataProvider, id, replaceSavedDraft, toast, token]);

  const context = React.useMemo<PendenciasDetailLayoutContext>(
    () => ({
      mode: "edit",
      readOnly: !canEdit,
      canAudit,
      token: token ?? "",
      pendencia,
      draft,
      setDraft,
      onCommitField: (field, nextValue) => void commitField(field, nextValue),
      auditVisibleCount,
      onAuditVisibleCountChange: setAuditVisibleCount,
    }),
    [auditVisibleCount, canAudit, canEdit, commitField, draft, pendencia, token],
  );

  if (!canRead) {
    return <div className="px-4 py-6 text-sm text-muted-foreground">Sem permissão.</div>;
  }

  const headerTitle = pendencia?.title || "Pendência";

  return (
    <DetailShellEngine<PendenciasDetailLayoutContext>
      moduleDefinition={pendenciasDetailModuleDefinition}
      context={context}
      dataProvider={dataProvider}
      auditEnabled={canAudit}
      mode="edit"
      headerTitle={headerTitle}
      saving={saving}
      loading={loading}
      readOnly={context.readOnly}
      onClose={() => router.push(withTenantPath(PENDENCIAS_ROUTES.list, tenantSlug))}
      breadcrumbTitle={headerTitle}
      breadcrumbItems={[
        { label: "Pendências", href: PENDENCIAS_ROUTES.list },
        { label: headerTitle },
      ]}
    />
  );
}
