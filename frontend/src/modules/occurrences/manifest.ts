import { TriangleAlert } from "lucide-react";
import type { ModuleManifest } from "@/modules/types";
import { NAV_GROUPS } from "@/modules/nav/groups";

export const occurrencesManifest: ModuleManifest = {
  key: "occurrences",
  groupLabel: NAV_GROUPS.GESTAO,
  navItems: [
    {
      title: "Ocorrências",
      href: "/occurrences",
      icon: TriangleAlert,
      permissions: ["occurrences.read"],
      parentHref: "/attendances",
      order: 10,
    },
  ],
};
