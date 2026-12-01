"use client";

import { DoorOpen } from "lucide-react";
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
  salasDetailLayout,
  type SalasDetailLayoutContext,
} from "@/modules/salas/config/salas-detail-layout-contract";
import { salasDetailSearchView, salasSearchView } from "@/web-client/registry/searchViews/salas";

export type SalasListQueryState = {
  view: "table";
  searchText: string;
  domain: Domain;
  groupBy: string[];
  pageIndex: number;
  pageSize: number;
};

export type SalasDetailQueryState = {
  view: "detail";
  searchText: string;
  domain: Domain;
  groupBy: string[];
  pageIndex: number;
  pageSize: number;
};

export const SALAS_ROUTES = {
  list: "/salas",
  detail: "/salas",
} as const;

const SALAS_PERMISSIONS = {
  canRead: "salas.read",
  canCreate: "salas.create",
  canEdit: "salas.update",
  canDelete: "salas.delete",
  canAudit: "salas.read",
  canExport: "salas.read",
} as const;

const SALAS_LIST_ACTIONS: RecordModuleActionMap = {
  view: {
    key: "view",
    label: "Abrir sala",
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

const SALAS_DETAIL_ACTIONS: RecordModuleActionMap = {
  view: {
    key: "view",
    label: "Visualizar sala",
    permissionKey: "canRead",
    scope: "detail",
  },
  create: {
    key: "create",
    label: "Nova sala",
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
    label: "Excluir sala",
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

export const salasListModuleDefinition = defineRecordModule<SalasListQueryState>({
  moduleId: "salas.list",
  basePath: SALAS_ROUTES.list,
  featureFlags: createStandardFeatureFlags({ detail: false, export: true }),
  actionKey: "salas.list.screen",
  favoriteKey: "salas.list.favorites",
  permissions: SALAS_PERMISSIONS,
  actions: SALAS_LIST_ACTIONS,
  queryAdapters: {
    listDataProvider: { model: "salas.list" },
    detailDataProvider: { model: "salas.detail" },
  },
  domainAdapter: {
    entity: { singular: "Sala", plural: "Salas" },
    list: {
      searchPlaceholder: "Pesquisar salas",
      createActionLabel: "Novo",
      totalLabel: "Total",
      emptyStateLabel: "Nenhuma sala encontrada.",
    },
    detail: {
      fallbackTitle: "Sala",
    },
    fields: {
      name: { label: "Sala" },
      capacity: { label: "Capacidade" },
      isActive: { label: "Status" },
      createdAt: { label: "Criado em", type: "date" },
      updatedAt: { label: "Atualizado em", type: "date" },
    },
  },
  searchConfig: salasSearchView,
  views: [
    createStandardListView({
      id: "table",
      title: "Tabela",
      viewType: "list",
      icon: <DoorOpen className="size-4" />,
      params: {
        searchable: true,
        sortable: true,
        paginated: true,
        sortFields: ["name", "isActive", "updatedAt"],
      },
    }),
  ],
  defaultQueryState: createStandardListQueryState<SalasListQueryState>({
    view: "table",
  }),
  defaultView: "table",
});

export const salasDetailModuleDefinition = defineRecordModule<
  SalasDetailQueryState,
  SalasDetailLayoutContext
>({
  moduleId: "salas.detail",
  basePath: SALAS_ROUTES.detail,
  featureFlags: createStandardFeatureFlags({
    list: false,
    detail: true,
    history: true,
    audit: true,
  }),
  actionKey: "salas.detail.screen",
  favoriteKey: "salas.detail.favorites",
  permissions: SALAS_PERMISSIONS,
  actions: SALAS_DETAIL_ACTIONS,
  queryAdapters: {
    listDataProvider: { model: "salas.detail" },
    detailDataProvider: { model: "salas.detail" },
    auditDataProvider: { model: "audit.logs" },
  },
  domainAdapter: {
    entity: { singular: "Sala", plural: "Salas" },
    detail: {
      createTitle: "Nova sala",
      fallbackTitle: "Sala",
    },
    fields: {
      name: { label: "Sala" },
      capacity: { label: "Capacidade" },
      isActive: { label: "Status" },
      createdAt: { label: "Criado em", type: "date" },
      updatedAt: { label: "Atualizado em", type: "date" },
    },
  },
  searchConfig: salasDetailSearchView,
  views: [createStandardDetailView({ icon: <DoorOpen className="size-4" /> })],
  defaultQueryState: createStandardDetailQueryState<SalasDetailQueryState>(),
  defaultView: "detail",
  detailLayout: salasDetailLayout,
});

export type SalasModuleDefinition =
  | RecordModuleDefinition<SalasListQueryState>
  | RecordModuleDefinition<SalasDetailQueryState, SalasDetailLayoutContext>;
