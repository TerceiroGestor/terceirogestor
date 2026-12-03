"use client";

import type { ApiProjectEnrollment } from "@/modules/projects/api";

export type ApiActivityType = {
  id: string;
  tenantId: string;
  name: string;
  description: string | null;
  target: "PROJECT" | "PEOPLE_GROUP" | "ENROLLMENT";
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ActionStatus = "PLANNED" | "EXECUTED" | "COMPLETED" | "INACTIVE";

export type ApiActivityPeopleGroupLink = {
  peopleGroupId: string;
  peopleGroup?: {
    id: string;
    name: string;
    category?: string | null;
    description?: string | null;
    ageMin?: number | null;
    ageMax?: number | null;
    isActive?: boolean;
  } | null;
};

export type ApiOficinaPercursoLink = {
  percursoId: string;
  percurso?: {
    id: string;
    name: string;
    description?: string | null;
    sensitive?: boolean;
    isActive?: boolean;
    eixoId?: string;
  } | null;
};

/**
 * Fase 6 (plano Oficinas/Percursos): linha completa de `OficinaPercurso`
 * (join Oficina<->Percurso), retornada por `listOficinaPercursos` -
 * mesma forma de `ApiActivityPeopleGroup`.
 */
export type ApiOficinaPercurso = {
  id: string;
  tenantId: string;
  actionId: string;
  percursoId: string;
  createdAt: string;
  percurso: {
    id: string;
    name: string;
    description: string | null;
    sensitive: boolean;
    isActive: boolean;
    eixoId: string;
  };
};

export type ApiActivity = {
  id: string;
  tenantId: string;
  projectId: string;
  createdByUserId: string | null;
  peopleGroupId: string | null;
  peopleGroupIds: string[];
  peopleGroups?: ApiActivityPeopleGroupLink[];
  percursoIds: string[];
  percursos?: ApiOficinaPercursoLink[];
  targetEnrollmentId: string | null;
  actionTypeId: string;
  goalId: string | null;
  etapaId: string | null;
  title: string;
  description: string | null;
  pedagogicalPlanHtml: string | null;
  tags: string[];
  internalNotes: string | null;
  completionPercent: number | null;
  ageMin: number | null;
  ageMax: number | null;
  meetingsCount: number;
  status: ActionStatus;
  plannedStartAt: string | null;
  plannedEndAt: string | null;
  executedStartAt: string | null;
  executedEndAt: string | null;
  createdAt: string;
  updatedAt: string;
  comments: ApiProjectActionComment[];
  attachments: ApiProjectActionAttachment[];
  project?: { id: string; name: string };
  actionType?: {
    id: string;
    name: string;
    target?: "PROJECT" | "PEOPLE_GROUP" | "ENROLLMENT";
  };
  goal?: { id: string; title: string } | null;
  createdByUser?: { id: string; name: string | null; email: string };
  peopleGroup?:
    | {
        id: string;
        name: string;
        category?: string | null;
        description?: string | null;
        ageMin?: number | null;
        ageMax?: number | null;
        isActive?: boolean;
        segmentId?: string | null;
        segment?: {
          id: string;
          name: string;
          category?: string | null;
        } | null;
        catalogCycleId?: string | null;
        catalogCycle?: {
          id: string;
          name: string;
          audienceType?: string | null;
        } | null;
      }
    | null;
  targetEnrollment?: ApiProjectEnrollment | null;
};

export type ApiProjectActionComment = {
  id: string;
  body: string;
  mentionUserIds: string[];
  author: {
    id: string | null;
    name: string;
    email?: string | null;
    avatarUrl?: string | null;
  };
  createdAt: string;
  updatedAt: string;
};

export type ApiProjectActionAttachment = {
  id: string;
  label: string;
  filePath: string;
  mimeType: string | null;
  fileSizeBytes: number | null;
  uploadedBy: {
    id: string | null;
    name: string;
    email?: string | null;
    avatarUrl?: string | null;
  } | null;
  createdAt: string;
  updatedAt: string;
};

export type PaginationMeta = {
  page: number;
  limit: number;
  total: number;
  pages: number;
};

export type ActivitiesListResponse = {
  data: ApiActivity[];
  pagination: PaginationMeta;
};

export type ActivityInput = {
  actionTypeId: string;
  title: string;
  description?: string | null;
  pedagogicalPlanHtml?: string | null;
  tags?: string[];
  internalNotes?: string | null;
  completionPercent?: number | null;
  ageMin?: number | null;
  ageMax?: number | null;
  status?: ActionStatus;
  peopleGroupIds?: string[];
  percursoIds?: string[];
  targetEnrollmentId?: string | null;
  goalId?: string | null;
  etapaId?: string | null;
  plannedStartAt?: string | null;
  plannedEndAt?: string | null;
  executedStartAt?: string | null;
  executedEndAt?: string | null;
};

export type ProjectActionCommentInput = {
  body: string;
  mentionUserIds?: string[];
};

export type ProjectActionAttachmentInput = {
  label: string;
  filePath: string;
  mimeType?: string | null;
  fileSizeBytes?: number | null;
};

export type AttendanceStatus = "PRESENT" | "ABSENT" | "EXCUSED";
export type ActionPeopleParticipationRole =
  | "PARTICIPANTE"
  | "FACILITADOR"
  | "APOIO"
  | "VOLUNTARIO"
  | "RESPONSAVEL_TECNICO"
  | "CONVIDADO";

export type ApiMeetingAttendance = {
  id: string;
  enrollmentId: string;
  status: AttendanceStatus;
  notes: string | null;
  qualityScore: number | null;
  qualityNotes: string | null;
  isHighlight: boolean;
  updatedAt: string;
};

export type MeetingAttendancesListItem = {
  enrollment: import("@/modules/projects/api").ApiProjectEnrollment;
  attendance: ApiMeetingAttendance | null;
};

export type MeetingAttendancesListResponse = {
  action: {
    id: string;
    title: string;
    peopleGroupId: string | null;
    targetEnrollmentId?: string | null;
  };
  occurrence: {
    id: string;
    scheduledDate: string;
    status: OccurrenceStatus;
    peopleGroupId: string | null;
  };
  data: MeetingAttendancesListItem[];
  pagination: PaginationMeta;
};

export type ActionAttendanceSummaryItem = {
  enrollment: import("@/modules/projects/api").ApiProjectEnrollment;
  participationId: string | null;
  totalMeetings: number;
  presentCount: number;
  attendanceRate: number | null;
  averageQuality: number | null;
  occurrencesCount: number;
};

export type ActionAttendanceSummaryResponse = {
  action: { id: string; title: string };
  data: ActionAttendanceSummaryItem[];
  pagination: PaginationMeta;
};

export type ApiProjectActionPeopleParticipation = {
  id: string;
  tenantId: string;
  actionId: string;
  personId: string;
  enrollmentId: string | null;
  role: ActionPeopleParticipationRole;
  activeKey: string | null;
  isActive: boolean;
  startsAt: string;
  endsAt: string | null;
  deletedAt: string | null;
  internalNotes: string | null;
  createdAt: string;
  updatedAt: string;
  person: {
    id: string;
    fullName: string;
    socialName?: string | null;
    birthDate: string | null;
    status: string | null;
    avatarUrl: string | null;
    sex?: string | null;
    gender?: string | null;
    raceColor?: string | null;
    hasHealthCondition?: boolean | null;
    hasMedication?: boolean | null;
  };
  enrollment: ApiProjectEnrollment | null;
};

export type ProjectActionPeopleParticipationsListResponse = {
  data: ApiProjectActionPeopleParticipation[];
  pagination: PaginationMeta;
};

export type ActionPeopleParticipationInput = {
  personId: string;
  enrollmentId?: string | null;
  role?: ActionPeopleParticipationRole;
  participationKind?: "PARTICIPANT" | "TEAM";
  startsAt?: string | null;
  internalNotes?: string | null;
};

export type EndActionPeopleParticipationInput = {
  endsAt?: string | null;
  internalNotes?: string | null;
};

export type ApiActivityPeopleGroup = {
  id: string;
  tenantId: string;
  actionId: string;
  peopleGroupId: string;
  participationKind: "PARTICIPANT" | "TEAM";
  createdAt: string;
  updatedAt: string;
  peopleGroup: {
    id: string;
    name: string;
    category: string | null;
    description: string | null;
    ageMin: number | null;
    ageMax: number | null;
    isActive: boolean;
  };
};

export type ActivityPeopleGroupInput = {
  peopleGroupId: string;
  participationKind: "PARTICIPANT" | "TEAM";
};

export type WeekDay = "SUN" | "MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT";

export type OccurrenceStatus = "SCHEDULED" | "DONE" | "CANCELED";

export type ApiActionOccurrencePeopleGroup = {
  id: string;
  peopleGroupId: string;
  peopleGroup: { id: string; name: string };
};

export type ApiMeeting = {
  id: string;
  tenantId: string;
  actionId: string;
  title: string;
  peopleGroupId: string | null;
  peopleGroupIds: string[];
  scheduledDate: string;
  startTime: string;
  endTime: string | null;
  status: OccurrenceStatus;
  notes: string | null;
  planHtml: string | null;
  executedHtml: string | null;
  conclusionHtml: string | null;
  photoPaths: string[] | null;
  recurrenceBatchId: string | null;
  percursoId: string | null;
  salaId: string | null;
  isExtraordinary: boolean;
  createdAt: string;
  updatedAt: string;
  peopleGroup: { id: string; name: string } | null;
  peopleGroups: ApiActionOccurrencePeopleGroup[];
  percurso: { id: string; name: string } | null;
  sala: { id: string; name: string } | null;
};

/**
 * Fase 10 (plano Oficinas/Percursos): create/update de Encontro retornam
 * um aviso informativo (nunca bloqueia) quando alguem da equipe do
 * Encontro tambem esta em outro Encontro de Projeto diferente no mesmo
 * horario (3.6, decisao 3). Sala/facilitador em conflito rejeitam com
 * 400 em vez de chegar aqui - ver `checkMeetingScheduleConflicts` no
 * backend.
 */
export type MeetingWriteResult = ApiMeeting & { scheduleWarnings?: string[] };

export type MeetingsListResponse = {
  data: ApiMeeting[];
  pagination: PaginationMeta;
};

/**
 * Equipe individual do Encontro (revisão da hierarquia de equipe,
 * 2026-11-21): vínculo pontual, sem janela de tempo - mesmo papel usado
 * em Oficina/Projeto (ActionPeopleParticipationRole).
 */
export type ApiMeetingTeamParticipation = {
  id: string;
  tenantId: string;
  meetingId: string;
  personId: string;
  role: ActionPeopleParticipationRole;
  createdAt: string;
  person: {
    id: string;
    fullName: string;
    avatarUrl: string | null;
    birthDate: string | null;
    status: string | null;
  };
};

export type AddMeetingTeamParticipationInput = {
  personIds: string[];
  role?: ActionPeopleParticipationRole;
};

export type AddMeetingTeamParticipationResponse = {
  created: number;
  skipped: number;
  cascaded: Array<{
    personId: string;
    fullName: string;
    activity: boolean;
    project: boolean;
  }>;
  scheduleWarnings?: string[];
};

export type MeetingInput = {
  /** Opcional - vazio gera "Encontro - data" automaticamente no backend. */
  title?: string | null;
  scheduledDate: string;
  startTime: string;
  endTime?: string | null;
  peopleGroupIds?: string[];
  percursoId?: string | null;
  salaId?: string | null;
  isExtraordinary?: boolean;
  notes?: string | null;
  planHtml?: string | null;
  executedHtml?: string | null;
  conclusionHtml?: string | null;
  photoPaths?: string[] | null;
};

export type MeetingUpdateInput = {
  /** String vazia regenera "Encontro - data" automaticamente no backend. */
  title?: string | null;
  scheduledDate?: string;
  startTime?: string;
  endTime?: string | null;
  peopleGroupIds?: string[];
  percursoId?: string | null;
  salaId?: string | null;
  isExtraordinary?: boolean;
  status?: OccurrenceStatus;
  notes?: string | null;
  planHtml?: string | null;
  executedHtml?: string | null;
  conclusionHtml?: string | null;
  photoPaths?: string[] | null;
};

export type MeetingTeamParticipantInput = {
  personId: string;
  role?: ActionPeopleParticipationRole;
};

export type BulkCreateMeetingsInput = {
  peopleGroupIds?: string[];
  teamParticipants?: MeetingTeamParticipantInput[];
  percursoId?: string | null;
  salaId?: string | null;
  startDate: string;
  endDate: string;
  daysOfWeek: WeekDay[];
  startTime: string;
  endTime?: string | null;
  notes?: string | null;
  planHtml?: string | null;
  executedHtml?: string | null;
  conclusionHtml?: string | null;
  photoPaths?: string[] | null;
  excludedDates?: string[];
};

/**
 * Fase 11 (sub-entrega 1): datas puladas automaticamente no confirmar
 * por terem conflito bloqueante (sala/facilitador) - nao abortam a
 * leva inteira (decisao do usuario).
 */
export type BulkCreateMeetingsResponse = {
  recurrenceBatchId: string;
  created: number;
  data: ApiMeeting[];
  skippedDates: Array<{ date: string; reason: string }>;
  scheduleWarnings: string[];
};

export type PreviewMeetingsInput = {
  startDate: string;
  endDate: string;
  daysOfWeek: WeekDay[];
  startTime: string;
  endTime?: string | null;
  salaId?: string | null;
  teamParticipants?: MeetingTeamParticipantInput[];
};

/**
 * Fase 11 (sub-entrega 1): cada data gerada ja vem com o conflito
 * calculado - `blocked` (motivo textual) quando sala/facilitador estao
 * ocupados nesse horario, `warnings` quando alguem da equipe tambem
 * esta em outro Encontro de Projeto diferente (nunca bloqueia).
 */
export type PreviewMeetingsResponse = {
  dates: Array<{ date: string; blocked: string | null; warnings: string[] }>;
};

/**
 * Fase 11 (sub-entrega 2): 2 operações distintas no mesmo input -
 * `status` (ex. "Cancelar a partir desta data", comportamento
 * original, sem mudança) OU `startTime` (novo, "editar série": muda
 * horário/sala dos Encontros futuros elegíveis, pulando quem já tem
 * registro ou conflito). Nunca os dois juntos.
 */
export type UpdateMeetingBatchInput =
  | { status: OccurrenceStatus; fromDate?: string }
  | {
      fromDate?: string;
      startTime: string;
      endTime?: string | null;
      salaId?: string | null;
    };

export type SkippedBatchMeeting = { meetingId: string; date: string; reason: string };

export type UpdateMeetingBatchResponse = {
  ok: true;
  updated: number;
  skippedMeetings?: SkippedBatchMeeting[];
  scheduleWarnings?: string[];
};

export type PreviewMeetingBatchUpdateInput = {
  fromDate?: string;
  startTime: string;
  endTime?: string | null;
  salaId?: string | null;
};

export type PreviewMeetingBatchUpdateResponse = {
  changed: Array<{
    meetingId: string;
    date: string;
    blocked: string | null;
    warnings: string[];
  }>;
  skippedMeetings: SkippedBatchMeeting[];
};

/**
 * Fase 17 (plano Oficinas/Percursos, Acompanhamento): tipos dos 4
 * relatorios novos de Projeto - todos so leitura, nunca armazenados.
 */
export type ApiProjectProgress = {
  total: number;
  scheduled: number;
  done: number;
  canceled: number;
  completionPercent: number | null;
};

export type ProjectAttendanceSummaryItem = ActionAttendanceSummaryItem & {
  action: { id: string; title: string };
};

export type ProjectAttendanceSummaryResponse = {
  data: ProjectAttendanceSummaryItem[];
  pagination: PaginationMeta;
};

export type ApiProjectOccurrence = ApiMeeting & {
  action: { id: string; title: string };
};

export type ProjectOccurrencesReportResponse = {
  data: ApiProjectOccurrence[];
  pagination: PaginationMeta;
};

export type ProjectPercursoProgressItem = {
  personId: string;
  fullName: string;
  percursoId: string;
  percursoName: string;
  averageScore: number | null;
  evaluatedCount: number;
  attendanceCount: number;
};

export type ProjectPercursoProgressResponse = {
  data: ProjectPercursoProgressItem[];
};
