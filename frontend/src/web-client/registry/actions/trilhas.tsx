"use client";

import { TrilhasDetailEngineClientPage, TrilhasListModuleClientPage } from "@/modules/trilhas";
import {
  trilhasDetailModuleDefinition,
  trilhasListModuleDefinition,
  TRILHAS_ROUTES,
} from "@/modules/trilhas/config/trilhas-module-contract";
import { createModuleWindowAction } from "@/web-client/registry/window-actions";

export const TRILHAS_ACTION_IDS = {
  list: "trilhas.list",
  detail: "trilhas.detail",
  create: "trilhas.create",
} as const;

export const trilhasListAction = createModuleWindowAction({
  id: TRILHAS_ACTION_IDS.list,
  moduleDefinition: trilhasListModuleDefinition,
  modulePermissionKey: "canRead",
  titleVariant: "list",
  breadcrumbs: [{ label: "Trilhas", href: TRILHAS_ROUTES.list }],
  render: () => <TrilhasListModuleClientPage />,
});

export const trilhasDetailAction = createModuleWindowAction({
  id: TRILHAS_ACTION_IDS.detail,
  moduleDefinition: trilhasDetailModuleDefinition,
  moduleActionKey: "view",
  titleVariant: "detail",
  breadcrumbs: [{ label: "Trilhas", href: TRILHAS_ROUTES.list }],
  hideBreadcrumb: true,
  render: () => <TrilhasDetailEngineClientPage />,
});

export const trilhasCreateAction = createModuleWindowAction({
  id: TRILHAS_ACTION_IDS.create,
  moduleDefinition: trilhasDetailModuleDefinition,
  moduleActionKey: "create",
  titleVariant: "create",
  breadcrumbs: [{ label: "Trilhas", href: TRILHAS_ROUTES.list }],
  hideBreadcrumb: true,
  render: () => <TrilhasDetailEngineClientPage />,
});
