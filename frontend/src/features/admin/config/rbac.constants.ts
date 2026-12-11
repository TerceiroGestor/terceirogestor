"use client";

export const RBAC_ACTION_ORDER = ["read", "create", "update", "delete", "manage"] as const;

export type RbacAction = (typeof RBAC_ACTION_ORDER)[number];

export const RBAC_ACTION_LABELS: Record<RbacAction, string> = {
  read: "Visualizar",
  create: "Criar",
  update: "Editar",
  delete: "Remover",
  manage: "Gerenciar",
};

export const RBAC_MODULE_LABELS: Record<string, string> = {
  programs: "Programas",
  projects: "Projetos",
  "project-structure": "Projetos / Estrutura",
  enrollments: "Projetos / Participantes",
  actions: "Oficinas",
  occurrences: "Ocorrências",
  attendances: "Atendimentos",
  referrals: "Encaminhamentos",
  cases: "Casos",
  eixos: "Eixos",
  percursos: "Percursos",
  salas: "Salas",
  trilhas: "Trilhas",
  pendencias: "Pendências",
  people: "Pessoas",
  "people.identity": "Pessoas / Sinalizações",
  "people.sensitive": "Pessoas / Dados sensíveis (LGPD)",
  pantry: "Despensa",
  deposit: "Depósito",
  tasks: "Tarefas",
  financial: "Financeiro",
  users: "Usuários",
  tenants: "Instituição",
  audit: "Auditoria",
  roles: "Perfis",
  permissions: "Permissões",
};

export function splitPermissionKey(permissionKey: string): {
  moduleKey: string;
  action: string;
} | null {
  const parts = permissionKey.split(".");
  if (parts.length < 2) return null;
  const action = parts[parts.length - 1] ?? "";
  const moduleKey = parts.slice(0, -1).join(".");
  if (!moduleKey || !action) return null;
  return { moduleKey, action };
}
