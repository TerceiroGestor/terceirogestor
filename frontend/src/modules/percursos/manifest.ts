import { Milestone } from "lucide-react";
import type { ModuleManifest } from "@/modules/types";
import { NAV_GROUPS } from "@/modules/nav/groups";

export const percursosManifest: ModuleManifest = {
  key: "percursos",
  groupLabel: NAV_GROUPS.GESTAO,
  navItems: [
    {
      title: "Percursos",
      href: "/percursos",
      icon: Milestone,
      permissions: ["percursos.read"],
      parentHref: "/projects",
      order: 40,
    },
  ],
};
