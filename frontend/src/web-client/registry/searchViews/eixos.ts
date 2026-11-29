"use client";

import type { SearchViewDefinition } from "@/web-client/search/types";

export const eixosSearchView: SearchViewDefinition = {
  id: "eixos.search",
  model: "eixos.list",
  searchPlaceholder: "Pesquisar eixos",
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

export const eixosDetailSearchView: SearchViewDefinition = {
  id: "eixos.detail.search",
  model: "eixos.detail",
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
