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
  percursosDetailLayout,
  type PercursosDetailLayoutContext,
} from "@/modules/percursos/config/percursos-detail-layout-contract";
import { percursosDetailSearchView, percursosSearchView } from "@/web-client/registry/searchViews/percursos";

export type PercursosListQueryState = {
  view: "table";
  searchText: string;
  domain: Domain;
  groupBy: string[];
  pageIndex: number;
  pageSize: number;
};

export type PercursosDetailQueryState = {
  view: "detail";
  searchText: string;
  domain: Domain;
  groupBy: string[];
  pageIndex: number;
  pageSize: number;
};

export const PERCURSOS_ROUTES = {
  list: "/percursos",
  detail: "/percursos",
} as const;

const PERCURSOS_PERMISSIONS = {
  canRead: "percursos.read",
  canCreate: "percursos.create",
  canEdit: "percursos.update",
  canDelete: "percursos.delete",
  canAudit: "percursos.read",
  canExport: "percursos.read",
} as const;

const PERCURSOS_LIST_ACTIONS: RecordModuleActionMap = {
  view: {
    key: "view",
    label: "Abrir percurso",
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

const PERCURSOS_DETAIL_ACTIONS: RecordModuleActionMap = {
  view: {
    key: "view",
    label: "Visualizar percurso",
    permissionKey: "canRead",
    scope: "detail",
  },
  create: {
    key: "create",
    label: "Novo percurso",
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
    label: "Excluir percurso",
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

export const percursosListModuleDefinition = defineRecordModule<PercursosListQueryState>({
  moduleId: "percursos.list",
  basePath: PERCURSOS_ROUTES.list,
  featureFlags: createStandardFeatureFlags({ detail: false, export: true }),
  actionKey: "percursos.list.screen",
  favoriteKey: "percursos.list.favorites",
  permissions: PERCURSOS_PERMISSIONS,
  actions: PERCURSOS_LIST_ACTIONS,
  queryAdapters: {
    listDataProvider: { model: "percursos.list" },
    detailDataProvider: { model: "percursos.detail" },
  },
  domainAdapter: {
    entity: { singular: "Percurso", plural: "Percursos" },
    list: {
      searchPlaceholder: "Pesquisar percursos",
      createActionLabel: "Novo",
      totalLabel: "Total",
      emptyStateLabel: "Nenhum percurso encontrado.",
    },
    detail: {
      fallbackTitle: "Percurso",
    },
    fields: {
      name: { label: "Percurso" },
      description: { label: "Descrição" },
      sensitive: { label: "Conteúdo sensível" },
      isActive: { label: "Status" },
      createdAt: { label: "Criado em", type: "date" },
      updatedAt: { label: "Atualizado em", type: "date" },
    },
  },
  searchConfig: percursosSearchView,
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
  defaultQueryState: createStandardListQueryState<PercursosListQueryState>({
    view: "table",
  }),
  defaultView: "table",
});

export const percursosDetailModuleDefinition = defineRecordModule<
  PercursosDetailQueryState,
  PercursosDetailLayoutContext
>({
  moduleId: "percursos.detail",
  basePath: PERCURSOS_ROUTES.detail,
  featureFlags: createStandardFeatureFlags({
    list: false,
    detail: true,
    history: true,
    audit: true,
  }),
  actionKey: "percursos.detail.screen",
  favoriteKey: "percursos.detail.favorites",
  permissions: PERCURSOS_PERMISSIONS,
  actions: PERCURSOS_DETAIL_ACTIONS,
  queryAdapters: {
    listDataProvider: { model: "percursos.detail" },
    detailDataProvider: { model: "percursos.detail" },
    auditDataProvider: { model: "audit.logs" },
  },
  domainAdapter: {
    entity: { singular: "Percurso", plural: "Percursos" },
    detail: {
      createTitle: "Novo percurso",
      fallbackTitle: "Percurso",
    },
    fields: {
      name: { label: "Percurso" },
      description: { label: "Descrição" },
      sensitive: { label: "Conteúdo sensível" },
      isActive: { label: "Status" },
      createdAt: { label: "Criado em", type: "date" },
      updatedAt: { label: "Atualizado em", type: "date" },
    },
  },
  searchConfig: percursosDetailSearchView,
  views: [createStandardDetailView({ icon: <Table2 className="size-4" /> })],
  defaultQueryState: createStandardDetailQueryState<PercursosDetailQueryState>(),
  defaultView: "detail",
  detailLayout: percursosDetailLayout,
});

export type PercursosModuleDefinition =
  | RecordModuleDefinition<PercursosListQueryState>
  | RecordModuleDefinition<PercursosDetailQueryState, PercursosDetailLayoutContext>;
