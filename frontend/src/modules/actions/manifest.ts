"use client";

import { ClipboardList } from "lucide-react";
import type { ModuleManifest } from "@/modules/types";
import { NAV_GROUPS } from "@/modules/nav/groups";

export const actionsManifest: ModuleManifest = {
  key: "actions",
  groupLabel: NAV_GROUPS.GESTAO,
  navItems: [
    {
      title: "Oficinas",
      href: "/actions",
      icon: ClipboardList,
      permissions: ["actions.read"],
      parentHref: "/projects",
      order: 20,
    },
  ],
};
