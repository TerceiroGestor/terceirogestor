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
  pendenciasDetailLayout,
  type PendenciasDetailLayoutContext,
} from "@/modules/pendencias/config/pendencias-detail-layout-contract";
import {
  pendenciasDetailSearchView,
  pendenciasSearchView,
} from "@/web-client/registry/searchViews/pendencias";

export type PendenciasListQueryState = {
  view: "table";
  searchText: string;
  domain: Domain;
  groupBy: string[];
  pageIndex: number;
  pageSize: number;
};

export type PendenciasDetailQueryState = {
  view: "detail";
  searchText: string;
  domain: Domain;
  groupBy: string[];
  pageIndex: number;
  pageSize: number;
};

export const PENDENCIAS_ROUTES = {
  list: "/pendencias",
  detail: "/pendencias",
} as const;

const PENDENCIAS_PERMISSIONS = {
  canRead: "pendencias.read",
  canCreate: "pendencias.create",
  canEdit: "pendencias.update",
  canDelete: "pendencias.delete",
  canAudit: "pendencias.read",
  canExport: "pendencias.read",
} as const;

/**
 * Sem acao "create" - Pendencia nasce sempre de um gatilho do sistema
 * (automatico ou da varredura manual), nunca de um formulario de
 * criacao manual.
 */
const PENDENCIAS_LIST_ACTIONS: RecordModuleActionMap = {
  view: {
    key: "view",
    label: "Abrir pendência",
    permissionKey: "canRead",
    scope: "row",
    requiresReturnTo: true,
  },
  refresh: {
    key: "refresh",
    label: "Atualizar",
    permissionKey: "canRead",
    scope: "list",
  },
};

const PENDENCIAS_DETAIL_ACTIONS: RecordModuleActionMap = {
  view: {
    key: "view",
    label: "Visualizar pendência",
    permissionKey: "canRead",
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
    label: "Excluir pendência",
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

export const pendenciasListModuleDefinition = defineRecordModule<PendenciasListQueryState>({
  moduleId: "pendencias.list",
  basePath: PENDENCIAS_ROUTES.list,
  featureFlags: createStandardFeatureFlags({ detail: false, export: true }),
  actionKey: "pendencias.list.screen",
  favoriteKey: "pendencias.list.favorites",
  permissions: PENDENCIAS_PERMISSIONS,
  actions: PENDENCIAS_LIST_ACTIONS,
  queryAdapters: {
    listDataProvider: { model: "pendencias.list" },
    detailDataProvider: { model: "pendencias.detail" },
  },
  domainAdapter: {
    entity: { singular: "Pendência", plural: "Pendências" },
    list: {
      searchPlaceholder: "Pesquisar",
      createActionLabel: "Novo",
      totalLabel: "Total",
      emptyStateLabel: "Nenhuma pendência encontrada.",
    },
    detail: {
      fallbackTitle: "Pendência",
    },
    fields: {
      title: { label: "Pendência" },
      tipo: { label: "Tipo" },
      status: { label: "Status" },
      createdAt: { label: "Criada em", type: "date" },
    },
  },
  searchConfig: pendenciasSearchView,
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
        sortFields: ["title", "tipo", "status", "createdAt"],
      },
    }),
  ],
  defaultQueryState: createStandardListQueryState<PendenciasListQueryState>({
    view: "table",
  }),
  defaultView: "table",
});

export const pendenciasDetailModuleDefinition = defineRecordModule<
  PendenciasDetailQueryState,
  PendenciasDetailLayoutContext
>({
  moduleId: "pendencias.detail",
  basePath: PENDENCIAS_ROUTES.detail,
  featureFlags: createStandardFeatureFlags({
    list: false,
    detail: true,
    history: true,
    audit: true,
  }),
  actionKey: "pendencias.detail.screen",
  favoriteKey: "pendencias.detail.favorites",
  permissions: PENDENCIAS_PERMISSIONS,
  actions: PENDENCIAS_DETAIL_ACTIONS,
  queryAdapters: {
    listDataProvider: { model: "pendencias.detail" },
    detailDataProvider: { model: "pendencias.detail" },
    auditDataProvider: { model: "audit.logs" },
  },
  domainAdapter: {
    entity: { singular: "Pendência", plural: "Pendências" },
    detail: {
      fallbackTitle: "Pendência",
    },
    fields: {
      title: { label: "Pendência" },
      tipo: { label: "Tipo" },
      status: { label: "Status" },
      createdAt: { label: "Criada em", type: "date" },
    },
  },
  searchConfig: pendenciasDetailSearchView,
  views: [createStandardDetailView({ icon: <Table2 className="size-4" /> })],
  defaultQueryState: createStandardDetailQueryState<PendenciasDetailQueryState>(),
  defaultView: "detail",
  detailLayout: pendenciasDetailLayout,
});

export type PendenciasModuleDefinition =
  | RecordModuleDefinition<PendenciasListQueryState>
  | RecordModuleDefinition<PendenciasDetailQueryState, PendenciasDetailLayoutContext>;
