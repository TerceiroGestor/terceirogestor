"use client";

import type { SearchViewDefinition } from "@/web-client/search/types";

export const trilhasSearchView: SearchViewDefinition = {
  id: "trilhas.search",
  model: "trilhas.list",
  searchPlaceholder: "Pesquisar níveis",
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

export const trilhasDetailSearchView: SearchViewDefinition = {
  id: "trilhas.detail.search",
  model: "trilhas.detail",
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
