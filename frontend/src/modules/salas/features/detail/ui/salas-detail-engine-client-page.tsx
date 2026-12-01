"use client";

import * as React from "react";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useRegisterUsageDocumentation } from "@/components/UsageDocumentation/UsageDocumentationProvider";
import { buildUsageDocumentationItems } from "@/components/UsageDocumentation/usage-documentation.helpers";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/features/auth/auth-context";
import { useCurrentUser } from "@/features/auth/current-user-context";
import { getTenantSlugFromPath, withTenantPath } from "@/lib/tenant-path";
import type { ApiSala } from "@/modules/salas/api";
import { SALAS_ROUTES, salasDetailModuleDefinition } from "@/modules/salas/config/salas-module-contract";
import { type SalaDetailDraft, type SalasDetailLayoutContext } from "@/modules/salas/config/salas-detail-layout-contract";
import { SALA_USAGE_TEXT } from "@/modules/salas/shared/domain/salas.constants";
import { createRestDataProvider } from "@/web-client/data-provider";
import { DetailShellEngine } from "@/web-client/detail/DetailShellEngine";
import { useDetailAutoSaveController } from "@/web-client/detail/useDetailAutoSaveController";
import {
  canUseModuleAction,
  getModuleDetailEditingConfig,
  hasModulePermission,
} from "@/web-client/registry/module-utils";

function buildDraft(sala?: ApiSala | null): SalaDetailDraft {
  return {
    name: sala?.name ?? "",
    capacity: sala?.capacity != null ? String(sala.capacity) : "",
    isActive: sala?.isActive ?? true,
  };
}

function normalizeDraft(draft: SalaDetailDraft): SalaDetailDraft {
  return {
    name: draft.name.trim(),
    capacity: draft.capacity.trim(),
    isActive: draft.isActive,
  };
}

function toPayload(draft: SalaDetailDraft) {
  const normalized = normalizeDraft(draft);
  const capacity = normalized.capacity ? Number.parseInt(normalized.capacity, 10) : null;
  return {
    name: normalized.name,
    capacity: capacity && Number.isFinite(capacity) ? capacity : null,
    isActive: normalized.isActive,
  };
}

