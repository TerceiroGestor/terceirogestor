"use client";

import { SalasDetailEngineClientPage, SalasListModuleClientPage } from "@/modules/salas";
import { salasDetailModuleDefinition, salasListModuleDefinition, SALAS_ROUTES } from "@/modules/salas/config/salas-module-contract";
import { createModuleWindowAction } from "@/web-client/registry/window-actions";

export const SALAS_ACTION_IDS = {
  list: "salas.list",
  detail: "salas.detail",
  create: "salas.create",
} as const;

export const salasListAction = createModuleWindowAction({
  id: SALAS_ACTION_IDS.list,
  moduleDefinition: salasListModuleDefinition,
  modulePermissionKey: "canRead",
  titleVariant: "list",
  breadcrumbs: [{ label: "Salas", href: SALAS_ROUTES.list }],
  render: () => <SalasListModuleClientPage />,
});

export const salasDetailAction = createModuleWindowAction({
  id: SALAS_ACTION_IDS.detail,
  moduleDefinition: salasDetailModuleDefinition,
  moduleActionKey: "view",
  titleVariant: "detail",
  breadcrumbs: [{ label: "Salas", href: SALAS_ROUTES.list }],
  hideBreadcrumb: true,
  render: () => <SalasDetailEngineClientPage />,
});

export const salasCreateAction = createModuleWindowAction({
  id: SALAS_ACTION_IDS.create,
  moduleDefinition: salasDetailModuleDefinition,
  moduleActionKey: "create",
  titleVariant: "create",
  breadcrumbs: [{ label: "Salas", href: SALAS_ROUTES.list }],
  hideBreadcrumb: true,
  render: () => <SalasDetailEngineClientPage />,
});
