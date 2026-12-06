import { Trophy } from "lucide-react";
import type { ModuleManifest } from "@/modules/types";
import { NAV_GROUPS } from "@/modules/nav/groups";

export const trilhasManifest: ModuleManifest = {
  key: "trilhas",
  groupLabel: NAV_GROUPS.GESTAO,
  navItems: [
    {
      title: "Trilhas",
      href: "/trilhas",
      icon: Trophy,
      permissions: ["trilhas.read"],
      parentHref: "/projects",
      order: 50,
    },
  ],
};