export function SalasDetailEngineClientPage() {
  const params = useParams<{ id?: string }>();
  const { token } = useAuth();
  const { permissions } = useCurrentUser();
  const { toast } = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const tenantSlug = getTenantSlugFromPath(pathname) ?? "";

  const id = params?.id ? String(params.id) : "";
  const mode = id === "new" || pathname.endsWith("/salas/new") ? "create" : "edit";
  const isEdit = mode === "edit";

  const canRead = hasModulePermission(salasDetailModuleDefinition, "canRead", permissions);
  const canCreate = canUseModuleAction(salasDetailModuleDefinition, "create", permissions);
  const canEdit = canUseModuleAction(salasDetailModuleDefinition, "edit", permissions);
  const canAudit = canUseModuleAction(salasDetailModuleDefinition, "audit", permissions);

  const canAccessPage = mode === "create" ? canCreate : canRead;
  const dataProvider = React.useMemo(() => createRestDataProvider({ token }), [token]);

  const [sala, setSala] = React.useState<ApiSala | null>(null);
  const [draft, setDraft] = React.useState<SalaDetailDraft>(buildDraft(null));
  const [loading, setLoading] = React.useState(isEdit);
  const [busy, setBusy] = React.useState(false);
  const [auditVisibleCount, setAuditVisibleCount] = React.useState(24);

  const usageItems = React.useMemo(
    () => buildUsageDocumentationItems("salas-detail", SALA_USAGE_TEXT.detail.sections),
    [],
  );

  useRegisterUsageDocumentation({
    title: SALA_USAGE_TEXT.detail.title,
    items: usageItems,
  });

  const persistDraft = React.useCallback(
    async (nextDraft: SalaDetailDraft) => {
      const updated = await dataProvider.update<ApiSala>(
        salasDetailModuleDefinition.queryAdapters.detailDataProvider?.model ?? "salas.detail",
        id,
        toPayload(nextDraft),
      );
      const savedDraft = buildDraft(updated);
      setSala(updated);
      setDraft(savedDraft);
      return savedDraft;
    },
    [dataProvider, id],
  );

  const autoSave = useDetailAutoSaveController<SalaDetailDraft>({
    draft,
    enabled: isEdit && canEdit,
    config: getModuleDetailEditingConfig(salasDetailModuleDefinition),
    normalizeDraft,
    onSave: persistDraft,
    onError: (error) => {
      const message =
        error && typeof error === "object" && "message" in error
          ? String((error as { message?: string }).message)
          : "Falha ao salvar sala.";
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
      .read<ApiSala>("salas.detail", id)
      .then((loaded) => {
        const nextDraft = buildDraft(loaded);
        setSala(loaded);
        setDraft(nextDraft);
        replaceSavedDraft(nextDraft);
      })
      .catch((error) => {
        const message =
          error && typeof error === "object" && "message" in error
            ? String((error as { message?: string }).message)
            : "Falha ao carregar sala.";
        toast({ variant: "destructive", title: "Falha ao carregar", description: message });
      })
      .finally(() => setLoading(false));
  }, [canAccessPage, dataProvider, id, isEdit, replaceSavedDraft, toast, token]);

  const handleCreate = React.useCallback(async () => {
    if (!canCreate) return;
    const payload = toPayload(draft);
    if (!payload.name) {
      toast({ variant: "destructive", title: "Dados inválidos", description: "Informe o nome da sala." });
      return;
    }

    setBusy(true);
    try {
      const created = await dataProvider.create<ApiSala>("salas.detail", payload);
      toast({ variant: "success", title: "Sala criada" });
      router.replace(withTenantPath(`${SALAS_ROUTES.detail}/${created.id}`, tenantSlug));
    } catch (error) {
      const message =
        error && typeof error === "object" && "message" in error
          ? String((error as { message?: string }).message)
          : "Falha ao criar sala.";
      toast({ variant: "destructive", title: "Falha ao criar", description: message });
    } finally {
      setBusy(false);
    }
  }, [canCreate, dataProvider, draft, router, tenantSlug, toast]);

  const context = React.useMemo<SalasDetailLayoutContext>(
    () => ({
      mode,
      readOnly: mode === "create" ? !canCreate : !canEdit,
      canAudit,
      token: token ?? "",
      sala,
      draft,
      setDraft,
      onCommitField: (field, nextValue) => void commitField(field, nextValue),
      auditVisibleCount,
      onAuditVisibleCountChange: setAuditVisibleCount,
    }),
    [auditVisibleCount, canAudit, canCreate, canEdit, commitField, draft, mode, sala, token],
  );

  if (!canAccessPage) {
    return <div className="px-4 py-6 text-sm text-muted-foreground">Sem permissão.</div>;
  }

  const headerTitle = mode === "create" ? "Nova sala" : sala?.name || draft.name || "Sala";

  return (
    <DetailShellEngine<SalasDetailLayoutContext>
      moduleDefinition={salasDetailModuleDefinition}
      context={context}
      dataProvider={dataProvider}
      auditEnabled={canAudit}
      mode={mode}
      headerTitle={headerTitle}
      saving={saving}
      loading={loading}
      readOnly={context.readOnly}
      onSave={mode === "create" ? handleCreate : undefined}
      onClose={() => router.push(withTenantPath(SALAS_ROUTES.list, tenantSlug))}
      breadcrumbTitle={headerTitle}
      breadcrumbItems={[
        { label: "Salas", href: SALAS_ROUTES.list },
        ...(mode === "edit" ? [{ label: headerTitle }] : []),
      ]}
    />
  );
}
