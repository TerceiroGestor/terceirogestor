"use client";

import * as React from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { resolveMediaUrl } from "@/lib/api";
import {
  MODULE_TAB_TRIGGER_CLASS_NAME,
  MODULE_TABS_LIST_CLASS_NAME,
  ModuleSectionHeader,
  ModuleSurface,
} from "@/web-client/ui/ModulePrimitives";
import { KeyRound, Shield, User } from "lucide-react";

export type ProfileTabKey = "profile" | "security" | "logs";

const TAB_ITEMS: Array<{
  value: ProfileTabKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
}> = [
  {
    value: "profile",
    label: "Perfil",
    icon: User,
    description: "Dados pessoais, foto e informações básicas.",
  },
  {
    value: "security",
    label: "Segurança",
    icon: Shield,
    description: "Configurações de 2FA e proteção da conta.",
  },
  {
    value: "logs",
    label: "Acessos",
    icon: KeyRound,
    description: "Histórico de login, refresh e logout.",
  },
];

export function ProfileHeader({
  tab,
  onTabChange,
  user,
}: {
  tab: ProfileTabKey;
  onTabChange: (tab: ProfileTabKey) => void;
  user: { name?: string | null; email: string; avatarUrl?: string | null } | null;
}) {
  const email = user?.email ?? "";
  const name = user?.name ?? email.split("@")[0] ?? "Usuário";
  const initials =
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "US";
  const avatarUrl = user?.avatarUrl ? resolveMediaUrl(user.avatarUrl) : null;

  const current =
    TAB_ITEMS.find((item) => item.value === tab) ?? TAB_ITEMS[0];

  return (
    <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
      <ModuleSurface className="p-5">
        <div className="flex items-start gap-4">
          <Avatar className="size-14">
            {avatarUrl ? <AvatarImage src={avatarUrl} alt={name} /> : null}
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
              Perfil
            </p>
            <p className="mt-1 truncate text-lg font-semibold text-foreground">
              {name}
            </p>
            <p className="mt-2 truncate text-xs text-muted-foreground">
              {email}
            </p>
          </div>
        </div>
      </ModuleSurface>

      <ModuleSurface className="p-5">
        <ModuleSectionHeader title="Área" description={current.description} />

        <Tabs
          value={tab}
          onValueChange={(value) => onTabChange(value as ProfileTabKey)}
          className="pt-4"
        >
          <TabsList className={MODULE_TABS_LIST_CLASS_NAME}>
            {TAB_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <TabsTrigger
                  key={item.value}
                  value={item.value}
                  className={MODULE_TAB_TRIGGER_CLASS_NAME}
                >
                  <Icon className="size-4" />
                  <span>{item.label}</span>
                </TabsTrigger>
              );
            })}
          </TabsList>
        </Tabs>
      </ModuleSurface>
    </div>
  );
}

