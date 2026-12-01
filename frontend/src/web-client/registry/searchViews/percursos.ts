"use client";

import type { SearchViewDefinition } from "@/web-client/search/types";

export const percursosSearchView: SearchViewDefinition = {
  id: "percursos.search",
  model: "percursos.list",
  searchPlaceholder: "Pesquisar percursos",
  features: {
    favorites: true,
    presets: true,
    advancedFilters: true,
    groupBy: true,
    clearAll: true,
  },
  fields: [
    {
      name: "isActive",
      label: "Status",
      type: "boolean",
      operators: ["="],
    },
  ],
  groupBy: [{ field: "isActive", label: "Status" }],
  presets: [
    {
      id: "active",
      label: "Ativos",
      domain: { type: "condition", field: "isActive", operator: "=", value: true },
    },
  ],
};

export const percursosDetailSearchView: SearchViewDefinition = {
  id: "percursos.detail.search",
  model: "percursos.detail",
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
