"use client";

import { PendenciasDetailEngineClientPage, PendenciasListModuleClientPage } from "@/modules/pendencias";
import {
  pendenciasDetailModuleDefinition,
  pendenciasListModuleDefinition,
  PENDENCIAS_ROUTES,
} from "@/modules/pendencias/config/pendencias-module-contract";
import { createModuleWindowAction } from "@/web-client/registry/window-actions";

export const PENDENCIAS_ACTION_IDS = {
  list: "pendencias.list",
  detail: "pendencias.detail",
} as const;

export const pendenciasListAction = createModuleWindowAction({
  id: PENDENCIAS_ACTION_IDS.list,
  moduleDefinition: pendenciasListModuleDefinition,
  modulePermissionKey: "canRead",
  titleVariant: "list",
  breadcrumbs: [{ label: "Pendências", href: PENDENCIAS_ROUTES.list }],
  render: () => <PendenciasListModuleClientPage />,
});

export const pendenciasDetailAction = createModuleWindowAction({
  id: PENDENCIAS_ACTION_IDS.detail,
  moduleDefinition: pendenciasDetailModuleDefinition,
  moduleActionKey: "view",
  titleVariant: "detail",
  breadcrumbs: [{ label: "Pendências", href: PENDENCIAS_ROUTES.list }],
  hideBreadcrumb: true,
  render: () => <PendenciasDetailEngineClientPage />,
});
