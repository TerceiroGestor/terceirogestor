"use client";

import * as React from "react";
import { PersonIdentityAvatarTrigger } from "@/modules/people/shared/ui/person-identity-card";
import { resolvePersonDisplayNames } from "@/modules/people/shared/domain/utils";

export type PersonIdentityCellPerson = {
  id: string;
  fullName: string;
  socialName?: string | null;
  birthDate?: string | null;
  avatarUrl?: string | null;
  hasHealthCondition?: boolean | null;
  hasMedication?: boolean | null;
};

/**
 * Avatar + nome + subtítulo de uma pessoa numa linha de tabela -
 * duplicado antes em 7 diálogos de picker (ex.: `team-member-picker-dialog.tsx`,
 * `attendance-people-picker-dialog.tsx`), byte-a-byte igual exceto o
 * subtítulo (6/7 usavam "tipo - status"; 1 usava papel + grupos) - por
 * isso o subtítulo é um slot livre, não um campo fixo.
 */
export function PersonIdentityCell({
  person,
  tenantSlug,
  subtitle,
}: {
  person: PersonIdentityCellPerson;
  tenantSlug?: string | null;
  subtitle?: React.ReactNode;
}) {
  const display = resolvePersonDisplayNames(person.fullName, person.socialName);

  return (
    <div className="flex items-center gap-3">
      <PersonIdentityAvatarTrigger
        personId={person.id}
        tenantSlug={tenantSlug}
        fullName={person.fullName}
        socialName={person.socialName}
        birthDate={person.birthDate ?? null}
        avatarUrl={person.avatarUrl}
        hasHealthCondition={person.hasHealthCondition ?? false}
        hasMedication={person.hasMedication ?? false}
      />
      <div className="space-y-0.5">
        <p className="text-xs font-semibold text-foreground">{display.primary}</p>
        {subtitle ? <p className="text-[11px] text-muted-foreground">{subtitle}</p> : null}
      </div>
    </div>
  );
}

/** Subtítulo padrão dos 6/7 pickers que mostram "tipo - status". */
export function formatPersonTypeStatusSubtitle(
  personType: string | null | undefined,
  status: string | null | undefined,
) {
  return `${personType ?? "-"} - ${status ?? "-"}`;
}
