import type { LucideIcon } from "lucide-react";

export type ModuleNavItem = {
  title: string;
  href: string;
  icon: LucideIcon;
  badge?: string;
  exact?: boolean;
  disabled?: boolean;
  roles?: string[];
  rolesAny?: string[];
  permissions?: string[];
  permissionsAny?: string[];
  groupLabel?: string;
  order?: number;
  children?: ModuleNavItem[];
  /**
   * Quando definido, este item some da listagem de 1o nivel e passa a
   * aparecer como filho (children) do item cujo href e este valor -
   * mesmo que os dois venham de manifests diferentes. Ver
   * `buildNavGroupsFromManifests`/`getModuleFlows` em `modules/registry.ts`.
   */
  parentHref?: string;
};

export type ModuleManifest = {
  key: string;
  groupLabel: string;
  navItems: ModuleNavItem[];
};

export type NavGroup = {
  label: string;
  items: ModuleNavItem[];
};
