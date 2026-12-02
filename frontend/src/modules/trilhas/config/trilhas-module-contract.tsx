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
  trilhasDetailLayout,
  type NivelDetailLayoutContext,
} from "@/modules/trilhas/config/trilhas-detail-layout-contract";
import { trilhasDetailSearchView, trilhasSearchView } from "@/web-client/registry/searchViews/trilhas";

export type TrilhasListQueryState = {
  view: "table";
  searchText: string;
  domain: Domain;
  groupBy: string[];
  pageIndex: number;
  pageSize: number;
};

export type TrilhasDetailQueryState = {
  view: "detail";
  searchText: string;
  domain: Domain;
  groupBy: string[];
  pageIndex: number;
  pageSize: number;
};

export const TRILHAS_ROUTES = {
  list: "/trilhas",
  detail: "/trilhas",
} as const;

const TRILHAS_PERMISSIONS = {
  canRead: "trilhas.read",
  canCreate: "trilhas.create",
  canEdit: "trilhas.update",
  canDelete: "trilhas.delete",
  canAudit: "trilhas.read",
  canExport: "trilhas.read",
} as const;

const TRILHAS_LIST_ACTIONS: RecordModuleActionMap = {
  view: {
    key: "view",
    label: "Abrir nível",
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

const TRILHAS_DETAIL_ACTIONS: RecordModuleActionMap = {
  view: {
    key: "view",
    label: "Visualizar nível",
    permissionKey: "canRead",
    scope: "detail",
  },
  create: {
    key: "create",
    label: "Novo nível",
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
    label: "Excluir nível",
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

export const trilhasListModuleDefinition = defineRecordModule<TrilhasListQueryState>({
  moduleId: "trilhas.list",
  basePath: TRILHAS_ROUTES.list,
  featureFlags: createStandardFeatureFlags({ detail: false, export: true }),
  actionKey: "trilhas.list.screen",
  favoriteKey: "trilhas.list.favorites",
  permissions: TRILHAS_PERMISSIONS,
  actions: TRILHAS_LIST_ACTIONS,
  queryAdapters: {
    listDataProvider: { model: "trilhas.list" },
    detailDataProvider: { model: "trilhas.detail" },
  },
  domainAdapter: {
    entity: { singular: "Nível", plural: "Trilhas" },
    list: {
      searchPlaceholder: "Pesquisar níveis",
      createActionLabel: "Novo",
      totalLabel: "Total",
      emptyStateLabel: "Nenhum nível encontrado.",
    },
    detail: {
      fallbackTitle: "Nível",
    },
    fields: {
      name: { label: "Nível" },
      description: { label: "Descrição" },
      order: { label: "Ordem" },
      isActive: { label: "Status" },
      createdAt: { label: "Criado em", type: "date" },
      updatedAt: { label: "Atualizado em", type: "date" },
    },
  },
  searchConfig: trilhasSearchView,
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
        sortFields: ["name", "order", "isActive", "updatedAt"],
      },
    }),
  ],
  defaultQueryState: createStandardListQueryState<TrilhasListQueryState>({
    view: "table",
  }),
  defaultView: "table",
});

export const trilhasDetailModuleDefinition = defineRecordModule<
  TrilhasDetailQueryState,
  NivelDetailLayoutContext
>({
  moduleId: "trilhas.detail",
  basePath: TRILHAS_ROUTES.detail,
  featureFlags: createStandardFeatureFlags({
    list: false,
    detail: true,
    history: true,
    audit: true,
  }),
  actionKey: "trilhas.detail.screen",
  favoriteKey: "trilhas.detail.favorites",
  permissions: TRILHAS_PERMISSIONS,
  actions: TRILHAS_DETAIL_ACTIONS,
  queryAdapters: {
    listDataProvider: { model: "trilhas.detail" },
    detailDataProvider: { model: "trilhas.detail" },
    auditDataProvider: { model: "audit.logs" },
  },
  domainAdapter: {
    entity: { singular: "Nível", plural: "Trilhas" },
    detail: {
      createTitle: "Novo nível",
      fallbackTitle: "Nível",
    },
    fields: {
      name: { label: "Nível" },
      description: { label: "Descrição" },
      order: { label: "Ordem" },
      isActive: { label: "Status" },
      createdAt: { label: "Criado em", type: "date" },
      updatedAt: { label: "Atualizado em", type: "date" },
    },
  },
  searchConfig: trilhasDetailSearchView,
  views: [createStandardDetailView({ icon: <Table2 className="size-4" /> })],
  defaultQueryState: createStandardDetailQueryState<TrilhasDetailQueryState>(),
  defaultView: "detail",
  detailLayout: trilhasDetailLayout,
});

export type TrilhasModuleDefinition =
  | RecordModuleDefinition<TrilhasListQueryState>
  | RecordModuleDefinition<TrilhasDetailQueryState, NivelDetailLayoutContext>;
