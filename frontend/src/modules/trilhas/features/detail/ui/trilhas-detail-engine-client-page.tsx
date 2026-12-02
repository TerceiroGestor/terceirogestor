"use client";

import * as React from "react";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useRegisterUsageDocumentation } from "@/components/UsageDocumentation/UsageDocumentationProvider";
import { buildUsageDocumentationItems } from "@/components/UsageDocumentation/usage-documentation.helpers";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/features/auth/auth-context";
import { useCurrentUser } from "@/features/auth/current-user-context";
import { getTenantSlugFromPath, withTenantPath } from "@/lib/tenant-path";
import type { ApiNivel } from "@/modules/trilhas/api";
import { TRILHAS_ROUTES, trilhasDetailModuleDefinition } from "@/modules/trilhas/config/trilhas-module-contract";
import {
  type NivelDetailDraft,
  type NivelDetailLayoutContext,
} from "@/modules/trilhas/config/trilhas-detail-layout-contract";
import { NIVEL_USAGE_TEXT } from "@/modules/trilhas/shared/domain/trilhas.constants";
import { createRestDataProvider } from "@/web-client/data-provider";
import { DetailShellEngine } from "@/web-client/detail/DetailShellEngine";
import { useDetailAutoSaveController } from "@/web-client/detail/useDetailAutoSaveController";
import {
  canUseModuleAction,
  getModuleDetailEditingConfig,
  hasModulePermission,
} from "@/web-client/registry/module-utils";

function buildDraft(nivel?: ApiNivel | null): NivelDetailDraft {
  return {
    eixoId: nivel?.eixoId ?? "",
    name: nivel?.name ?? "",
    description: nivel?.description ?? "",
    order: nivel?.order != null ? String(nivel.order) : "",
    ageMin: nivel?.ageMin != null ? String(nivel.ageMin) : "",
    ageMax: nivel?.ageMax != null ? String(nivel.ageMax) : "",
    isActive: nivel?.isActive ?? true,
  };
}

function normalizeDraft(draft: NivelDetailDraft): NivelDetailDraft {
  return {
    eixoId: draft.eixoId,
    name: draft.name.trim(),
    description: draft.description.trim(),
    order: draft.order.trim(),
    ageMin: draft.ageMin.trim(),
    ageMax: draft.ageMax.trim(),
    isActive: draft.isActive,
  };
}

function toPayload(draft: NivelDetailDraft) {
  const normalized = normalizeDraft(draft);
  const order = normalized.order ? Number.parseInt(normalized.order, 10) : null;
  const ageMin = normalized.ageMin ? Number.parseInt(normalized.ageMin, 10) : null;
  const ageMax = normalized.ageMax ? Number.parseInt(normalized.ageMax, 10) : null;
  return {
    eixoId: normalized.eixoId,
    name: normalized.name,
    description: normalized.description || null,
    order: order && Number.isFinite(order) ? order : null,
    ageMin: ageMin !== null && Number.isFinite(ageMin) ? ageMin : null,
    ageMax: ageMax !== null && Number.isFinite(ageMax) ? ageMax : null,
    isActive: normalized.isActive,
  };
}

