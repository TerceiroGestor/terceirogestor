"use client";

/**
 * Nome de exibição em pt-BR para cada modelo do Prisma que pode aparecer
 * como `AuditLog.entity` (a extensão de auditoria em
 * `backend/src/core/prisma/prisma.service.ts` grava o nome literal do
 * model do Prisma, ex. "Tenant", "ProjectEnrollment"). Mantém essa lista
 * em sincronia com `backend/prisma/schema.prisma` - um model novo que não
 * estiver aqui ainda aparece legível via `resolveAuditEntityLabel`
 * (separa o PascalCase em palavras), só não traduzido.
 */
export const AUDIT_ENTITY_LABELS: Record<string, string> = {
  Tenant: "Instituição",
  TenantAttachment: "Anexo da Instituição",
  TenantRegistration: "Cadastro da Instituição",
  User: "Usuário",
  UserRole: "Perfil do Usuário",
  UserSession: "Sessão",
  UserMfaTotpSetup: "Configuração de MFA",
  UserMfaChallenge: "Verificação de MFA",
  UserTrustedDevice: "Dispositivo Confiável",
  UserMfaRecoveryCode: "Código de Recuperação MFA",
  PasswordResetToken: "Redefinição de Senha",
  Role: "Perfil",
  Permission: "Permissão",
  RolePermission: "Permissão do Perfil",

  Person: "Pessoa",
  DailyAttendance: "Presença Diária",
  PersonContact: "Contato",
  PersonComment: "Comentário",
  PersonAttachment: "Anexo",
  PersonRecordComment: "Comentário",
  PersonRecordAttachment: "Anexo",
  PersonRecordTag: "Tag",
  PersonSensitiveDocument: "Documento Sensível",
  PersonRelation: "Família",
  PersonFinancialEntry: "Financeiro",
  PersonIncome: "Renda",
  PersonExpense: "Despesa",
  PersonBenefit: "Benefício",
  PersonDetention: "Reclusão",
  PersonHealthCondition: "Saúde",
  PersonMedication: "Medicação",
  PersonEducation: "Escolaridade",
  PersonAsset: "Bem",
  Household: "Residência",
  HouseholdMember: "Membro da Residência",
  HouseholdProfile: "Perfil da Residência",
  HouseholdAsset: "Bem da Residência",
  HouseholdTransfer: "Transferência",

  Program: "Programa",
  ProgramComment: "Comentário",
  ProgramAttachment: "Anexo",

  Project: "Projeto",
  ProjectFundingSource: "Financiamento",
  Goal: "Meta",
  Etapa: "Etapa",
  Pendencia: "Pendência",
  ProjectComment: "Comentário",
  ProjectAttachment: "Anexo",
  ProjectPeopleGroup: "Grupo do Projeto",
  ProjectEnrollment: "Participante",
  ProjectTeamParticipation: "Equipe do Projeto",

  PeopleGroup: "Grupo",
  PeopleGroupAttachment: "Anexo",
  PeopleGroupParticipation: "Participação em Grupo",

  ActivityType: "Tipo de Oficina",
  Activity: "Oficina",
  ProjectActionComment: "Comentário",
  ProjectActionAttachment: "Anexo",
  ActivityPeopleGroup: "Grupo da Oficina",
  ProjectActionPeopleParticipation: "Participação na Oficina",
  Meeting: "Encontro",
  ActionOccurrenceTeamGroup: "Equipe do Encontro",
  ActionOccurrencePeopleGroup: "Grupo do Encontro",
  MeetingAttendance: "Presença no Encontro",
  MeetingTeamParticipation: "Equipe do Encontro",

  Eixo: "Eixo",
  Percurso: "Percurso",
  OficinaPercurso: "Oficina do Percurso",
  Nivel: "Nível",
  Requisito: "Requisito",
  MatriculaTrilha: "Matrícula na Trilha",
  Conquista: "Conquista",
  Sala: "Sala",

  Occurrence: "Ocorrência",
  OccurrencePeople: "Vínculo da Ocorrência",
  Attendance: "Atendimento",
  AttendancePeople: "Vínculo do Atendimento",
  AttendanceEvolution: "Evolução",
  AttendanceBenefit: "Benefício",
  ReferralDestination: "Rede de Destino",
  Referral: "Encaminhamento",
  ReferralAttachment: "Anexo",
  Case: "Caso",
  CasePeople: "Vínculo do Caso",

  PantryItem: "Item da Despensa",
  PantrySector: "Setor da Despensa",
  PantryDonor: "Doador da Despensa",
  PantryEntry: "Entrada na Despensa",
  PantryExit: "Saída da Despensa",
  PantryExitAllocation: "Destinação da Saída",
  PantryItemComment: "Comentário",
  PantryItemAttachment: "Anexo",
  PantryDonorComment: "Comentário",
  PantryDonorAttachment: "Anexo",
  PantryEntryComment: "Comentário",
  PantryEntryAttachment: "Anexo",
  PantryExitComment: "Comentário",
  PantryExitAttachment: "Anexo",

  DepositItem: "Item do Depósito",
  DepositSector: "Setor do Depósito",
  DepositDonor: "Doador do Depósito",
  DepositEntry: "Entrada no Depósito",
  DepositExit: "Saída do Depósito",
  DepositExitAllocation: "Destinação da Saída",
  DepositItemComment: "Comentário",
  DepositItemAttachment: "Anexo",
  DepositDonorComment: "Comentário",
  DepositDonorAttachment: "Anexo",
  DepositEntryComment: "Comentário",
  DepositEntryAttachment: "Anexo",
  DepositExitComment: "Comentário",
  DepositExitAttachment: "Anexo",

  TaskOrganizerTask: "Tarefa",
  TaskOrganizerAttachment: "Anexo",
  TaskOrganizerChecklistItem: "Item do Checklist",
  TaskOrganizerSubtask: "Subtarefa",
  TaskOrganizerComment: "Comentário",
  TaskOrganizerTaskDependency: "Dependência de Tarefa",
};

