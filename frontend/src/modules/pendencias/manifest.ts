import { BellRing } from "lucide-react";
import type { ModuleManifest } from "@/modules/types";
import { NAV_GROUPS } from "@/modules/nav/groups";

export const pendenciasManifest: ModuleManifest = {
  key: "pendencias",
  groupLabel: NAV_GROUPS.ADMINISTRACAO,
  navItems: [
    {
      title: "Pendências",
      href: "/pendencias",
      icon: BellRing,
      permissions: ["pendencias.read"],
      order: 70,
    },
  ],
};
