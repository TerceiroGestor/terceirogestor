import { DoorOpen } from "lucide-react";
import type { ModuleManifest } from "@/modules/types";
import { NAV_GROUPS } from "@/modules/nav/groups";

export const salasManifest: ModuleManifest = {
  key: "salas",
  groupLabel: NAV_GROUPS.GESTAO,
  navItems: [
    {
      title: "Salas",
      href: "/salas",
      icon: DoorOpen,
      permissions: ["salas.read"],
      parentHref: "/projects",
      order: 60,
    },
  ],
};
