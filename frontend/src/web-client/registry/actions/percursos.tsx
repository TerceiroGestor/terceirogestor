"use client";

import { PercursosDetailEngineClientPage, PercursosListModuleClientPage } from "@/modules/percursos";
import {
  percursosDetailModuleDefinition,
  percursosListModuleDefinition,
  PERCURSOS_ROUTES,
} from "@/modules/percursos/config/percursos-module-contract";
import { createModuleWindowAction } from "@/web-client/registry/window-actions";

export const PERCURSOS_ACTION_IDS = {
  list: "percursos.list",
  detail: "percursos.detail",
  create: "percursos.create",
} as const;

export const percursosListAction = createModuleWindowAction({
  id: PERCURSOS_ACTION_IDS.list,
  moduleDefinition: percursosListModuleDefinition,
  modulePermissionKey: "canRead",
  titleVariant: "list",
  breadcrumbs: [{ label: "Percursos", href: PERCURSOS_ROUTES.list }],
  render: () => <PercursosListModuleClientPage />,
});

export const percursosDetailAction = createModuleWindowAction({
  id: PERCURSOS_ACTION_IDS.detail,
  moduleDefinition: percursosDetailModuleDefinition,
  moduleActionKey: "view",
  titleVariant: "detail",
  breadcrumbs: [{ label: "Percursos", href: PERCURSOS_ROUTES.list }],
  hideBreadcrumb: true,
  render: () => <PercursosDetailEngineClientPage />,
});

export const percursosCreateAction = createModuleWindowAction({
  id: PERCURSOS_ACTION_IDS.create,
  moduleDefinition: percursosDetailModuleDefinition,
  moduleActionKey: "create",
  titleVariant: "create",
  breadcrumbs: [{ label: "Percursos", href: PERCURSOS_ROUTES.list }],
  hideBreadcrumb: true,
  render: () => <PercursosDetailEngineClientPage />,
});
