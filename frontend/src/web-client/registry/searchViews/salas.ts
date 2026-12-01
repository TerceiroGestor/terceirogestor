"use client";

import type { SearchViewDefinition } from "@/web-client/search/types";

export const salasSearchView: SearchViewDefinition = {
  id: "salas.search",
  model: "salas.list",
  searchPlaceholder: "Pesquisar salas",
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
      label: "Ativas",
      domain: { type: "condition", field: "isActive", operator: "=", value: true },
    },
  ],
};

export const salasDetailSearchView: SearchViewDefinition = {
  id: "salas.detail.search",
  model: "salas.detail",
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
