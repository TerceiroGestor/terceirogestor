"use client";

import { Table2 } from "lucide-react";
import type { Domain } from "@/web-client/domain/types";
import {
  createStandardDetailQueryState,
  createStandardDetailView,
  createStandardFeatureFlags,
  createStandardListQueryState,
  createStandardListView,
} from "@/web-client/starter";
import {
  defineRecordModule,
  type RecordModuleActionMap,
  type RecordModuleDefinition,
} from "@/web-client/registry/types";
import {
  eixosDetailLayout,
  type EixosDetailLayoutContext,
} from "@/modules/eixos/config/eixos-detail-layout-contract";
import { eixosDetailSearchView, eixosSearchView } from "@/web-client/registry/searchViews/eixos";

export type EixosListQueryState = {
  view: "table";
  searchText: string;
  domain: Domain;
  groupBy: string[];
  pageIndex: number;
  pageSize: number;
};

export type EixosDetailQueryState = {
  view: "detail";
  searchText: string;
  domain: Domain;
  groupBy: string[];
  pageIndex: number;
  pageSize: number;
};

export const EIXOS_ROUTES = {
  list: "/eixos",
  detail: "/eixos",
} as const;

const EIXOS_PERMISSIONS = {
  canRead: "eixos.read",
  canCreate: "eixos.create",
  canEdit: "eixos.update",
  canDelete: "eixos.delete",
  canAudit: "eixos.read",
  canExport: "eixos.read",
} as const;

const EIXOS_LIST_ACTIONS: RecordModuleActionMap = {
  view: {
    key: "view",
    label: "Abrir eixo",
    permissionKey: "canRead",
    scope: "row",
    requiresReturnTo: true,
  },
  create: {
    key: "create",
    label: "Novo",
    permissionKey: "canCreate",
    scope: "list",
  },
  refresh: {
    key: "refresh",
    label: "Atualizar",
    permissionKey: "canRead",
    scope: "list",
  },
};

const EIXOS_DETAIL_ACTIONS: RecordModuleActionMap = {
  view: {
    key: "view",
    label: "Visualizar eixo",
    permissionKey: "canRead",
    scope: "detail",
  },
  create: {
    key: "create",
    label: "Novo eixo",
    permissionKey: "canCreate",
    scope: "detail",
  },
  edit: {
    key: "edit",
    label: "Salvar alterações",
    permissionKey: "canEdit",
    scope: "detail",
  },
  delete: {
    key: "delete",
    label: "Excluir eixo",
    permissionKey: "canDelete",
    scope: "detail",
  },
  audit: {
    key: "audit",
    label: "Auditoria",
    permissionKey: "canAudit",
    scope: "detail",
  },
};

export const eixosListModuleDefinition = defineRecordModule<EixosListQueryState>({
  moduleId: "eixos.list",
  basePath: EIXOS_ROUTES.list,
  featureFlags: createStandardFeatureFlags({ detail: false, export: true }),
  actionKey: "eixos.list.screen",
  favoriteKey: "eixos.list.favorites",
  permissions: EIXOS_PERMISSIONS,
  actions: EIXOS_LIST_ACTIONS,
  queryAdapters: {
    listDataProvider: { model: "eixos.list" },
    detailDataProvider: { model: "eixos.detail" },
  },
  domainAdapter: {
    entity: { singular: "Eixo", plural: "Eixos" },
    list: {
      searchPlaceholder: "Pesquisar eixos",
      createActionLabel: "Novo",
      totalLabel: "Total",
      emptyStateLabel: "Nenhum eixo encontrado.",
    },
    detail: {
      fallbackTitle: "Eixo",
    },
    fields: {
      name: { label: "Eixo" },
      description: { label: "Descrição" },
      isActive: { label: "Status" },
      createdAt: { label: "Criado em", type: "date" },
      updatedAt: { label: "Atualizado em", type: "date" },
    },
  },
  searchConfig: eixosSearchView,
  views: [
    createStandardListView({
      id: "table",
      title: "Tabela",
      viewType: "list",
      icon: <Table2 className="size-4" />,
      params: {
        searchable: true,
        sortable: true,
        paginated: true,
        sortFields: ["name", "isActive", "updatedAt"],
      },
    }),
  ],
  defaultQueryState: createStandardListQueryState<EixosListQueryState>({
    view: "table",
  }),
  defaultView: "table",
});

export const eixosDetailModuleDefinition = defineRecordModule<
  EixosDetailQueryState,
  EixosDetailLayoutContext
>({
  moduleId: "eixos.detail",
  basePath: EIXOS_ROUTES.detail,
  featureFlags: createStandardFeatureFlags({
    list: false,
    detail: true,
    history: true,
    audit: true,
  }),
  actionKey: "eixos.detail.screen",
  favoriteKey: "eixos.detail.favorites",
  permissions: EIXOS_PERMISSIONS,
  actions: EIXOS_DETAIL_ACTIONS,
  queryAdapters: {
    listDataProvider: { model: "eixos.detail" },
    detailDataProvider: { model: "eixos.detail" },
    auditDataProvider: { model: "audit.logs" },
  },
  domainAdapter: {
    entity: { singular: "Eixo", plural: "Eixos" },
    detail: {
      createTitle: "Novo eixo",
      fallbackTitle: "Eixo",
    },
    fields: {
      name: { label: "Eixo" },
      description: { label: "Descrição" },
      isActive: { label: "Status" },
      createdAt: { label: "Criado em", type: "date" },
      updatedAt: { label: "Atualizado em", type: "date" },
    },
  },
  searchConfig: eixosDetailSearchView,
  views: [createStandardDetailView({ icon: <Table2 className="size-4" /> })],
  defaultQueryState: createStandardDetailQueryState<EixosDetailQueryState>(),
  defaultView: "detail",
  detailLayout: eixosDetailLayout,
});

export type EixosModuleDefinition =
  | RecordModuleDefinition<EixosListQueryState>
  | RecordModuleDefinition<EixosDetailQueryState, EixosDetailLayoutContext>;
