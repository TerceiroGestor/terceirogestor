"use client";

import type { SearchViewDefinition } from "@/web-client/search/types";
import {
  PENDENCIA_STATUS_OPTIONS,
} from "@/modules/pendencias/shared/domain/pendencias.constants";

export const pendenciasSearchView: SearchViewDefinition = {
  id: "pendencias.search",
  model: "pendencias.list",
  searchPlaceholder: "Pesquisar",
  features: {
    favorites: true,
    presets: true,
    advancedFilters: true,
    groupBy: true,
    clearAll: true,
  },
  fields: [
    {
      name: "status",
      label: "Status",
      type: "select",
      operators: ["="],
      options: PENDENCIA_STATUS_OPTIONS,
    },
    {
      name: "createdAt",
      label: "Criada em",
      type: "date",
      operators: ["between", ">=", "<=", "="],
    },
  ],
  groupBy: [{ field: "status", label: "Status" }],
  presets: [
    {
      id: "open",
      label: "Em aberto",
      domain: { type: "condition", field: "status", operator: "!=", value: "RESOLVIDA" },
    },
  ],
};

export const pendenciasDetailSearchView: SearchViewDefinition = {
  id: "pendencias.detail.search",
  model: "pendencias.detail",
  searchPlaceholder: "",
  features: {
    favorites: false,
    presets: false,
    advancedFilters: false,
    groupBy: false,
    clearAll: false,
  },
  fields: [],
};