export function TrilhasDetailEngineClientPage() {
  const params = useParams<{ id?: string }>();
  const { token } = useAuth();
  const { permissions } = useCurrentUser();
  const { toast } = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const tenantSlug = getTenantSlugFromPath(pathname) ?? "";

  const id = params?.id ? String(params.id) : "";
  const mode = id === "new" || pathname.endsWith("/trilhas/new") ? "create" : "edit";
  const isEdit = mode === "edit";

  const canRead = hasModulePermission(trilhasDetailModuleDefinition, "canRead", permissions);
  const canCreate = canUseModuleAction(trilhasDetailModuleDefinition, "create", permissions);
  const canEdit = canUseModuleAction(trilhasDetailModuleDefinition, "edit", permissions);
  const canAudit = canUseModuleAction(trilhasDetailModuleDefinition, "audit", permissions);

  const canAccessPage = mode === "create" ? canCreate : canRead;
  const dataProvider = React.useMemo(() => createRestDataProvider({ token }), [token]);

  const [nivel, setNivel] = React.useState<ApiNivel | null>(null);
  const [draft, setDraft] = React.useState<NivelDetailDraft>(buildDraft(null));
  const [loading, setLoading] = React.useState(isEdit);
  const [busy, setBusy] = React.useState(false);
  const [auditVisibleCount, setAuditVisibleCount] = React.useState(24);

  const usageItems = React.useMemo(
    () => buildUsageDocumentationItems("trilhas-detail", NIVEL_USAGE_TEXT.detail.sections),
    [],
  );

  useRegisterUsageDocumentation({
    title: NIVEL_USAGE_TEXT.detail.title,
    items: usageItems,
  });

  const persistDraft = React.useCallback(
    async (nextDraft: NivelDetailDraft) => {
      const updated = await dataProvider.update<ApiNivel>(
        trilhasDetailModuleDefinition.queryAdapters.detailDataProvider?.model ?? "trilhas.detail",
        id,
        toPayload(nextDraft),
      );
      const savedDraft = buildDraft(updated);
      setNivel(updated);
      setDraft(savedDraft);
      return savedDraft;
    },
    [dataProvider, id],
  );

  const autoSave = useDetailAutoSaveController<NivelDetailDraft>({
    draft,
    enabled: isEdit && canEdit,
    config: getModuleDetailEditingConfig(trilhasDetailModuleDefinition),
    normalizeDraft,
    onSave: persistDraft,
    onError: (error) => {
      const message =
        error && typeof error === "object" && "message" in error
          ? String((error as { message?: string }).message)
          : "Falha ao salvar nível.";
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
      .read<ApiNivel>("trilhas.detail", id)
      .then((loaded) => {
        const nextDraft = buildDraft(loaded);
        setNivel(loaded);
        setDraft(nextDraft);
        replaceSavedDraft(nextDraft);
      })
      .catch((error) => {
        const message =
          error && typeof error === "object" && "message" in error
            ? String((error as { message?: string }).message)
            : "Falha ao carregar nível.";
        toast({ variant: "destructive", title: "Falha ao carregar", description: message });
      })
      .finally(() => setLoading(false));
  }, [canAccessPage, dataProvider, id, isEdit, replaceSavedDraft, toast, token]);

  const handleCreate = React.useCallback(async () => {
    if (!canCreate) return;
    const payload = toPayload(draft);
    if (!payload.name) {
      toast({ variant: "destructive", title: "Dados inválidos", description: "Informe o nome do nível." });
      return;
    }
    if (!payload.eixoId) {
      toast({ variant: "destructive", title: "Dados inválidos", description: "Selecione o Eixo." });
      return;
    }
    if (payload.order === null) {
      toast({ variant: "destructive", title: "Dados inválidos", description: "Informe a ordem do nível." });
      return;
    }

    setBusy(true);
    try {
      const created = await dataProvider.create<ApiNivel>("trilhas.detail", payload);
      toast({ variant: "success", title: "Nível criado" });
      router.replace(withTenantPath(`${TRILHAS_ROUTES.detail}/${created.id}`, tenantSlug));
    } catch (error) {
      const message =
        error && typeof error === "object" && "message" in error
          ? String((error as { message?: string }).message)
          : "Falha ao criar nível.";
      toast({ variant: "destructive", title: "Falha ao criar", description: message });
    } finally {
      setBusy(false);
    }
  }, [canCreate, dataProvider, draft, router, tenantSlug, toast]);

  const context = React.useMemo<NivelDetailLayoutContext>(
    () => ({
      mode,
      readOnly: mode === "create" ? !canCreate : !canEdit,
      canAudit,
      token: token ?? "",
      nivel,
      draft,
      setDraft,
      onCommitField: (field, nextValue) => void commitField(field, nextValue),
      auditVisibleCount,
      onAuditVisibleCountChange: setAuditVisibleCount,
    }),
    [auditVisibleCount, canAudit, canCreate, canEdit, commitField, draft, nivel, mode, token],
  );

  if (!canAccessPage) {
    return <div className="px-4 py-6 text-sm text-muted-foreground">Sem permissão.</div>;
  }

  const headerTitle = mode === "create" ? "Novo nível" : nivel?.name || draft.name || "Nível";

  return (
    <DetailShellEngine<NivelDetailLayoutContext>
      moduleDefinition={trilhasDetailModuleDefinition}
      context={context}
      dataProvider={dataProvider}
      auditEnabled={canAudit}
      mode={mode}
      headerTitle={headerTitle}
      saving={saving}
      loading={loading}
      readOnly={context.readOnly}
      onSave={mode === "create" ? handleCreate : undefined}
      onClose={() => router.push(withTenantPath(TRILHAS_ROUTES.list, tenantSlug))}
      breadcrumbTitle={headerTitle}
      breadcrumbItems={[
        { label: "Trilhas", href: TRILHAS_ROUTES.list },
        ...(mode === "edit" ? [{ label: headerTitle }] : []),
      ]}
    />
  );
}