/** Separa um PascalCase em palavras ("ProjectFundingSource" -> "Project Funding Source") - último recurso pra um model novo que ainda não ganhou tradução em `AUDIT_ENTITY_LABELS`. */
function humanizePascalCase(value: string) {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .trim();
}

export function resolveAuditEntityLabel(entity: string | null | undefined) {
  if (!entity) return "Registro";
  return AUDIT_ENTITY_LABELS[entity] ?? humanizePascalCase(entity);
}

/**
 * Nomes de campo que se repetem em muitos models - cobertura "boa o
 * suficiente" pros campos mais comuns do diff de auditoria. Um campo que
 * não está aqui cai no fallback de `resolveAuditFieldLabel` (mostra o
 * nome técnico mesmo) - não é tradução completa de todo campo de todo
 * model (inviável: são ~120 models), é a camada de leitura rápida pros
 * casos mais frequentes.
 */
export const AUDIT_COMMON_FIELD_LABELS: Record<string, string> = {
  name: "Nome",
  label: "Nome",
  title: "Título",
  description: "Descrição",
  status: "Status",
  isActive: "Ativo",
  slug: "Slug",
  email: "E-mail",
  phone: "Telefone",
  cnpj: "CNPJ",
  tags: "Tags",
  internalNotes: "Notas internas",
  notes: "Notas",
  bio: "Bio",
  type: "Tipo",
  startYear: "Ano de início",
  startsAt: "Início",
  endsAt: "Término",
  logoUrl: "Logo",
  avatarUrl: "Foto",
  filePath: "Arquivo",
  mimeType: "Tipo de arquivo",
  fileSizeBytes: "Tamanho do arquivo",
  quantity: "Quantidade",
  unit: "Unidade",
  sector: "Setor",
  address: "Endereço",
  createdAt: "Criado em",
  updatedAt: "Atualizado em",
};

function humanizeFieldName(value: string) {
  const spaced = value.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

export function resolveAuditFieldLabel(field: string) {
  return AUDIT_COMMON_FIELD_LABELS[field] ?? humanizeFieldName(field);
}
