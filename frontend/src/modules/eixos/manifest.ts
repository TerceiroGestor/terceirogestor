import { Compass } from "lucide-react";
import type { ModuleManifest } from "@/modules/types";
import { NAV_GROUPS } from "@/modules/nav/groups";

export const eixosManifest: ModuleManifest = {
  key: "eixos",
  groupLabel: NAV_GROUPS.GESTAO,
  navItems: [
    {
      title: "Eixos",
      href: "/eixos",
      icon: Compass,
      permissions: ["eixos.read"],
      parentHref: "/projects",
      order: 30,
    },
  ],
};
