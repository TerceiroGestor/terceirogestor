"use client";

import { EixosDetailEngineClientPage, EixosListModuleClientPage } from "@/modules/eixos";
import { eixosDetailModuleDefinition, eixosListModuleDefinition, EIXOS_ROUTES } from "@/modules/eixos/config/eixos-module-contract";
import { createModuleWindowAction } from "@/web-client/registry/window-actions";

export const EIXOS_ACTION_IDS = {
  list: "eixos.list",
  detail: "eixos.detail",
  create: "eixos.create",
} as const;

export const eixosListAction = createModuleWindowAction({
  id: EIXOS_ACTION_IDS.list,
  moduleDefinition: eixosListModuleDefinition,
  modulePermissionKey: "canRead",
  titleVariant: "list",
  breadcrumbs: [{ label: "Eixos", href: EIXOS_ROUTES.list }],
  render: () => <EixosListModuleClientPage />,
});

export const eixosDetailAction = createModuleWindowAction({
  id: EIXOS_ACTION_IDS.detail,
  moduleDefinition: eixosDetailModuleDefinition,
  moduleActionKey: "view",
  titleVariant: "detail",
  breadcrumbs: [{ label: "Eixos", href: EIXOS_ROUTES.list }],
  hideBreadcrumb: true,
  render: () => <EixosDetailEngineClientPage />,
});

export const eixosCreateAction = createModuleWindowAction({
  id: EIXOS_ACTION_IDS.create,
  moduleDefinition: eixosDetailModuleDefinition,
  moduleActionKey: "create",
  titleVariant: "create",
  breadcrumbs: [{ label: "Eixos", href: EIXOS_ROUTES.list }],
  hideBreadcrumb: true,
  render: () => <EixosDetailEngineClientPage />,
});
