import type { ModuleManifest, ModuleNavItem, NavGroup } from "@/modules/types";
import { coreManifest } from "@/modules/core/manifest";
import { actionsManifest } from "@/modules/actions/manifest";
import { occurrencesManifest } from "@/modules/occurrences/manifest";
import { attendancesManifest } from "@/modules/attendances/manifest";
import { casesManifest } from "@/modules/cases/manifest";
import { referralsManifest } from "@/modules/referrals/manifest";
import { peopleManifest } from "@/modules/people/manifest";
import { peopleGroupsManifest } from "@/modules/people-groups/manifest";
import { pantryManifest } from "@/modules/pantry/manifest";
import { depositManifest } from "@/modules/deposit/manifest";
import { programsManifest } from "@/modules/programs/manifest";
import { projectsManifest } from "@/modules/projects/manifest";
import { eixosManifest } from "@/modules/eixos/manifest";
import { percursosManifest } from "@/modules/percursos/manifest";
import { salasManifest } from "@/modules/salas/manifest";
import { trilhasManifest } from "@/modules/trilhas/manifest";
import { pendenciasManifest } from "@/modules/pendencias/manifest";
import { tasksManifest } from "@/modules/tasks/manifest";
import { NAV_GROUP_ORDER } from "@/modules/nav/groups";

export const moduleManifests: ModuleManifest[] = [
  coreManifest,
  peopleManifest,
  peopleGroupsManifest,
  programsManifest,
  projectsManifest,
  eixosManifest,
  percursosManifest,
  salasManifest,
  trilhasManifest,
  actionsManifest,
  occurrencesManifest,
  attendancesManifest,
  referralsManifest,
  casesManifest,
  pendenciasManifest,
  pantryManifest,
  depositManifest,
  tasksManifest,
];

const resolveGroupOrder = (label: string) => NAV_GROUP_ORDER[label] ?? 999;

const resolveItemOrder = (item: { order?: number; title: string }) =>
  item.order ?? 999;

const sortByOrder = (items: ModuleNavItem[]) =>
  [...items].sort((a, b) => {
    const delta = resolveItemOrder(a) - resolveItemOrder(b);
    if (delta !== 0) return delta;
    return a.title.localeCompare(b.title);
  });

export type ModuleFlow = {
  anchor: ModuleNavItem;
  items: ModuleNavItem[];
};

/**
 * Junta todos os navItems de todos os manifests (flat) e resolve
 * `parentHref`: um item com `parentHref` sai do nivel raiz, sempre -
 * nunca aparece solto no topo nem duplicado. Com `attachChildren`
 * (default true), ele tambem passa a aparecer dentro do `children` do
 * item-ancora (href === parentHref), mesmo que os dois venham de
 * manifests diferentes - usado por `getModuleFlows` (switcher do
 * header). Com `attachChildren: false` ele so desaparece do nivel raiz,
 * sem virar `children` de nada - usado por `buildNavGroupsFromManifests`
 * (sidebar), que agora so mostra os itens-ancora (Pessoas/Atendimentos/
 * Projetos), direto pra tela, sem submenu - a navegacao pros itens
 * doados fica por conta do switcher do header, nao do sidebar.
 * O item-ancora e sempre clonado antes de ganhar `children` novo - nunca
 * muta o objeto original do manifest, porque esta funcao roda mais de
 * uma vez (aqui e em `sidebar-data.ts`, cada vez com uma lista de
 * manifests diferente) compartilhando as mesmas instancias de item.
 */
function resolveItemFlows(
  manifests: ModuleManifest[],
  options: { attachChildren?: boolean } = {},
): ModuleNavItem[] {
  const attachChildren = options.attachChildren ?? true;
  const allItems = manifests.flatMap((manifest) => manifest.navItems);
  const byHref = new Map(allItems.map((item) => [item.href, item] as const));
  const donatedByAnchorHref = new Map<string, ModuleNavItem[]>();
  const donatedItems = new Set<ModuleNavItem>();

  for (const item of allItems) {
    if (!item.parentHref) continue;
    const anchor = byHref.get(item.parentHref);
    if (!anchor || anchor === item) continue;

    const bucket = donatedByAnchorHref.get(item.parentHref) ?? [];
    bucket.push(item);
    donatedByAnchorHref.set(item.parentHref, bucket);
    donatedItems.add(item);
  }

  const topLevelItems: ModuleNavItem[] = [];

  for (const item of allItems) {
    if (donatedItems.has(item)) continue;

    const donated = donatedByAnchorHref.get(item.href);
    const resolved =
      donated && attachChildren
        ? { ...item, children: sortByOrder([...(item.children ?? []), ...donated]) }
        : item;

    topLevelItems.push(resolved);
  }

  return topLevelItems;
}

export function buildNavGroupsFromManifests(manifests: ModuleManifest[]): NavGroup[] {
  const topLevelItems = resolveItemFlows(manifests, { attachChildren: false });
  const map = new Map<string, NavGroup>();

  for (const manifest of manifests) {
    for (const originalItem of manifest.navItems) {
      if (originalItem.parentHref) continue;
      const item = topLevelItems.find((candidate) => candidate.href === originalItem.href);
      if (!item) continue;

      const label = item.groupLabel ?? manifest.groupLabel;
      const group = map.get(label) ?? { label, items: [] };
      group.items.push(item);
      map.set(label, group);
    }
  }

  return Array.from(map.values())
    .map((group) => ({
      ...group,
      items: sortByOrder(group.items),
    }))
    .sort((a, b) => {
      const delta = resolveGroupOrder(a.label) - resolveGroupOrder(b.label);
      if (delta !== 0) return delta;
      return a.label.localeCompare(b.label);
    });
}

/**
 * Para cada item que tenha filhos (depois de resolver `parentHref`),
 * devolve o "fluxo" completo (ancora + filhos, nessa ordem) - usado pelo
 * switcher do header (`ModuleFlowSwitcher`) pra achar, a partir do
 * pathname atual, quais itens pertencem ao mesmo fluxo de negocio.
 */
export function getModuleFlows(manifests: ModuleManifest[]): ModuleFlow[] {
  const topLevelItems = resolveItemFlows(manifests);

  return topLevelItems
    .filter((item) => item.children && item.children.length > 0)
    .map((anchor) => ({ anchor, items: [anchor, ...(anchor.children ?? [])] }));
}

export const navGroups: NavGroup[] = buildNavGroupsFromManifests(moduleManifests);
export const moduleFlows: ModuleFlow[] = getModuleFlows(moduleManifests);
