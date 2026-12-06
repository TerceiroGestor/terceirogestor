"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { Check, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { getTenantSlugFromPath, withTenantPath } from "@/lib/tenant-path";
import { useCurrentUser } from "@/features/auth/current-user-context";
import { moduleFlows } from "@/modules/registry";
import { canAccessNavItem, isActiveHref } from "@/components/Sidebar/nav/sidebar-nav-utils";

type ModuleFlowSwitcherProps = {
  className?: string;
};

/**
 * Botao de troca rapida entre os modulos de um mesmo fluxo de negocio
 * (ex.: Projetos/Programas/Oficinas/Eixos/Percursos/Trilhas/Salas),
 * resolvido so pelo pathname atual - nao exige nenhuma tela/action
 * declarar nada. So aparece quando a rota atual pertence a um fluxo com
 * mais de 1 item visivel para o usuario logado. Mesmo padrao visual de
 * `pantry-header-nav.tsx`/`deposit-header-nav.tsx`, generalizado.
 */
export function ModuleFlowSwitcher({ className }: ModuleFlowSwitcherProps) {
  const pathname = usePathname();
  const router = useRouter();
  const tenantSlug = getTenantSlugFromPath(pathname);
  const { permissions, roles } = useCurrentUser();

  const flow = React.useMemo(
    () =>
      moduleFlows.find((candidate) =>
        candidate.items.some((item) =>
          isActiveHref({ pathname, tenantSlug, itemHref: item.href }),
        ),
      ),
    [pathname, tenantSlug],
  );

  const visibleItems = React.useMemo(
    () =>
      (flow?.items ?? []).filter((item) => canAccessNavItem(permissions, roles, item)),
    [flow, permissions, roles],
  );

  if (!flow || visibleItems.length < 2) return null;

  const activeItem =
    visibleItems.find((item) => isActiveHref({ pathname, tenantSlug, itemHref: item.href })) ??
    visibleItems[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={cn("h-8 gap-2 px-2.5 text-xs", className)}
          aria-label={`Menu de ${flow.anchor.title}`}
          title={`Menu de ${flow.anchor.title}`}
        >
          <activeItem.icon className="size-4" />
          <span className="hidden sm:inline">{activeItem.title}</span>
          <ChevronDown className="size-3.5 opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[220px]">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const active = item.href === activeItem.href;
          return (
            <DropdownMenuItem
              key={item.href}
              onSelect={() => router.push(withTenantPath(item.href, tenantSlug))}
              className="gap-2 text-xs"
            >
              <Icon className="size-4 text-muted-foreground" />
              <span>{item.title}</span>
              {active ? <Check className="ml-auto size-4 opacity-70" /> : null}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
