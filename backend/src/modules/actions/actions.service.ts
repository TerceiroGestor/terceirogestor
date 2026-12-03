import { randomUUID } from 'crypto';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  ActionPeopleParticipationRole,
  ActionStatus,
  ActionTarget,
  AttendanceStatus,
  ParticipationKind,
  Prisma,
  ProjectParticipationRole,
} from '../../generated/prisma';
import type { JwtUser } from '../../core/auth/strategies/jwt.strategy';
import { PrismaService } from '../../core/prisma/prisma.service';
import { calculateAge } from '../../core/utils/age';
import { parseDateInput } from '../../core/utils/dates';
import {
  buildPaginationMeta,
  resolvePagination,
} from '../../core/utils/pagination';
import { normalizeString } from '../../core/utils/strings';
import {
  buildPeopleWhere,
  parseAdvancedFilters,
} from '../people/people.filters';
import { generateOccurrenceDates } from './action-occurrence-schedule';
import { meetingHasRecords } from './meeting-delete-rules';
import {
  computeAverageScore,
  computeCompletionPercent,
} from './project-progress-report';
import {
  buildFacilitadorConflictMessage,
  buildPersonWarningMessage,
  buildSalaConflictMessage,
  matchBulkScheduleConflicts,
  timeRangesOverlap,
  type FacilitadorConflictCandidate,
  type PersonWarningCandidate,
  type ScheduleConflictCandidate,
} from './meeting-schedule-conflicts';
import { AddMeetingTeamParticipationDto } from './dto/add-meeting-team-participation.dto';
import { CreateActionTypeDto } from './dto/create-action-type.dto';
import { CreateActionPeopleGroupDto } from './dto/create-action-people-group.dto';
import {
  BulkCreateActionOccurrencesDto,
  CreateActionOccurrenceDto,
  PreviewActionOccurrenceBatchUpdateDto,
  PreviewActionOccurrencesDto,
} from './dto/create-action-occurrence.dto';
import { ListActionOccurrencesQueryDto } from './dto/list-action-occurrences-query.dto';
import { CreateProjectActionPeopleParticipationDto } from './dto/create-project-action-people-participation.dto';
import { CreateProjectActionDto } from './dto/create-project-action.dto';
import { EndProjectActionPeopleParticipationDto } from './dto/end-project-action-people-participation.dto';
import { ListEligibleProjectActionPeopleQueryDto } from './dto/list-eligible-project-action-people-query.dto';
import { ListActionTypesQueryDto } from './dto/list-action-types-query.dto';
import { ListActionPeopleGroupsQueryDto } from './dto/list-action-people-groups-query.dto';
import { ListProjectActionAttendanceSummaryQueryDto } from './dto/list-project-action-attendance-summary-query.dto';
import { ListProjectActionAttendancesQueryDto } from './dto/list-project-action-attendances-query.dto';
import { ListProjectActionPeopleParticipationsQueryDto } from './dto/list-project-action-people-participations-query.dto';
import { ListProjectActionsQueryDto } from './dto/list-project-actions-query.dto';
import { ListProjectAttendanceSummaryQueryDto } from './dto/list-project-attendance-summary-query.dto';
import { ListProjectOccurrencesReportQueryDto } from './dto/list-project-occurrences-report-query.dto';
import { ListProjectPercursoProgressQueryDto } from './dto/list-project-percurso-progress-query.dto';
import {
  UpdateActionOccurrenceBatchDto,
  UpdateActionOccurrenceDto,
} from './dto/update-action-occurrence.dto';
import { UpdateActionTypeDto } from './dto/update-action-type.dto';
import { UpdateProjectActionDto } from './dto/update-project-action.dto';
import { UpsertProjectActionAttendancesDto } from './dto/upsert-project-action-attendances.dto';

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 200;
const MAX_BULK_OCCURRENCES = 200;
const MEETING_TEAM_PARTICIPATION_MAX = 10;

const TIME_OF_DAY_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

function combineDateAndTime(date: Date, time: string): Date {
  const match = TIME_OF_DAY_PATTERN.exec(time.trim());
  if (!match) throw new BadRequestException('Horario invalido (use HH:mm)');
  const combined = new Date(date.getTime());
  combined.setUTCHours(Number(match[1]), Number(match[2]), 0, 0);
  return combined;
}

function toDateOnlyString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function toTimeOfDay(date: Date): string {
  const hours = String(date.getUTCHours()).padStart(2, '0');
  const minutes = String(date.getUTCMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

/**
 * Título do Encontro (2026-11-21): sempre tem um valor real - se o
 * usuário não escrever nada na criação/edição (ou num lote de
 * agendamento, que nunca pede título por item), gera esse padrão. Fica
 * editável depois - não é travado como os títulos auto-gerados de outras
 * telas.
 */
function buildDefaultMeetingTitle(scheduledDate: Date): string {
  const day = String(scheduledDate.getUTCDate()).padStart(2, '0');
  const month = String(scheduledDate.getUTCMonth() + 1).padStart(2, '0');
  const year = scheduledDate.getUTCFullYear();
  return `Encontro - ${day}/${month}/${year}`;
}

function ensureValidPeriod(params: {
  startsAt?: Date | null;
  endsAt?: Date | null;
}) {
  const startsAt = params.startsAt ?? null;
  const endsAt = params.endsAt ?? null;
  if (startsAt && endsAt && startsAt > endsAt) {
    throw new BadRequestException('Periodo invalido: inicio maior que termino');
  }
}

/// Fase 4 (plano Oficinas/Percursos, redefinida 2026-11-30): faixa etaria
/// e da Oficina, nao do tipo (mesmo ActivityType pode servir publicos
/// diferentes). Mesma forma de ensureValidAgeRange (people-groups.service.ts).
function ensureValidActivityAgeRange(params: {
  ageMin?: number | null;
  ageMax?: number | null;
}) {
  const ageMin = params.ageMin ?? null;
  const ageMax = params.ageMax ?? null;
  if (ageMin !== null && ageMax !== null && ageMin > ageMax) {
    throw new BadRequestException(
      'Faixa etaria invalida: minima maior que maxima',
    );
  }
}

/// Entrada direta de Participante (createProjectActionPeopleParticipation):
/// bloqueia (400) fora da faixa - mesmo padrao de assertPersonFitsAgeRange
/// (Fase 9). Fan-out de Grupo usa a variante nao-throwing abaixo.
function assertPersonFitsActivityAgeRange(params: {
  activityTitle: string;
  ageMin: number | null;
  ageMax: number | null;
  birthDate: Date | null;
  atDate: Date;
}) {
  if (params.ageMin === null && params.ageMax === null) return;
  if (!params.birthDate) return;

  const age = calculateAge(params.birthDate, params.atDate);
  if (params.ageMin !== null && age < params.ageMin) {
    throw new BadRequestException(
      `Pessoa tem ${age} anos; a Oficina "${params.activityTitle}" exige no minimo ${params.ageMin}.`,
    );
  }
  if (params.ageMax !== null && age > params.ageMax) {
    throw new BadRequestException(
      `Pessoa tem ${age} anos; a Oficina "${params.activityTitle}" exige no maximo ${params.ageMax}.`,
    );
  }
}

/// Fan-out de Grupo -> Participante direto (syncParticipantPeopleGroupScope):
/// decisao do usuario (2026-11-30) e so pular quem esta fora da faixa, sem
/// bloquear o vinculo do Grupo inteiro a Oficina.
function personFitsActivityAgeRange(params: {
  ageMin: number | null;
  ageMax: number | null;
  birthDate: Date | null;
  atDate: Date;
}): boolean {
  if (params.ageMin === null && params.ageMax === null) return true;
  if (!params.birthDate) return true;

  const age = calculateAge(params.birthDate, params.atDate);
  if (params.ageMin !== null && age < params.ageMin) return false;
  if (params.ageMax !== null && age > params.ageMax) return false;
  return true;
}

function normalizeHtml(value: string | null | undefined) {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function normalizePhotoPaths(value: string[] | null | undefined) {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const items = (value ?? [])
    .map((p) => (typeof p === 'string' ? p.trim() : ''))
    .filter(Boolean);
  const unique = Array.from(new Set(items));
  return unique.length ? unique.slice(0, 5) : null;
}

function normalizeTags(tags?: string[] | null) {
  if (!tags) return null;
  const cleaned = Array.from(
    new Set(tags.map((tag) => tag.trim()).filter(Boolean)),
  );
  return cleaned.length ? JSON.stringify(cleaned) : null;
}

function parseTags(value: string | null | undefined) {
  if (!value) return [] as string[];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.map((tag) => String(tag ?? '').trim()).filter(Boolean)
      : [];
  } catch {
    return [];
  }
}

function parseMentionUserIds(value: Prisma.JsonValue | null | undefined) {
  if (!Array.isArray(value)) return [];
  return Array.from(
    new Set(value.map((entry) => String(entry ?? '').trim()).filter(Boolean)),
  );
}

function resolvePrimaryActionPeopleGroup(action: {
  peopleGroups?: Array<{
    peopleGroupId: string;
    participationKind?: ParticipationKind;
    peopleGroup?: {
      id: string;
      name: string;
      category?: string | null;
      description?: string | null;
      ageMin?: number | null;
      ageMax?: number | null;
      isActive?: boolean;
    } | null;
  }>;
}) {
  const rows = action.peopleGroups ?? [];
  return (
    rows.find((row) => row.participationKind === 'PARTICIPANT') ??
    rows[0] ??
    null
  );
}

const mapCommentAuthor = (
  user:
    | {
      id: string;
      name: string | null;
      email: string | null;
      avatarUrl?: string | null;
    }
    | null
    | undefined,
) => ({
  id: user?.id ?? null,
  name: user?.name?.trim() || user?.email || 'Equipe interna',
  email: user?.email ?? null,
  avatarUrl: user?.avatarUrl ?? null,
});

const mapProjectActionCommentItem = (comment: {
  id: string;
  body: string;
  mentionUserIds: Prisma.JsonValue | null;
  createdAt: Date;
  updatedAt: Date;
  authorUser?: {
    id: string;
    name: string | null;
    email: string | null;
    avatarUrl?: string | null;
  } | null;
}) => ({
  id: comment.id,
  body: comment.body,
  mentionUserIds: parseMentionUserIds(comment.mentionUserIds),
  author: mapCommentAuthor(comment.authorUser),
  createdAt: comment.createdAt,
  updatedAt: comment.updatedAt,
});

const mapProjectActionAttachmentItem = (attachment: {
  id: string;
  label: string;
  filePath: string;
  mimeType: string | null;
  fileSizeBytes: number | null;
  createdAt: Date;
  updatedAt: Date;
  uploadedByUser?: {
    id: string;
    name: string | null;
    email: string | null;
    avatarUrl?: string | null;
  } | null;
}) => ({
  id: attachment.id,
  label: attachment.label,
  filePath: attachment.filePath,
  mimeType: attachment.mimeType ?? null,
  fileSizeBytes: attachment.fileSizeBytes ?? null,
  uploadedBy: attachment.uploadedByUser
    ? {
      id: attachment.uploadedByUser.id,
      name:
        attachment.uploadedByUser.name?.trim() ||
        attachment.uploadedByUser.email ||
        'Equipe interna',
      email: attachment.uploadedByUser.email ?? null,
      avatarUrl: attachment.uploadedByUser.avatarUrl ?? null,
    }
    : null,
  createdAt: attachment.createdAt,
  updatedAt: attachment.updatedAt,
});

function serializeProjectAction(action: any) {
  const primaryPeopleGroup = resolvePrimaryActionPeopleGroup(action);
  const participantGroups = (action.peopleGroups ?? []).filter(
    (row: { participationKind?: ParticipationKind }) =>
      row.participationKind === 'PARTICIPANT',
  );
  return {
    ...action,
    peopleGroupId: primaryPeopleGroup?.peopleGroupId ?? null,
    peopleGroupIds: participantGroups.map(
      (row: { peopleGroupId: string }) => row.peopleGroupId,
    ),
    tags: parseTags(action.tags),
    peopleGroup: primaryPeopleGroup?.peopleGroup ?? null,
    peopleGroups: participantGroups.map(
      (row: { peopleGroupId: string; peopleGroup: unknown }) => ({
        peopleGroupId: row.peopleGroupId,
        peopleGroup: row.peopleGroup,
      }),
    ),
    comments: action.comments?.map(mapProjectActionCommentItem) ?? [],
    attachments: action.attachments?.map(mapProjectActionAttachmentItem) ?? [],
    percursoIds: (action.percursos ?? []).map(
      (row: { percursoId: string }) => row.percursoId,
    ),
    percursos: (action.percursos ?? []).map(
      (row: { percursoId: string; percurso: unknown }) => ({
        percursoId: row.percursoId,
        percurso: row.percurso,
      }),
    ),
    // Total de Encontros (Meeting, relacao `occurrences`) dessa Atividade -
    // coluna "Encontros" na lista (actions-list-module-client-page.tsx).
    meetingsCount: action._count?.occurrences ?? 0,
    _count: undefined,
  };
}

/**
 * Revisao da estrutura de Projetos (2026-11-24): Grupos deixou de ser
 * exclusivo de `target === 'PEOPLE_GROUP'` - toda Atividade aceita Grupos
 * agora (so vira um atalho que fan-out em participante direto, ver
 * `fanOutGroupToDirectParticipants`). `target`/`targetEnrollmentId`
 * continuam existindo (sem migration de remocao) mas perderam a
 * obrigatoriedade - por isso essa funcao so dedup/normaliza, nao zera mais
 * nada com base no `target`.
 */
function resolveScopeFromTarget(params: {
  target: ActionTarget;
  peopleGroupIds: string[];
  targetEnrollmentId: string | null;
}) {
  return {
    peopleGroupIds: [...new Set(params.peopleGroupIds)],
    targetEnrollmentId: params.target === 'ENROLLMENT' ? params.targetEnrollmentId : null,
  };
}

const projectActionInclude = {
  project: { select: { id: true, name: true } },
  actionType: { select: { id: true, name: true, target: true } },
  goal: { select: { id: true, title: true } },
  etapa: { select: { id: true, name: true } },
  createdByUser: { select: { id: true, name: true, email: true } },
  peopleGroups: {
    where: { participationKind: 'PARTICIPANT' },
    include: {
      peopleGroup: {
        select: {
          id: true,
          name: true,
          category: true,
          description: true,
          ageMin: true,
          ageMax: true,
          isActive: true,
        },
      },
    },
    orderBy: { createdAt: 'asc' },
  },
  targetEnrollment: {
    include: {
      person: {
        select: {
          id: true,
          fullName: true,
          socialName: true,
          birthDate: true,
          status: true,
          avatarUrl: true,
          peopleGroupParticipations: {
            where: { isActive: true, deletedAt: null },
            select: {
              peopleGroup: {
                select: {
                  id: true,
                  name: true,
                  category: true,
                },
              },
            },
          },
        },
      },
    },
  },
  _count: { select: { occurrences: true } },
} satisfies Prisma.ActivityInclude;

const actionOccurrenceInclude = {
  peopleGroups: {
    include: { peopleGroup: { select: { id: true, name: true } } },
    orderBy: { createdAt: 'asc' },
  },
  percurso: { select: { id: true, name: true } },
  sala: { select: { id: true, name: true } },
} satisfies Prisma.MeetingInclude;

function serializeMeeting(occurrence: {
  peopleGroups?: Array<{
    peopleGroupId: string;
    peopleGroup: { id: string; name: string };
  }>;
  [key: string]: unknown;
}) {
  const peopleGroups = occurrence.peopleGroups ?? [];
  return {
    ...occurrence,
    peopleGroupIds: peopleGroups.map((row) => row.peopleGroupId),
    peopleGroup: peopleGroups[0]?.peopleGroup ?? null,
  };
}

function buildProjectActionWhere(params: {
  tenantId: string;
  userId: string;
  canReadAll: boolean;
  query: ListProjectActionsQueryDto;
  projectId?: string | null;
}) {
  const { tenantId, userId, canReadAll, query } = params;
  const q = normalizeString(query.q);
  const effectiveMine = canReadAll ? (query.mine ?? false) : true;
  const resolvedProjectId = params.projectId ?? query.projectId ?? null;
  const scopedPeopleGroupId = query.peopleGroupId ?? null;
  const and: Prisma.ActivityWhereInput[] = [];

  if (query.actionTypeId) {
    and.push({ actionTypeId: query.actionTypeId });
  }
  if (scopedPeopleGroupId) {
    and.push({
      peopleGroups: {
        some: {
          participationKind: 'PARTICIPANT',
          peopleGroupId: scopedPeopleGroupId,
        },
      },
    });
  }
  if (q) {
    and.push({
      OR: [
        { title: { contains: q } },
        { tags: { contains: q } },
        { internalNotes: { contains: q } },
        { actionType: { name: { contains: q } } },
        { project: { name: { contains: q } } },
        { peopleGroups: { some: { peopleGroup: { name: { contains: q } } } } },
        {
          peopleGroups: {
            some: { peopleGroup: { category: { contains: q } } },
          },
        },
      ],
    });
  }

  return {
    tenantId,
    deletedAt: null,
    ...(resolvedProjectId ? { projectId: resolvedProjectId } : {}),
    ...(effectiveMine ? { createdByUserId: userId } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(and.length ? { AND: and } : {}),
  } satisfies Prisma.ActivityWhereInput;
}

@Injectable()
export class ActionsService {
  constructor(private readonly prisma: PrismaService) { }

  private async hasPermission(tenantId: string, userId: string, key: string) {
    const row = await this.prisma.rolePermission.findFirst({
      where: {
        tenantId,
        permission: { key },
        role: { users: { some: { userId } } },
      },
      select: { id: true },
    });
    return Boolean(row);
  }

  private async ensureProjectExists(tenantId: string, projectId: string) {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, tenantId },
      select: { id: true },
    });
    if (!project) throw new NotFoundException('Projeto nao encontrado');
  }

  private async ensurePeopleGroupBelongsToProject(
    tenantId: string,
    projectId: string,
    peopleGroupId: string,
    participationKind: ParticipationKind = 'PARTICIPANT',
  ) {
    const peopleGroupLink = await this.prisma.projectPeopleGroup.findFirst({
      where: { tenantId, projectId, peopleGroupId, participationKind },
      select: { id: true },
    });
    if (!peopleGroupLink)
      throw new BadRequestException('Grupos invalido');
  }

  private async ensureParticipantPeopleGroupsBelongToAction(
    tenantId: string,
    actionId: string,
    peopleGroupIds: string[],
  ) {
    const uniqueIds = Array.from(new Set(peopleGroupIds));
    await Promise.all(
      uniqueIds.map((peopleGroupId) =>
        this.ensurePeopleGroupBelongsToAction(
          tenantId,
          actionId,
          peopleGroupId,
          'PARTICIPANT',
        ),
      ),
    );
    return uniqueIds;
  }

  private async ensurePeopleGroupBelongsToAction(
    tenantId: string,
    actionId: string,
    peopleGroupId: string,
    participationKind: ParticipationKind = 'PARTICIPANT',
  ) {
    const peopleGroupLink = await this.prisma.activityPeopleGroup.findFirst({
      where: {
        tenantId,
        actionId,
        peopleGroupId,
        participationKind,
      },
      select: { id: true },
    });
    if (!peopleGroupLink)
      throw new BadRequestException(
        'Grupos invalido para esta atividade',
      );
  }

  private async ensureEnrollmentBelongsToProject(
    tenantId: string,
    projectId: string,
    enrollmentId: string,
  ) {
    const enrollment = await this.prisma.projectEnrollment.findFirst({
      where: { id: enrollmentId, tenantId, projectId, deletedAt: null },
      select: { id: true },
    });
    if (!enrollment) throw new BadRequestException('Participante invalido');
  }

  private async ensureGoalBelongsToProject(
    tenantId: string,
    projectId: string,
    goalId: string,
  ) {
    const goal = await this.prisma.goal.findFirst({
      where: { id: goalId, tenantId, projectId },
      select: { id: true },
    });
    if (!goal) throw new BadRequestException('Meta invalida');
  }

  private async ensureEtapaBelongsToProject(
    tenantId: string,
    projectId: string,
    etapaId: string,
  ) {
    const etapa = await this.prisma.etapa.findFirst({
      where: { id: etapaId, tenantId, projectId },
      select: { id: true },
    });
    if (!etapa) throw new BadRequestException('Etapa invalida');
  }

  /// Fase 6 (plano Oficinas/Percursos): Percurso e catalogo tenant-wide
  /// (nao por projeto, diferente de Goal/Etapa) - so precisa existir no
  /// tenant pra entrar em `Activity.percursoIds`.
  private async ensurePercursoExists(tenantId: string, percursoId: string) {
    const percurso = await this.prisma.percurso.findFirst({
      where: { id: percursoId, tenantId },
      select: { id: true },
    });
    if (!percurso) throw new BadRequestException('Percurso invalido');
  }

  /// Fase 6: Encontro->Percurso e 1:1, restrito aos Percursos ja
  /// vinculados a Oficina (OficinaPercurso) - mesma logica de
  /// ensurePeopleGroupBelongsToAction.
  private async ensurePercursoBelongsToAction(
    tenantId: string,
    actionId: string,
    percursoId: string,
  ) {
    const link = await this.prisma.oficinaPercurso.findFirst({
      where: { tenantId, actionId, percursoId },
      select: { id: true },
    });
    if (!link)
      throw new BadRequestException('Percurso invalido para esta oficina');
  }

  /// Fase 6: join simples Oficina<->Percurso (OficinaPercurso), sem
  /// fan-out de pessoas - diferente de syncParticipantPeopleGroupScope,
  /// que fan-out participantes do Grupo. So deleteMany + createMany.
  private async syncOficinaPercursos(params: {
    tenantId: string;
    actionId: string;
    percursoIds: string[];
  }) {
    await this.prisma.oficinaPercurso.deleteMany({
      where: { tenantId: params.tenantId, actionId: params.actionId },
    });

    if (params.percursoIds.length) {
      await this.prisma.oficinaPercurso.createMany({
        data: params.percursoIds.map((percursoId) => ({
          tenantId: params.tenantId,
          actionId: params.actionId,
          percursoId,
        })),
      });
    }
  }

  /// Fase 10 (plano Oficinas/Percursos): Sala e catalogo tenant-wide,
  /// sem restricao de Oficina/Projeto (diferente de Percurso) - qualquer
  /// Encontro pode reservar qualquer Sala ativa ou nao (so o cadastro
  /// filtra isActive, igual Eixo/Percurso).
  private async ensureSalaExists(tenantId: string, salaId: string) {
    const sala = await this.prisma.sala.findFirst({
      where: { id: salaId, tenantId },
      select: { id: true },
    });
    if (!sala) throw new BadRequestException('Sala invalida');
  }

  /// Fase 10 (3.6, decisao 10 confirmada com o usuario 2026-12-02: sempre
  /// bloqueio, sem excecao de negocio): sala e facilitador (`MeetingTeamParticipation`
  /// com role FACILITADOR) nao podem estar em 2 Encontros com horario
  /// sobreposto - tenant-wide, nao so dentro da mesma Oficina/Projeto -
  /// rejeita com 400. Pessoa (qualquer papel de equipe) so gera aviso
  /// quando o outro Encontro e de um Projeto diferente (decisao 3, ja
  /// confirmada antes deste plano) - nunca bloqueia, so avisa.
  private async checkMeetingScheduleConflicts(params: {
    tenantId: string;
    projectId: string;
    excludeMeetingId?: string;
    scheduledDate: Date;
    startTime: Date;
    endTime: Date | null;
    salaId?: string | null;
    facilitadorPersonIds?: string[];
    warningPersonIds?: string[];
  }): Promise<string[]> {
    const excludeFilter = params.excludeMeetingId
      ? { id: { not: params.excludeMeetingId } }
      : {};

    if (params.salaId) {
      const sameRoomMeetings = await this.prisma.meeting.findMany({
        where: {
          tenantId: params.tenantId,
          salaId: params.salaId,
          scheduledDate: params.scheduledDate,
          status: { not: 'CANCELED' },
          ...excludeFilter,
        },
        select: { title: true, startTime: true, endTime: true },
      });
      const conflict = sameRoomMeetings.find((meeting) =>
        timeRangesOverlap(
          params.startTime,
          params.endTime,
          meeting.startTime,
          meeting.endTime,
        ),
      );
      if (conflict) {
        throw new BadRequestException(buildSalaConflictMessage(conflict.title));
      }
    }

    if (params.facilitadorPersonIds?.length) {
      const otherFacilitations =
        await this.prisma.meetingTeamParticipation.findMany({
          where: {
            tenantId: params.tenantId,
            role: 'FACILITADOR',
            personId: { in: params.facilitadorPersonIds },
            meeting: {
              scheduledDate: params.scheduledDate,
              status: { not: 'CANCELED' },
              ...excludeFilter,
            },
          },
          select: {
            person: { select: { fullName: true } },
            meeting: {
              select: { title: true, startTime: true, endTime: true },
            },
          },
        });
      const conflict = otherFacilitations.find((row) =>
        timeRangesOverlap(
          params.startTime,
          params.endTime,
          row.meeting.startTime,
          row.meeting.endTime,
        ),
      );
      if (conflict) {
        throw new BadRequestException(
          buildFacilitadorConflictMessage(
            conflict.person.fullName,
            conflict.meeting.title,
          ),
        );
      }
    }

    const warnings: string[] = [];
    if (params.warningPersonIds?.length) {
      const otherParticipations =
        await this.prisma.meetingTeamParticipation.findMany({
          where: {
            tenantId: params.tenantId,
            personId: { in: params.warningPersonIds },
            meeting: {
              scheduledDate: params.scheduledDate,
              status: { not: 'CANCELED' },
              action: { projectId: { not: params.projectId } },
              ...excludeFilter,
            },
          },
          select: {
            personId: true,
            person: { select: { fullName: true } },
            meeting: {
              select: { title: true, startTime: true, endTime: true },
            },
          },
        });
      const warnedPersonIds = new Set<string>();
      for (const row of otherParticipations) {
        if (warnedPersonIds.has(row.personId)) continue;
        if (
          timeRangesOverlap(
            params.startTime,
            params.endTime,
            row.meeting.startTime,
            row.meeting.endTime,
          )
        ) {
          warnedPersonIds.add(row.personId);
          warnings.push(
            buildPersonWarningMessage(row.person.fullName, row.meeting.title),
          );
        }
      }
    }

    return warnings;
  }

  /// Fase 11 (sub-entrega 1, plano Oficinas/Percursos): versao em lote
  /// de checkMeetingScheduleConflicts, usada so por previewActionOccurrences/
  /// bulkCreateActionOccurrences - metodo separado (nao reaproveita o de
  /// cima) pra nao arriscar regressao no fluxo singular, ja em producao.
  /// Busca os candidatos 1x no intervalo [dates[0], dates[last]] (N datas
  /// geradas = 3 queries, nao N*3); o casamento por data fica em
  /// matchBulkScheduleConflicts (meeting-schedule-conflicts.ts), funcao
  /// pura testada isoladamente sem mock de Prisma.
  private async checkBulkMeetingScheduleConflicts(params: {
    tenantId: string;
    projectId: string;
    dates: Date[];
    startTime: string;
    endTime?: string | null;
    salaId?: string | null;
    facilitadorPersonIds?: string[];
    warningPersonIds?: string[];
    /// Fase 11 (sub-entrega 2): ids dos proprios Encontros sendo
    /// editados (nao datas novas) - excluidos das 3 queries de
    /// candidato pra um Encontro nao "conflitar com ele mesmo" (mesma
    /// sala/horario atual, antes da mudanca proposta).
    excludeMeetingIds?: string[];
  }): Promise<{
    blockedDates: Map<string, string>;
    warningsByDate: Map<string, string[]>;
  }> {
    if (params.dates.length === 0) {
      return { blockedDates: new Map(), warningsByDate: new Map() };
    }

    const dateKeys = new Set(
      params.dates.map((date) => toDateOnlyString(date)),
    );
    const proposedByDate = new Map<
      string,
      { startTime: Date; endTime: Date | null }
    >();
    for (const date of params.dates) {
      proposedByDate.set(toDateOnlyString(date), {
        startTime: combineDateAndTime(date, params.startTime),
        endTime: params.endTime
          ? combineDateAndTime(date, params.endTime)
          : null,
      });
    }
    const rangeStart = params.dates[0];
    const rangeEnd = params.dates[params.dates.length - 1];
    const excludeFilter = params.excludeMeetingIds?.length
      ? { id: { notIn: params.excludeMeetingIds } }
      : {};

    let salaCandidates: ScheduleConflictCandidate[] = [];
    if (params.salaId) {
      const sameRoomMeetings = await this.prisma.meeting.findMany({
        where: {
          tenantId: params.tenantId,
          salaId: params.salaId,
          scheduledDate: { gte: rangeStart, lte: rangeEnd },
          status: { not: 'CANCELED' },
          ...excludeFilter,
        },
        select: {
          title: true,
          scheduledDate: true,
          startTime: true,
          endTime: true,
        },
      });
      salaCandidates = sameRoomMeetings.map((meeting) => ({
        dateKey: toDateOnlyString(meeting.scheduledDate),
        startTime: meeting.startTime,
        endTime: meeting.endTime,
        title: meeting.title,
      }));
    }

    let facilitadorCandidates: FacilitadorConflictCandidate[] = [];
    if (params.facilitadorPersonIds?.length) {
      const otherFacilitations =
        await this.prisma.meetingTeamParticipation.findMany({
          where: {
            tenantId: params.tenantId,
            role: 'FACILITADOR',
            personId: { in: params.facilitadorPersonIds },
            meeting: {
              scheduledDate: { gte: rangeStart, lte: rangeEnd },
              status: { not: 'CANCELED' },
              ...excludeFilter,
            },
          },
          select: {
            person: { select: { fullName: true } },
            meeting: {
              select: {
                title: true,
                scheduledDate: true,
                startTime: true,
                endTime: true,
              },
            },
          },
        });
      facilitadorCandidates = otherFacilitations.map((row) => ({
        dateKey: toDateOnlyString(row.meeting.scheduledDate),
        startTime: row.meeting.startTime,
        endTime: row.meeting.endTime,
        title: row.meeting.title,
        fullName: row.person.fullName,
      }));
    }

    let personCandidates: PersonWarningCandidate[] = [];
    if (params.warningPersonIds?.length) {
      const otherParticipations =
        await this.prisma.meetingTeamParticipation.findMany({
          where: {
            tenantId: params.tenantId,
            personId: { in: params.warningPersonIds },
            meeting: {
              scheduledDate: { gte: rangeStart, lte: rangeEnd },
              status: { not: 'CANCELED' },
              action: { projectId: { not: params.projectId } },
              ...excludeFilter,
            },
          },
          select: {
            personId: true,
            person: { select: { fullName: true } },
            meeting: {
              select: {
                title: true,
                scheduledDate: true,
                startTime: true,
                endTime: true,
              },
            },
          },
        });
      personCandidates = otherParticipations.map((row) => ({
        dateKey: toDateOnlyString(row.meeting.scheduledDate),
        startTime: row.meeting.startTime,
        endTime: row.meeting.endTime,
        title: row.meeting.title,
        personId: row.personId,
        fullName: row.person.fullName,
      }));
    }

    return matchBulkScheduleConflicts({
      dateKeys,
      proposedByDate,
      salaCandidates,
      facilitadorCandidates,
      personCandidates,
    });
  }

  // Fase 3 do plano mestre: uma pessoa pode ter presenca em N encontros
  // (Meeting) no mesmo dia, mas conta como 1 unico dia de permanencia no
  // servico. Reavalia do zero (nao incrementa/decrementa) para que
  // corrigir uma presenca de PRESENT para ABSENT remova a presenca diaria
  // quando nao sobra nenhum outro encontro PRESENT naquele dia.
  private async syncDailyAttendanceForPersonDate(
    tenantId: string,
    personId: string,
    date: Date,
  ) {
    const hasPresence = await this.prisma.meetingAttendance.count({
      where: {
        tenantId,
        status: 'PRESENT',
        enrollment: { personId },
        occurrence: { scheduledDate: date },
      },
    });

    if (hasPresence > 0) {
      await this.prisma.dailyAttendance.upsert({
        where: { tenantId_personId_date: { tenantId, personId, date } },
        create: { tenantId, personId, date },
        update: {},
      });
    } else {
      await this.prisma.dailyAttendance.deleteMany({
        where: { tenantId, personId, date },
      });
    }
  }

  // Reavalia a presenca diaria de um conjunto de pessoas para uma data -
  // usado depois de qualquer escrita em lote que mude presenca (upsert,
  // exclusao de encontro, exclusao de atividade inteira).
  private async syncDailyAttendanceForPeopleDate(
    tenantId: string,
    personIds: Iterable<string>,
    date: Date,
  ) {
    const uniquePersonIds = Array.from(new Set(personIds));
    for (const personId of uniquePersonIds) {
      await this.syncDailyAttendanceForPersonDate(tenantId, personId, date);
    }
  }

  private serializeEnrollment<T>(enrollment: T) {
    const person = (enrollment as any).person;
    const peopleGroups = (person?.peopleGroupParticipations ?? [])
      .map(
        (participation: { peopleGroup?: unknown }) => participation.peopleGroup,
      )
      .filter((peopleGroup: unknown) => Boolean(peopleGroup));
    const withPersonFlags =
      person && person._count
        ? {
          ...person,
          hasHealthCondition: (person._count.healthConditions ?? 0) > 0,
          hasMedication: (person._count.medications ?? 0) > 0,
          _count: undefined,
          peopleGroupParticipations: undefined,
        }
        : person;
    return {
      ...enrollment,
      ...(person ? { person: withPersonFlags } : {}),
      cycle: null,
      peopleGroups,
    };
  }

  private async ensureProjectActionExists(
    user: JwtUser,
    projectId: string,
    actionId: string,
  ) {
    const canReadAll = await this.hasPermission(
      user.tenantId,
      user.userId,
      'actions.manage',
    );
    const action = await this.prisma.activity.findFirst({
      where: { id: actionId, tenantId: user.tenantId, projectId, deletedAt: null },
      include: {
        actionType: { select: { id: true, name: true, target: true } },
        goal: { select: { id: true, title: true } },
        etapa: { select: { id: true, name: true } },
        createdByUser: { select: { id: true, name: true, email: true } },
        peopleGroups: {
          where: { participationKind: 'PARTICIPANT' },
          include: {
            peopleGroup: {
              select: {
                id: true,
                name: true,
                category: true,
                description: true,
                ageMin: true,
                ageMax: true,
                isActive: true,
              },
            },
          },
          orderBy: { createdAt: 'asc' },
        },
        percursos: {
          include: {
            percurso: {
              select: {
                id: true,
                name: true,
                description: true,
                sensitive: true,
                isActive: true,
                eixoId: true,
              },
            },
          },
          orderBy: { createdAt: 'asc' },
        },
        targetEnrollment: {
          include: {
            person: {
              select: {
                id: true,
                fullName: true,
                socialName: true,
                birthDate: true,
                status: true,
                avatarUrl: true,
                peopleGroupParticipations: {
                  where: { isActive: true, deletedAt: null },
                  select: {
                    peopleGroup: {
                      select: {
                        id: true,
                        name: true,
                        category: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
        comments: {
          orderBy: { createdAt: 'desc' },
          include: {
            authorUser: {
              select: { id: true, name: true, email: true, avatarUrl: true },
            },
          },
        },
        attachments: {
          orderBy: { createdAt: 'desc' },
          include: {
            uploadedByUser: {
              select: { id: true, name: true, email: true, avatarUrl: true },
            },
          },
        },
      },
    });
    if (!action) throw new NotFoundException('Acao nao encontrada');
    if (!canReadAll && action.createdByUserId !== user.userId) {
      throw new ForbiddenException('Permissao negada');
    }
    return serializeProjectAction(action);
  }

  /**
   * Mapa personType -> matricula de projeto (so usado quando um membro de
   * Grupo adicionado via `fanOutGroupToDirectParticipants` ainda nao tem
   * `ProjectEnrollment` - revisao da estrutura de Projetos, 2026-11-24).
   */
  private static readonly PERSON_TYPE_TO_ENROLLMENT_ROLE: Record<
    string,
    { role: ProjectParticipationRole; participationKind: ParticipationKind }
  > = {
    Atendido: { role: 'PUBLICO_ATENDIDO', participationKind: 'PARTICIPANT' },
    Familiar: { role: 'FAMILIAR', participationKind: 'PARTICIPANT' },
    Funcionario: { role: 'FUNCIONARIO', participationKind: 'TEAM' },
    Voluntario: { role: 'VOLUNTARIO', participationKind: 'TEAM' },
    Oficineiro: { role: 'OFICINEIRO', participationKind: 'TEAM' },
    Parceiro: { role: 'PARCEIRO', participationKind: 'TEAM' },
    Doador: { role: 'DOADOR', participationKind: 'TEAM' },
  };

  /**
   * Grupo -> participante direto (Atividade ou Encontro), com matricula
   * automatica pra quem ainda nao tem (revisao da estrutura de Projetos,
   * 2026-11-24): "adicionar Grupo" e so um atalho pra preencher a lista de
   * vinculos diretos, nao uma fonte de verdade por si - cada membro ativo
   * do Grupo ganha um registro individual via `linkPerson` (quem chama
   * decide se isso vira `ProjectActionPeopleParticipation` - Atividade -
   * ou `MeetingAttendance` - Encontro).
   */
  private async fanOutGroupToDirectParticipants(params: {
    tenantId: string;
    projectId: string;
    peopleGroupId: string;
    /// Faixa etaria da Oficina (Fase 4) - so se aplica ao fan-out de
    /// Participante direto; omitido (null) pro fan-out de presenca do
    /// Encontro (fanOutGroupsToMeetingAttendance), que nao tem esse filtro.
    ageMin?: number | null;
    ageMax?: number | null;
    linkPerson: (enrollmentId: string, personId: string) => Promise<void>;
  }) {
    const members = await this.prisma.peopleGroupParticipation.findMany({
      where: {
        tenantId: params.tenantId,
        peopleGroupId: params.peopleGroupId,
        isActive: true,
        deletedAt: null,
      },
      select: {
        personId: true,
        person: { select: { personType: true, birthDate: true } },
      },
    });

    const atDate = new Date();
    for (const member of members) {
      if (
        !personFitsActivityAgeRange({
          ageMin: params.ageMin ?? null,
          ageMax: params.ageMax ?? null,
          birthDate: member.person.birthDate,
          atDate,
        })
      ) {
        continue;
      }

      let enrollment = await this.prisma.projectEnrollment.findFirst({
        where: {
          tenantId: params.tenantId,
          projectId: params.projectId,
          personId: member.personId,
          status: 'ACTIVE',
          deletedAt: null,
        },
        select: { id: true },
      });

      if (!enrollment) {
        const mapping =
          ActionsService.PERSON_TYPE_TO_ENROLLMENT_ROLE[member.person.personType ?? ''] ?? {
            role: 'PUBLICO_ATENDIDO' as ProjectParticipationRole,
            participationKind: 'PARTICIPANT' as ParticipationKind,
          };
        enrollment = await this.prisma.projectEnrollment.create({
          data: {
            tenantId: params.tenantId,
            projectId: params.projectId,
            personId: member.personId,
            status: 'ACTIVE',
            participationKind: mapping.participationKind,
            role: mapping.role,
            startsAt: new Date(),
          },
          select: { id: true },
        });
      }

      await params.linkPerson(enrollment.id, member.personId);
    }
  }

  /**
   * Chamar depois de validar `peopleGroupIds` (ensurePeopleGroupBelongsToProject
   * em cada um) - este metodo nao revalida, para nao escrever a Activity e
   * so depois falhar com um id invalido, deixando um registro orfao sem
   * nenhum Grupos-alvo. `previousPeopleGroupIds` (so em update) delimita o
   * fan-out so pros Grupos novos - remover um Grupo da lista nao desfaz os
   * vinculos diretos ja criados (participante direto e independente do
   * Grupo de origem a partir daí).
   */
  private async syncParticipantPeopleGroupScope(params: {
    tenantId: string;
    projectId: string;
    actionId: string;
    peopleGroupIds: string[];
    previousPeopleGroupIds?: string[];
    ageMin?: number | null;
    ageMax?: number | null;
  }) {
    await this.prisma.activityPeopleGroup.deleteMany({
      where: {
        tenantId: params.tenantId,
        actionId: params.actionId,
        participationKind: 'PARTICIPANT',
      },
    });

    if (params.peopleGroupIds.length) {
      await this.prisma.activityPeopleGroup.createMany({
        data: params.peopleGroupIds.map((peopleGroupId) => ({
          tenantId: params.tenantId,
          actionId: params.actionId,
          peopleGroupId,
          participationKind: 'PARTICIPANT' as const,
        })),
      });
    }

    const previous = new Set(params.previousPeopleGroupIds ?? []);
    const newGroupIds = params.peopleGroupIds.filter((id) => !previous.has(id));
    for (const peopleGroupId of newGroupIds) {
      await this.fanOutGroupToDirectParticipants({
        tenantId: params.tenantId,
        projectId: params.projectId,
        peopleGroupId,
        ageMin: params.ageMin ?? null,
        ageMax: params.ageMax ?? null,
        linkPerson: async (enrollmentId, personId) => {
          const existing =
            await this.prisma.projectActionPeopleParticipation.findFirst({
              where: {
                tenantId: params.tenantId,
                actionId: params.actionId,
                personId,
                participationKind: 'PARTICIPANT',
                role: 'PARTICIPANTE',
                isActive: true,
                deletedAt: null,
              },
              select: { id: true },
            });
          if (existing) return;
          await this.prisma.projectActionPeopleParticipation.create({
            data: {
              tenantId: params.tenantId,
              actionId: params.actionId,
              personId,
              enrollmentId,
              participationKind: 'PARTICIPANT',
              role: 'PARTICIPANTE',
              activeKey: `${params.actionId}:${personId}:PARTICIPANT:PARTICIPANTE`,
              isActive: true,
              startsAt: new Date(),
            },
          });
        },
      });
    }
  }

  async listActionTypes(tenantId: string, query: ListActionTypesQueryDto) {
    const q = normalizeString(query.q);
    return this.prisma.activityType.findMany({
      where: {
        tenantId,
        ...(query.isActiveValue === undefined
          ? {}
          : { isActive: query.isActiveValue }),
        ...(q ? { name: { contains: q } } : {}),
      },
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
    });
  }

  async createActionType(tenantId: string, dto: CreateActionTypeDto) {
    const name = (dto.name ?? '').trim();
    if (!name) throw new BadRequestException('Nome e obrigatorio');
    return this.prisma.activityType.create({
      data: {
        tenantId,
        name,
        description: dto.description?.trim() ? dto.description.trim() : null,
        target: dto.target ?? 'PROJECT',
        isActive: dto.isActive ?? true,
      },
    });
  }

  async updateActionType(
    tenantId: string,
    id: string,
    dto: UpdateActionTypeDto,
  ) {
    const existing = await this.prisma.activityType.findFirst({
      where: { id, tenantId },
    });
    if (!existing) throw new NotFoundException('Tipo de acao nao encontrado');

    const name = dto.name !== undefined ? (dto.name ?? '').trim() : undefined;
    if (name !== undefined && !name)
      throw new BadRequestException('Nome e obrigatorio');

    return this.prisma.activityType.update({
      where: { id: existing.id },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(dto.description !== undefined
          ? {
            description: dto.description?.trim()
              ? dto.description.trim()
              : null,
          }
          : {}),
        ...(dto.target !== undefined ? { target: dto.target } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });
  }

  async deleteActionType(tenantId: string, id: string) {
    const existing = await this.prisma.activityType.findFirst({
      where: { id, tenantId },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException('Tipo de acao nao encontrado');

    const usage = await this.prisma.activity.count({
      where: { tenantId, actionTypeId: existing.id },
    });
    if (usage > 0) {
      throw new BadRequestException(
        'Nao e possivel excluir: tipo ja utilizado em acoes',
      );
    }

    await this.prisma.activityType.delete({ where: { id: existing.id } });
    return { ok: true as const };
  }

  async listProjectActions(
    user: JwtUser,
    projectId: string,
    query: ListProjectActionsQueryDto,
  ) {
    await this.ensureProjectExists(user.tenantId, projectId);
    const canReadAll = await this.hasPermission(
      user.tenantId,
      user.userId,
      'actions.manage',
    );

    const { page, limit, skip, take, isAll } = resolvePagination({
      page: query.page,
      limit: query.limit,
      all: query.all,
      defaultLimit: DEFAULT_LIMIT,
      maxLimit: MAX_LIMIT,
    });

    const where = buildProjectActionWhere({
      tenantId: user.tenantId,
      userId: user.userId,
      canReadAll,
      query,
      projectId,
    });

    const [data, total] = await Promise.all([
      this.prisma.activity.findMany({
        where,
        include: projectActionInclude,
        orderBy: [{ plannedStartAt: 'desc' }, { createdAt: 'desc' }],
        ...(isAll ? {} : { skip, take }),
      }),
      this.prisma.activity.count({ where }),
    ]);

    return {
      data: data.map((item) => serializeProjectAction(item)),
      pagination: buildPaginationMeta({ page, limit, total, isAll }),
    };
  }

  async listActions(user: JwtUser, query: ListProjectActionsQueryDto) {
    const canReadAll = await this.hasPermission(
      user.tenantId,
      user.userId,
      'actions.manage',
    );

    const { page, limit, skip, take, isAll } = resolvePagination({
      page: query.page,
      limit: query.limit,
      all: query.all,
      defaultLimit: DEFAULT_LIMIT,
      maxLimit: MAX_LIMIT,
    });

    const where = buildProjectActionWhere({
      tenantId: user.tenantId,
      userId: user.userId,
      canReadAll,
      query,
    });

    const [data, total] = await Promise.all([
      this.prisma.activity.findMany({
        where,
        include: projectActionInclude,
        orderBy: [{ plannedStartAt: 'desc' }, { createdAt: 'desc' }],
        ...(isAll ? {} : { skip, take }),
      }),
      this.prisma.activity.count({ where }),
    ]);

    return {
      data: data.map((item) => serializeProjectAction(item)),
      pagination: buildPaginationMeta({ page, limit, total, isAll }),
    };
  }

  // Fase 3 do plano mestre: "relatorio simples" comparando frequencia por
  // atividade (quantos encontros a pessoa compareceu) com frequencia de
  // permanencia no servico (quantos dias distintos, sem duplicar quando
  // ha mais de um encontro no mesmo dia).
  async getPersonAttendanceSummary(
    tenantId: string,
    personId: string,
    month?: string,
  ) {
    const person = await this.prisma.person.findFirst({
      where: { id: personId, tenantId },
      select: { id: true },
    });
    if (!person) throw new NotFoundException('Pessoa nao encontrada');

    const resolvedMonth = month ?? new Date().toISOString().slice(0, 7);
    const match = /^(\d{4})-(\d{2})$/.exec(resolvedMonth);
    if (!match) {
      throw new BadRequestException('Mes invalido, use o formato AAAA-MM');
    }
    const year = Number(match[1]);
    const monthNumber = Number(match[2]);
    if (monthNumber < 1 || monthNumber > 12) {
      throw new BadRequestException('Mes invalido, use o formato AAAA-MM');
    }
    const start = new Date(Date.UTC(year, monthNumber - 1, 1));
    const end = new Date(Date.UTC(year, monthNumber, 1));

    const [activityAttendances, dailyAttendances] = await Promise.all([
      this.prisma.meetingAttendance.count({
        where: {
          tenantId,
          status: 'PRESENT',
          enrollment: { personId },
          occurrence: { scheduledDate: { gte: start, lt: end } },
        },
      }),
      this.prisma.dailyAttendance.count({
        where: { tenantId, personId, date: { gte: start, lt: end } },
      }),
    ]);

    return {
      personId,
      month: resolvedMonth,
      activityAttendances,
      dailyAttendances,
    };
  }

  async getProjectAction(user: JwtUser, projectId: string, actionId: string) {
    await this.ensureProjectExists(user.tenantId, projectId);
    return this.ensureProjectActionExists(user, projectId, actionId);
  }

  async createProjectAction(
    user: JwtUser,
    projectId: string,
    dto: CreateProjectActionDto,
  ) {
    await this.ensureProjectExists(user.tenantId, projectId);

    const type = await this.prisma.activityType.findFirst({
      where: { id: dto.actionTypeId, tenantId: user.tenantId },
      select: { id: true, isActive: true, target: true },
    });
    if (!type) throw new BadRequestException('Tipo de acao invalido');
    if (!type.isActive) throw new BadRequestException('Tipo de acao inativo');

    const scope = resolveScopeFromTarget({
      target: type.target,
      peopleGroupIds: dto.peopleGroupIds ?? [],
      targetEnrollmentId: dto.targetEnrollmentId ?? null,
    });

    await Promise.all(
      scope.peopleGroupIds.map((peopleGroupId) =>
        this.ensurePeopleGroupBelongsToProject(
          user.tenantId,
          projectId,
          peopleGroupId,
          'PARTICIPANT',
        ),
      ),
    );
    if (scope.targetEnrollmentId) {
      await this.ensureEnrollmentBelongsToProject(
        user.tenantId,
        projectId,
        scope.targetEnrollmentId,
      );
    }
    if (dto.goalId) {
      await this.ensureGoalBelongsToProject(
        user.tenantId,
        projectId,
        dto.goalId,
      );
    }
    if (dto.etapaId) {
      await this.ensureEtapaBelongsToProject(
        user.tenantId,
        projectId,
        dto.etapaId,
      );
    }

    const percursoIds = dto.percursoIds ?? [];
    await Promise.all(
      percursoIds.map((percursoId) =>
        this.ensurePercursoExists(user.tenantId, percursoId),
      ),
    );

    const plannedStartAt = parseDateInput(dto.plannedStartAt);
    const plannedEndAt = parseDateInput(dto.plannedEndAt, { endOfDay: true });
    ensureValidPeriod({
      startsAt: plannedStartAt ?? null,
      endsAt: plannedEndAt ?? null,
    });

    const executedStartAt = parseDateInput(dto.executedStartAt);
    const executedEndAt = parseDateInput(dto.executedEndAt, { endOfDay: true });
    ensureValidPeriod({
      startsAt: executedStartAt ?? null,
      endsAt: executedEndAt ?? null,
    });

    const title = (dto.title ?? '').trim();
    if (!title) throw new BadRequestException('Titulo e obrigatorio');

    ensureValidActivityAgeRange({ ageMin: dto.ageMin, ageMax: dto.ageMax });

    const created = await this.prisma.activity.create({
      data: {
        tenantId: user.tenantId,
        projectId,
        createdByUserId: user.userId,
        targetEnrollmentId: scope.targetEnrollmentId,
        actionTypeId: dto.actionTypeId,
        goalId: dto.goalId ?? null,
        etapaId: dto.etapaId ?? null,
        title,
        description: dto.description?.trim() ? dto.description.trim() : null,
        pedagogicalPlanHtml: normalizeHtml(dto.pedagogicalPlanHtml) ?? null,
        tags: normalizeTags(dto.tags),
        internalNotes: dto.internalNotes?.trim()
          ? dto.internalNotes.trim()
          : null,
        completionPercent: dto.completionPercent ?? null,
        ageMin: dto.ageMin ?? null,
        ageMax: dto.ageMax ?? null,
        status: dto.status ?? 'PLANNED',
        plannedStartAt,
        plannedEndAt,
        executedStartAt,
        executedEndAt,
      },
    });
    await this.syncParticipantPeopleGroupScope({
      tenantId: user.tenantId,
      projectId,
      actionId: created.id,
      peopleGroupIds: scope.peopleGroupIds,
      ageMin: created.ageMin,
      ageMax: created.ageMax,
    });
    await this.syncOficinaPercursos({
      tenantId: user.tenantId,
      actionId: created.id,
      percursoIds,
    });
    return this.getProjectAction(user, projectId, created.id);
  }

  async updateProjectAction(
    user: JwtUser,
    projectId: string,
    actionId: string,
    dto: UpdateProjectActionDto,
  ) {
    await this.ensureProjectExists(user.tenantId, projectId);
    const existing = await this.ensureProjectActionExists(
      user,
      projectId,
      actionId,
    );

    const resolvedActionTypeId = dto.actionTypeId ?? existing.actionTypeId;
    const type = await this.prisma.activityType.findFirst({
      where: { id: resolvedActionTypeId, tenantId: user.tenantId },
      select: { id: true, isActive: true, target: true },
    });
    if (!type) throw new BadRequestException('Tipo de acao invalido');
    if (!type.isActive) throw new BadRequestException('Tipo de acao inativo');

    const peopleGroupIdsInput =
      dto.peopleGroupIds === undefined
        ? ((existing.peopleGroupIds as string[] | undefined) ?? [])
        : (dto.peopleGroupIds ?? []);
    const targetEnrollmentIdInput =
      dto.targetEnrollmentId === undefined
        ? (existing.targetEnrollmentId ?? null)
        : (dto.targetEnrollmentId ?? null);
    const scope = resolveScopeFromTarget({
      target: type.target,
      peopleGroupIds: peopleGroupIdsInput,
      targetEnrollmentId: targetEnrollmentIdInput,
    });


    await Promise.all(
      scope.peopleGroupIds.map((peopleGroupId) =>
        this.ensurePeopleGroupBelongsToProject(
          user.tenantId,
          projectId,
          peopleGroupId,
          'PARTICIPANT',
        ),
      ),
    );
    if (scope.targetEnrollmentId) {
      await this.ensureEnrollmentBelongsToProject(
        user.tenantId,
        projectId,
        scope.targetEnrollmentId,
      );
    }
    if (dto.goalId) {
      await this.ensureGoalBelongsToProject(
        user.tenantId,
        projectId,
        dto.goalId,
      );
    }
    if (dto.etapaId) {
      await this.ensureEtapaBelongsToProject(
        user.tenantId,
        projectId,
        dto.etapaId,
      );
    }

    const percursoIdsInput =
      dto.percursoIds === undefined
        ? ((existing.percursoIds as string[] | undefined) ?? [])
        : (dto.percursoIds ?? []);
    await Promise.all(
      percursoIdsInput.map((percursoId) =>
        this.ensurePercursoExists(user.tenantId, percursoId),
      ),
    );

    const plannedStartAt =
      dto.plannedStartAt === undefined
        ? existing.plannedStartAt
        : dto.plannedStartAt === null
          ? null
          : (parseDateInput(dto.plannedStartAt) ?? null);
    const plannedEndAt =
      dto.plannedEndAt === undefined
        ? existing.plannedEndAt
        : dto.plannedEndAt === null
          ? null
          : (parseDateInput(dto.plannedEndAt, { endOfDay: true }) ?? null);
    ensureValidPeriod({
      startsAt: plannedStartAt ?? null,
      endsAt: plannedEndAt ?? null,
    });

    const executedStartAt =
      dto.executedStartAt === undefined
        ? existing.executedStartAt
        : dto.executedStartAt === null
          ? null
          : (parseDateInput(dto.executedStartAt) ?? null);
    const executedEndAt =
      dto.executedEndAt === undefined
        ? existing.executedEndAt
        : dto.executedEndAt === null
          ? null
          : (parseDateInput(dto.executedEndAt, { endOfDay: true }) ?? null);
    ensureValidPeriod({
      startsAt: executedStartAt ?? null,
      endsAt: executedEndAt ?? null,
    });

    const title =
      dto.title !== undefined ? (dto.title ?? '').trim() : undefined;
    if (title !== undefined && !title)
      throw new BadRequestException('Titulo e obrigatorio');

    const normalizedTags =
      dto.tags !== undefined ? normalizeTags(dto.tags) : undefined;

    const resolvedAgeMin =
      dto.ageMin !== undefined ? dto.ageMin : (existing.ageMin ?? null);
    const resolvedAgeMax =
      dto.ageMax !== undefined ? dto.ageMax : (existing.ageMax ?? null);
    ensureValidActivityAgeRange({
      ageMin: resolvedAgeMin,
      ageMax: resolvedAgeMax,
    });

    await this.prisma.activity.update({
      where: { id: existing.id },
      data: {
        ...(title !== undefined ? { title } : {}),
        ...(dto.description !== undefined
          ? {
            description: dto.description?.trim()
              ? dto.description.trim()
              : null,
          }
          : {}),
        ...(dto.pedagogicalPlanHtml !== undefined
          ? {
            pedagogicalPlanHtml:
              normalizeHtml(dto.pedagogicalPlanHtml) ?? null,
          }
          : {}),
        ...(dto.tags !== undefined ? { tags: normalizedTags } : {}),
        ...(dto.internalNotes !== undefined
          ? {
            internalNotes: dto.internalNotes?.trim()
              ? dto.internalNotes.trim()
              : null,
          }
          : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.actionTypeId !== undefined
          ? { actionTypeId: resolvedActionTypeId }
          : {}),
        ...(dto.goalId !== undefined ? { goalId: dto.goalId ?? null } : {}),
        ...(dto.etapaId !== undefined ? { etapaId: dto.etapaId ?? null } : {}),
        ...(dto.actionTypeId !== undefined ||
          dto.peopleGroupIds !== undefined ||
          dto.targetEnrollmentId !== undefined
          ? {
            targetEnrollmentId: scope.targetEnrollmentId,
          }
          : {}),
        ...(dto.completionPercent !== undefined
          ? { completionPercent: dto.completionPercent ?? null }
          : {}),
        ...(dto.ageMin !== undefined ? { ageMin: dto.ageMin ?? null } : {}),
        ...(dto.ageMax !== undefined ? { ageMax: dto.ageMax ?? null } : {}),
        ...(dto.plannedStartAt !== undefined ? { plannedStartAt } : {}),
        ...(dto.plannedEndAt !== undefined ? { plannedEndAt } : {}),
        ...(dto.executedStartAt !== undefined ? { executedStartAt } : {}),
        ...(dto.executedEndAt !== undefined ? { executedEndAt } : {}),
      },
    });
    if (
      dto.actionTypeId !== undefined ||
      dto.peopleGroupIds !== undefined ||
      dto.targetEnrollmentId !== undefined
    ) {
      await this.syncParticipantPeopleGroupScope({
        tenantId: user.tenantId,
        projectId,
        actionId: existing.id,
        peopleGroupIds: scope.peopleGroupIds,
        previousPeopleGroupIds: (existing.peopleGroupIds as string[] | undefined) ?? [],
        ageMin: resolvedAgeMin,
        ageMax: resolvedAgeMax,
      });
    }
    if (dto.percursoIds !== undefined) {
      await this.syncOficinaPercursos({
        tenantId: user.tenantId,
        actionId: existing.id,
        percursoIds: percursoIdsInput,
      });
    }
    return this.getProjectAction(user, projectId, existing.id);
  }

  async deleteProjectAction(
    user: JwtUser,
    projectId: string,
    actionId: string,
  ) {
    await this.ensureProjectExists(user.tenantId, projectId);
    const existing = await this.ensureProjectActionExists(
      user,
      projectId,
      actionId,
    );

    // Soft delete (2026-11-20): excluir só é permitido com a atividade já
    // marcada "Inativa" - rede de seguranca contra exclusao acidental de
    // atividade em uso. A linha nunca e removida de fato (so `deletedAt`),
    // entao as FKs RESTRICT de Meeting/MeetingAttendance/etc. nunca disparam
    // e a limpeza fisica dos filhos (cascata hard-delete que existia aqui
    // antes) deixou de ser necessaria - fica para uma limpeza periodica do
    // banco, fora do fluxo normal da aplicacao.
    if (existing.deletedAt) {
      return { ok: true as const };
    }
    if (existing.status !== 'INACTIVE') {
      throw new BadRequestException(
        'Só é possível excluir uma atividade com status Inativa.',
      );
    }

    await this.prisma.activity.update({
      where: { id: existing.id },
      data: { deletedAt: new Date() },
    });

    return { ok: true as const };
  }

  async addProjectActionComment(
    user: JwtUser,
    projectId: string,
    actionId: string,
    dto: { body: string; mentionUserIds?: string[] | null },
  ) {
    const action = await this.ensureProjectActionExists(
      user,
      projectId,
      actionId,
    );
    const body = dto.body.trim();
    if (!body) {
      throw new BadRequestException('Informe um comentario.');
    }

    const mentionUserIds = await this.resolveMentionUserIds(
      user.tenantId,
      dto.mentionUserIds,
    );

    await this.prisma.projectActionComment.create({
      data: {
        tenantId: user.tenantId,
        actionId: action.id,
        authorUserId: user.userId,
        body,
        mentionUserIds,
      },
    });

    return this.getProjectAction(user, projectId, action.id);
  }

  async deleteProjectActionComment(
    user: JwtUser,
    projectId: string,
    actionId: string,
    commentId: string,
  ) {
    const action = await this.ensureProjectActionExists(
      user,
      projectId,
      actionId,
    );
    const comment = await this.prisma.projectActionComment.findFirst({
      where: { id: commentId, tenantId: user.tenantId, actionId: action.id },
      select: { id: true },
    });
    if (!comment) {
      throw new NotFoundException('Comentario nao encontrado');
    }

    await this.prisma.projectActionComment.delete({
      where: { id: comment.id },
    });
    return this.getProjectAction(user, projectId, action.id);
  }

  async addProjectActionAttachment(
    user: JwtUser,
    projectId: string,
    actionId: string,
    dto: {
      label: string;
      filePath: string;
      mimeType?: string | null;
      fileSizeBytes?: number | null;
    },
  ) {
    const action = await this.ensureProjectActionExists(
      user,
      projectId,
      actionId,
    );
    const label = dto.label.trim();
    const filePath = dto.filePath.trim();

    if (!label) {
      throw new BadRequestException('Informe um nome para o anexo.');
    }

    if (!filePath.startsWith('/uploads/action-attachments/')) {
      throw new BadRequestException('Caminho de anexo invalido.');
    }

    await this.prisma.projectActionAttachment.create({
      data: {
        tenantId: user.tenantId,
        actionId: action.id,
        uploadedByUserId: user.userId,
        label,
        filePath,
        mimeType: normalizeString(dto.mimeType),
        fileSizeBytes: dto.fileSizeBytes ?? null,
      },
    });

    return this.getProjectAction(user, projectId, action.id);
  }

  async deleteProjectActionAttachment(
    user: JwtUser,
    projectId: string,
    actionId: string,
    attachmentId: string,
  ) {
    const action = await this.ensureProjectActionExists(
      user,
      projectId,
      actionId,
    );
    const attachment = await this.prisma.projectActionAttachment.findFirst({
      where: { id: attachmentId, tenantId: user.tenantId, actionId: action.id },
      select: { id: true },
    });
    if (!attachment) {
      throw new NotFoundException('Anexo nao encontrado');
    }

    await this.prisma.projectActionAttachment.delete({
      where: { id: attachment.id },
    });
    return this.getProjectAction(user, projectId, action.id);
  }

  async listActionPeopleGroups(
    user: JwtUser,
    projectId: string,
    actionId: string,
    query: ListActionPeopleGroupsQueryDto,
  ) {
    await this.ensureProjectExists(user.tenantId, projectId);
    await this.ensureProjectActionExists(user, projectId, actionId);

    return this.prisma.activityPeopleGroup.findMany({
      where: {
        tenantId: user.tenantId,
        actionId,
        ...(query.participationKind
          ? { participationKind: query.participationKind }
          : {}),
      },
      include: {
        peopleGroup: true,
      },
      orderBy: [{ participationKind: 'asc' }, { peopleGroup: { name: 'asc' } }],
    });
  }

  /// Fase 6: Percursos que a Oficina pode trabalhar (OficinaPercurso) -
  /// usado pelo Select de Percurso no form do Encontro, que so pode
  /// escolher entre esses (ensurePercursoBelongsToAction valida o mesmo
  /// escopo na gravacao).
  async listOficinaPercursos(
    user: JwtUser,
    projectId: string,
    actionId: string,
  ) {
    await this.ensureProjectExists(user.tenantId, projectId);
    await this.ensureProjectActionExists(user, projectId, actionId);

    return this.prisma.oficinaPercurso.findMany({
      where: { tenantId: user.tenantId, actionId },
      include: { percurso: true },
      orderBy: { percurso: { name: 'asc' } },
    });
  }

  async createActionPeopleGroup(
    user: JwtUser,
    projectId: string,
    actionId: string,
    dto: CreateActionPeopleGroupDto,
  ) {
    await this.ensureProjectExists(user.tenantId, projectId);
    await this.ensureProjectActionExists(user, projectId, actionId);

    await this.ensurePeopleGroupBelongsToProject(
      user.tenantId,
      projectId,
      dto.peopleGroupId,
      dto.participationKind,
    );

    return this.prisma.activityPeopleGroup.create({
      data: {
        tenantId: user.tenantId,
        actionId,
        peopleGroupId: dto.peopleGroupId,
        participationKind: dto.participationKind,
      },
      include: { peopleGroup: true },
    });
  }

  async deleteActionPeopleGroup(
    user: JwtUser,
    projectId: string,
    actionId: string,
    actionPeopleGroupId: string,
  ) {
    await this.ensureProjectExists(user.tenantId, projectId);
    await this.ensureProjectActionExists(user, projectId, actionId);

    const existing = await this.prisma.activityPeopleGroup.findFirst({
      where: {
        id: actionPeopleGroupId,
        tenantId: user.tenantId,
        actionId,
      },
      select: { id: true },
    });
    if (!existing)
      throw new NotFoundException('Vinculo do Grupos nao encontrado');

    await this.prisma.activityPeopleGroup.delete({
      where: { id: existing.id },
    });
    return { ok: true as const };
  }

  async listActionOccurrences(
    user: JwtUser,
    projectId: string,
    actionId: string,
    query: ListActionOccurrencesQueryDto,
  ) {
    await this.ensureProjectExists(user.tenantId, projectId);
    await this.ensureProjectActionExists(user, projectId, actionId);

    const { page, limit, skip, take } = resolvePagination({
      page: query.page,
      limit: query.limit,
      all: false,
      defaultLimit: DEFAULT_LIMIT,
      maxLimit: MAX_LIMIT,
    });

    const from = parseDateInput(query.from);
    const to = parseDateInput(query.to, { endOfDay: true });

    const where: Prisma.MeetingWhereInput = {
      tenantId: user.tenantId,
      actionId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.peopleGroupId
        ? { peopleGroups: { some: { peopleGroupId: query.peopleGroupId } } }
        : {}),
      ...(from || to
        ? {
          scheduledDate: {
            ...(from ? { gte: from } : {}),
            ...(to ? { lte: to } : {}),
          },
        }
        : {}),
    };

    const [data, total] = await Promise.all([
      this.prisma.meeting.findMany({
        where,
        include: actionOccurrenceInclude,
        orderBy: [{ scheduledDate: 'asc' }, { startTime: 'asc' }],
        skip,
        take,
      }),
      this.prisma.meeting.count({ where }),
    ]);

    return {
      data: data.map((item) => serializeMeeting(item)),
      pagination: buildPaginationMeta({ page, limit, total, isAll: false }),
    };
  }

  async getActionOccurrence(
    user: JwtUser,
    projectId: string,
    actionId: string,
    occurrenceId: string,
  ) {
    await this.ensureProjectExists(user.tenantId, projectId);
    await this.ensureProjectActionExists(user, projectId, actionId);

    const occurrence = await this.prisma.meeting.findFirst({
      where: { id: occurrenceId, tenantId: user.tenantId, actionId },
      include: actionOccurrenceInclude,
    });
    if (!occurrence) throw new NotFoundException('Encontro nao encontrado');

    return serializeMeeting(occurrence);
  }

  async createActionOccurrence(
    user: JwtUser,
    projectId: string,
    actionId: string,
    dto: CreateActionOccurrenceDto,
  ) {
    await this.ensureProjectExists(user.tenantId, projectId);
    await this.ensureProjectActionExists(user, projectId, actionId);

    const peopleGroupIds = dto.peopleGroupIds?.length
      ? await this.ensureParticipantPeopleGroupsBelongToAction(
        user.tenantId,
        actionId,
        dto.peopleGroupIds,
      )
      : [];

    if (dto.percursoId) {
      await this.ensurePercursoBelongsToAction(
        user.tenantId,
        actionId,
        dto.percursoId,
      );
    }

    if (dto.salaId) {
      await this.ensureSalaExists(user.tenantId, dto.salaId);
    }

    const scheduledDate = parseDateInput(dto.scheduledDate);
    if (!scheduledDate)
      throw new BadRequestException('Data do encontro invalida');

    const startTime = combineDateAndTime(scheduledDate, dto.startTime);
    const endTime = dto.endTime
      ? combineDateAndTime(scheduledDate, dto.endTime)
      : null;
    if (endTime && endTime <= startTime) {
      throw new BadRequestException(
        'Horario de termino deve ser depois do horario de inicio',
      );
    }

    const teamParticipants = dto.teamParticipants ?? [];
    const scheduleWarnings = await this.checkMeetingScheduleConflicts({
      tenantId: user.tenantId,
      projectId,
      scheduledDate,
      startTime,
      endTime,
      salaId: dto.salaId,
      facilitadorPersonIds: teamParticipants
        .filter((participant) => participant.role === 'FACILITADOR')
        .map((participant) => participant.personId),
      warningPersonIds: teamParticipants.map(
        (participant) => participant.personId,
      ),
    });

    const title = dto.title?.trim()
      ? dto.title.trim()
      : buildDefaultMeetingTitle(scheduledDate);

    const created = await this.prisma.meeting.create({
      data: {
        tenantId: user.tenantId,
        actionId,
        title,
        scheduledDate,
        startTime,
        endTime,
        percursoId: dto.percursoId ?? null,
        salaId: dto.salaId ?? null,
        isExtraordinary: dto.isExtraordinary ?? false,
        notes: dto.notes?.trim() ? dto.notes.trim() : null,
        planHtml: normalizeHtml(dto.planHtml) ?? null,
        executedHtml: normalizeHtml(dto.executedHtml) ?? null,
        conclusionHtml: normalizeHtml(dto.conclusionHtml) ?? null,
        photoPaths: (normalizePhotoPaths(dto.photoPaths) as any) ?? null,
        peopleGroups: peopleGroupIds.length
          ? {
            createMany: {
              data: peopleGroupIds.map((peopleGroupId) => ({
                tenantId: user.tenantId,
                peopleGroupId,
              })),
            },
          }
          : undefined,
      },
      include: actionOccurrenceInclude,
    });

    await this.fanOutGroupsToMeetingAttendance({
      tenantId: user.tenantId,
      projectId,
      meetingId: created.id,
      actionId,
      peopleGroupIds,
    });

    await this.addMeetingTeamParticipants({
      tenantId: user.tenantId,
      projectId,
      actionId,
      meetingIds: [created.id],
      teamParticipants,
    });

    return { ...serializeMeeting(created), scheduleWarnings };
  }

  /**
   * "Responsáveis" informados já na criação do Encontro (revisão da
   * estrutura de Projetos, 2026-11-24) - mesma cascata de
   * `addMeetingTeamParticipations` (Activity/Project team), só que
   * aplicada de uma vez pra 1 ou mais Encontros (`bulkCreateActionOccurrences`
   * cria N encontros com os mesmos responsáveis).
   */
  private async addMeetingTeamParticipants(params: {
    tenantId: string;
    projectId: string;
    actionId: string;
    meetingIds: string[];
    teamParticipants: { personId: string; role?: ActionPeopleParticipationRole }[];
  }) {
    if (!params.teamParticipants.length || !params.meetingIds.length) return;

    for (const participant of params.teamParticipants) {
      const role = participant.role ?? 'PARTICIPANTE';
      await this.ensurePersonOnActivityTeam(
        params.tenantId,
        params.actionId,
        participant.personId,
        role,
      );
      await this.ensurePersonOnProjectTeam(
        params.tenantId,
        params.projectId,
        participant.personId,
        role,
      );
      for (const meetingId of params.meetingIds) {
        const existing = await this.prisma.meetingTeamParticipation.findFirst({
          where: {
            tenantId: params.tenantId,
            meetingId,
            personId: participant.personId,
            role,
          },
          select: { id: true },
        });
        if (existing) continue;
        await this.prisma.meetingTeamParticipation.create({
          data: {
            tenantId: params.tenantId,
            meetingId,
            personId: participant.personId,
            role,
          },
        });
      }
    }
  }

  /**
   * Mesmo princípio do Grupo->participante direto da Atividade (ver
   * `fanOutGroupToDirectParticipants`), aplicado ao Encontro: selecionar um
   * Grupo já vincula a presença de cada membro direto (`MeetingAttendance`,
   * status padrão PRESENT - ajustável depois na "chamada"). Idempotente -
   * seguro chamar de novo pro mesmo conjunto de Grupos (ex.: numa edição).
   */
  private async fanOutGroupsToMeetingAttendance(params: {
    tenantId: string;
    projectId: string;
    meetingId: string;
    actionId: string;
    peopleGroupIds: string[];
  }) {
    for (const peopleGroupId of params.peopleGroupIds) {
      await this.fanOutGroupToDirectParticipants({
        tenantId: params.tenantId,
        projectId: params.projectId,
        peopleGroupId,
        linkPerson: async (enrollmentId) => {
          const existing = await this.prisma.meetingAttendance.findFirst({
            where: {
              tenantId: params.tenantId,
              occurrenceId: params.meetingId,
              enrollmentId,
            },
            select: { id: true },
          });
          if (existing) return;
          await this.prisma.meetingAttendance.create({
            data: {
              tenantId: params.tenantId,
              actionId: params.actionId,
              occurrenceId: params.meetingId,
              enrollmentId,
              status: 'PRESENT',
            },
          });
        },
      });
    }
  }

  async previewActionOccurrences(
    user: JwtUser,
    projectId: string,
    actionId: string,
    dto: PreviewActionOccurrencesDto,
  ) {
    await this.ensureProjectExists(user.tenantId, projectId);
    await this.ensureProjectActionExists(user, projectId, actionId);

    const startDate = parseDateInput(dto.startDate);
    const endDate = parseDateInput(dto.endDate);
    if (!startDate || !endDate) {
      throw new BadRequestException('Periodo do agendamento invalido');
    }
    if (startDate > endDate) {
      throw new BadRequestException(
        'Periodo invalido: inicio maior que termino',
      );
    }

    const dates = generateOccurrenceDates({
      startDate,
      endDate,
      daysOfWeek: dto.daysOfWeek,
    });
    if (dates.length === 0) {
      throw new BadRequestException(
        'Nenhuma data cai nos dias da semana escolhidos dentro do periodo',
      );
    }
    if (dates.length > MAX_BULK_OCCURRENCES) {
      throw new BadRequestException(
        `O agendamento geraria ${dates.length} encontros; o maximo por leva e ${MAX_BULK_OCCURRENCES}. Encurte o periodo.`,
      );
    }

    const previewTeamParticipants = dto.teamParticipants ?? [];
    const { blockedDates, warningsByDate } =
      await this.checkBulkMeetingScheduleConflicts({
        tenantId: user.tenantId,
        projectId,
        dates,
        startTime: dto.startTime,
        endTime: dto.endTime,
        salaId: dto.salaId,
        facilitadorPersonIds: previewTeamParticipants
          .filter((participant) => participant.role === 'FACILITADOR')
          .map((participant) => participant.personId),
        warningPersonIds: previewTeamParticipants.map(
          (participant) => participant.personId,
        ),
      });

    return {
      dates: dates.map((date) => {
        const key = toDateOnlyString(date);
        return {
          date: key,
          blocked: blockedDates.get(key) ?? null,
          warnings: warningsByDate.get(key) ?? [],
        };
      }),
    };
  }

  async bulkCreateActionOccurrences(
    user: JwtUser,
    projectId: string,
    actionId: string,
    dto: BulkCreateActionOccurrencesDto,
  ) {
    await this.ensureProjectExists(user.tenantId, projectId);
    await this.ensureProjectActionExists(user, projectId, actionId);

    const peopleGroupIds = dto.peopleGroupIds?.length
      ? await this.ensureParticipantPeopleGroupsBelongToAction(
        user.tenantId,
        actionId,
        dto.peopleGroupIds,
      )
      : [];

    if (dto.percursoId) {
      await this.ensurePercursoBelongsToAction(
        user.tenantId,
        actionId,
        dto.percursoId,
      );
    }

    if (dto.salaId) {
      await this.ensureSalaExists(user.tenantId, dto.salaId);
    }

    const startDate = parseDateInput(dto.startDate);
    const endDate = parseDateInput(dto.endDate);
    if (!startDate || !endDate) {
      throw new BadRequestException('Periodo do agendamento invalido');
    }
    if (startDate > endDate) {
      throw new BadRequestException(
        'Periodo invalido: inicio maior que termino',
      );
    }

    const excludedDates = new Set(dto.excludedDates ?? []);
    const dates = generateOccurrenceDates({
      startDate,
      endDate,
      daysOfWeek: dto.daysOfWeek,
    }).filter((date) => !excludedDates.has(toDateOnlyString(date)));
    if (dates.length === 0) {
      throw new BadRequestException(
        excludedDates.size
          ? 'Nenhuma data restou apos remover as datas excluidas'
          : 'Nenhuma data cai nos dias da semana escolhidos dentro do periodo',
      );
    }
    if (dates.length > MAX_BULK_OCCURRENCES) {
      throw new BadRequestException(
        `O agendamento geraria ${dates.length} encontros; o maximo por leva e ${MAX_BULK_OCCURRENCES}. Encurte o periodo.`,
      );
    }

    const endTimeOfDay = dto.endTime ?? null;
    if (endTimeOfDay) {
      const sample = combineDateAndTime(dates[0], dto.startTime);
      const sampleEnd = combineDateAndTime(dates[0], endTimeOfDay);
      if (sampleEnd <= sample) {
        throw new BadRequestException(
          'Horario de termino deve ser depois do horario de inicio',
        );
      }
    }

    // Fase 11 (sub-entrega 1): revalidacao defensiva - a previa (mesmo
    // calculo, endpoint separado) pode ter ficado desatualizada entre o
    // usuario ver as datas e confirmar. Datas com conflito bloqueante
    // (sala/facilitador) sao puladas, nao abortam a leva inteira
    // (decisao do usuario) - por isso roda depois de MAX_BULK_OCCURRENCES
    // (nao vale gastar as queries de conflito num lote que ja seria
    // rejeitado por tamanho) e antes do createMany.
    const bulkTeamParticipants = dto.teamParticipants ?? [];
    const { blockedDates, warningsByDate } =
      await this.checkBulkMeetingScheduleConflicts({
        tenantId: user.tenantId,
        projectId,
        dates,
        startTime: dto.startTime,
        endTime: endTimeOfDay,
        salaId: dto.salaId,
        facilitadorPersonIds: bulkTeamParticipants
          .filter((participant) => participant.role === 'FACILITADOR')
          .map((participant) => participant.personId),
        warningPersonIds: bulkTeamParticipants.map(
          (participant) => participant.personId,
        ),
      });
    const skippedDates = dates
      .map((date) => ({ date, key: toDateOnlyString(date) }))
      .filter(({ key }) => blockedDates.has(key))
      .map(({ date, key }) => ({
        date: toDateOnlyString(date),
        reason: blockedDates.get(key)!,
      }));
    const scheduleWarnings = Array.from(warningsByDate.values()).flat();
    const datesToCreate = dates.filter(
      (date) => !blockedDates.has(toDateOnlyString(date)),
    );

    const recurrenceBatchId = randomUUID();
    const notes = dto.notes?.trim() ? dto.notes.trim() : null;
    const planHtml = normalizeHtml(dto.planHtml) ?? null;
    const executedHtml = normalizeHtml(dto.executedHtml) ?? null;
    const conclusionHtml = normalizeHtml(dto.conclusionHtml) ?? null;
    const photoPaths = (normalizePhotoPaths(dto.photoPaths) as any) ?? null;

    await this.prisma.meeting.createMany({
      data: datesToCreate.map((scheduledDate) => ({
        tenantId: user.tenantId,
        actionId,
        title: buildDefaultMeetingTitle(scheduledDate),
        scheduledDate,
        startTime: combineDateAndTime(scheduledDate, dto.startTime),
        endTime: endTimeOfDay
          ? combineDateAndTime(scheduledDate, endTimeOfDay)
          : null,
        percursoId: dto.percursoId ?? null,
        salaId: dto.salaId ?? null,
        notes,
        planHtml,
        executedHtml,
        conclusionHtml,
        photoPaths,
        recurrenceBatchId,
      })),
    });

    const createdOccurrenceIds =
      peopleGroupIds.length || bulkTeamParticipants.length
        ? await this.prisma.meeting.findMany({
          where: { tenantId: user.tenantId, actionId, recurrenceBatchId },
          select: { id: true },
        })
        : [];
    if (peopleGroupIds.length && createdOccurrenceIds.length) {
      await this.prisma.actionOccurrencePeopleGroup.createMany({
        data: createdOccurrenceIds.flatMap((occurrence) =>
          peopleGroupIds.map((peopleGroupId) => ({
            tenantId: user.tenantId,
            occurrenceId: occurrence.id,
            peopleGroupId,
          })),
        ),
      });
      for (const occurrence of createdOccurrenceIds) {
        await this.fanOutGroupsToMeetingAttendance({
          tenantId: user.tenantId,
          projectId,
          meetingId: occurrence.id,
          actionId,
          peopleGroupIds,
        });
      }
    }

    await this.addMeetingTeamParticipants({
      tenantId: user.tenantId,
      projectId,
      actionId,
      meetingIds: createdOccurrenceIds.map((occurrence) => occurrence.id),
      teamParticipants: bulkTeamParticipants,
    });

    const created = await this.prisma.meeting.findMany({
      where: { tenantId: user.tenantId, actionId, recurrenceBatchId },
      include: actionOccurrenceInclude,
      orderBy: [{ scheduledDate: 'asc' }],
    });

    return {
      recurrenceBatchId,
      created: created.length,
      data: created.map((item) => serializeMeeting(item)),
      skippedDates,
      scheduleWarnings,
    };
  }

  private async ensureActionOccurrenceExists(
    tenantId: string,
    actionId: string,
    occurrenceId: string,
  ) {
    const occurrence = await this.prisma.meeting.findFirst({
      where: { id: occurrenceId, tenantId, actionId },
      include: { peopleGroups: { select: { peopleGroupId: true } } },
    });
    if (!occurrence) throw new NotFoundException('Encontro nao encontrado');
    return occurrence;
  }

  async updateActionOccurrence(
    user: JwtUser,
    projectId: string,
    actionId: string,
    occurrenceId: string,
    dto: UpdateActionOccurrenceDto,
  ) {
    await this.ensureProjectExists(user.tenantId, projectId);
    await this.ensureProjectActionExists(user, projectId, actionId);
    const existing = await this.ensureActionOccurrenceExists(
      user.tenantId,
      actionId,
      occurrenceId,
    );

    const peopleGroupIds =
      dto.peopleGroupIds !== undefined
        ? await this.ensureParticipantPeopleGroupsBelongToAction(
          user.tenantId,
          actionId,
          dto.peopleGroupIds,
        )
        : undefined;

    if (dto.percursoId) {
      await this.ensurePercursoBelongsToAction(
        user.tenantId,
        actionId,
        dto.percursoId,
      );
    }

    if (dto.salaId) {
      await this.ensureSalaExists(user.tenantId, dto.salaId);
    }

    const scheduledDate = dto.scheduledDate
      ? parseDateInput(dto.scheduledDate)
      : existing.scheduledDate;
    if (dto.scheduledDate && !scheduledDate) {
      throw new BadRequestException('Data do encontro invalida');
    }
    const baseDate = scheduledDate ?? existing.scheduledDate;

    const startTime = dto.startTime
      ? combineDateAndTime(baseDate, dto.startTime)
      : dto.scheduledDate
        ? combineDateAndTime(baseDate, toTimeOfDay(existing.startTime))
        : existing.startTime;
    const endTime =
      dto.endTime === null
        ? null
        : dto.endTime
          ? combineDateAndTime(baseDate, dto.endTime)
          : existing.endTime && dto.scheduledDate
            ? combineDateAndTime(baseDate, toTimeOfDay(existing.endTime))
            : existing.endTime;

    if (endTime && endTime <= startTime) {
      throw new BadRequestException(
        'Horario de termino deve ser depois do horario de inicio',
      );
    }

    const salaId = dto.salaId !== undefined ? dto.salaId : existing.salaId;
    // So reavalia conflito quando algo que afeta o horario/sala realmente
    // mudou - evita que um autosave de campo nao relacionado (ex.: Notas)
    // rejeite a edicao por um conflito que ja existia antes desta fase
    // (Encontro antigo, criado sem a validacao).
    const scheduleFieldsChanged =
      dto.scheduledDate !== undefined ||
      dto.startTime !== undefined ||
      dto.endTime !== undefined ||
      dto.salaId !== undefined;
    let scheduleWarnings: string[] = [];
    if (scheduleFieldsChanged) {
      const team = await this.prisma.meetingTeamParticipation.findMany({
        where: { tenantId: user.tenantId, meetingId: existing.id },
        select: { personId: true, role: true },
      });
      scheduleWarnings = await this.checkMeetingScheduleConflicts({
        tenantId: user.tenantId,
        projectId,
        excludeMeetingId: existing.id,
        scheduledDate: baseDate,
        startTime,
        endTime,
        salaId,
        facilitadorPersonIds: team
          .filter((row) => row.role === 'FACILITADOR')
          .map((row) => row.personId),
        warningPersonIds: team.map((row) => row.personId),
      });
    }

    const planHtml = normalizeHtml(dto.planHtml);
    const executedHtml = normalizeHtml(dto.executedHtml);
    const conclusionHtml = normalizeHtml(dto.conclusionHtml);
    const photoPaths = normalizePhotoPaths(dto.photoPaths);
    // Título sempre tem um valor real - limpar o campo (string vazia)
    // regenera o padrão "Encontro - data", igual acontece ao criar sem
    // escrever nada.
    const title =
      dto.title === undefined
        ? undefined
        : dto.title?.trim()
          ? dto.title.trim()
          : buildDefaultMeetingTitle(baseDate);

    const updated = await this.prisma.meeting.update({
      where: { id: existing.id },
      data: {
        ...(title !== undefined ? { title } : {}),
        scheduledDate: baseDate,
        startTime,
        endTime,
        ...(dto.percursoId !== undefined
          ? { percursoId: dto.percursoId ?? null }
          : {}),
        ...(dto.salaId !== undefined ? { salaId: dto.salaId ?? null } : {}),
        ...(dto.isExtraordinary !== undefined
          ? { isExtraordinary: dto.isExtraordinary }
          : {}),
        status: dto.status ?? undefined,
        notes:
          dto.notes === undefined
            ? undefined
            : dto.notes === null
              ? null
              : dto.notes.trim()
                ? dto.notes.trim()
                : null,
        ...(planHtml !== undefined ? { planHtml } : {}),
        ...(executedHtml !== undefined ? { executedHtml } : {}),
        ...(conclusionHtml !== undefined ? { conclusionHtml } : {}),
        ...(photoPaths !== undefined
          ? { photoPaths: (photoPaths as any) ?? null }
          : {}),
      },
    });

    if (peopleGroupIds !== undefined) {
      const current = await this.prisma.actionOccurrencePeopleGroup.findMany({
        where: { tenantId: user.tenantId, occurrenceId: existing.id },
        select: { id: true, peopleGroupId: true },
      });
      const toRemove = current.filter(
        (row) => !peopleGroupIds.includes(row.peopleGroupId),
      );
      const toAdd = peopleGroupIds.filter(
        (peopleGroupId) =>
          !current.some((row) => row.peopleGroupId === peopleGroupId),
      );
      await this.prisma.$transaction([
        ...(toRemove.length
          ? [
            this.prisma.actionOccurrencePeopleGroup.deleteMany({
              where: { id: { in: toRemove.map((row) => row.id) } },
            }),
          ]
          : []),
        ...(toAdd.length
          ? [
            this.prisma.actionOccurrencePeopleGroup.createMany({
              data: toAdd.map((peopleGroupId) => ({
                tenantId: user.tenantId,
                occurrenceId: existing.id,
                peopleGroupId,
              })),
            }),
          ]
          : []),
      ]);
      if (toAdd.length) {
        await this.fanOutGroupsToMeetingAttendance({
          tenantId: user.tenantId,
          projectId,
          meetingId: existing.id,
          actionId,
          peopleGroupIds: toAdd,
        });
      }
    }

    const result = await this.prisma.meeting.findFirst({
      where: { id: updated.id },
      include: actionOccurrenceInclude,
    });
    return result ? { ...serializeMeeting(result), scheduleWarnings } : result;
  }

  /// Fase 11 (sub-entrega 2): monta o `where` comum de recurrenceBatchId
  /// (+ fromDate opcional) reaproveitado por preview/confirmar de
  /// "editar serie" e pelo "cancelar a partir desta data" (status-only).
  private buildMeetingBatchWhere(
    tenantId: string,
    actionId: string,
    recurrenceBatchId: string,
    fromDateInput?: string,
  ): Prisma.MeetingWhereInput {
    const fromDate = fromDateInput ? parseDateInput(fromDateInput) : null;
    if (fromDateInput && !fromDate) {
      throw new BadRequestException('Data inicial invalida');
    }
    return {
      tenantId,
      actionId,
      recurrenceBatchId,
      ...(fromDate ? { scheduledDate: { gte: fromDate } } : {}),
    };
  }

  /// Fase 11 (sub-entrega 2, J2-03): separa os Encontros do batch em
  /// elegiveis (SCHEDULED, sem registro - meetingHasRecords, Fase 12)
  /// e inelegiveis (ja viram skippedMeetings aqui, com motivo). Datas
  /// duplicadas entre elegiveis do MESMO batch tambem viram
  /// skippedMeetings - sem essa checagem, excluir todos os ids do
  /// batch da query de conflito (excludeMeetingIds) mascararia um
  /// choque real entre 2 Encontros da mesma serie que, por edicao
  /// manual anterior (updateActionOccurrence singular nao valida
  /// colisao de data dentro do batch), acabaram na mesma scheduledDate.
  private async resolveEligibleBatchMeetings(
    tenantId: string,
    where: Prisma.MeetingWhereInput,
  ): Promise<{
    eligible: Array<{ id: string; scheduledDate: Date }>;
    skippedMeetings: Array<{ meetingId: string; date: string; reason: string }>;
  }> {
    const meetings = await this.prisma.meeting.findMany({
      where,
      select: {
        id: true,
        scheduledDate: true,
        status: true,
        notes: true,
        planHtml: true,
        executedHtml: true,
        conclusionHtml: true,
        photoPaths: true,
      },
    });
    if (meetings.length === 0) {
      return { eligible: [], skippedMeetings: [] };
    }

    const attendanceCounts = await this.prisma.meetingAttendance.groupBy({
      by: ['occurrenceId'],
      where: {
        tenantId,
        occurrenceId: { in: meetings.map((meeting) => meeting.id) },
      },
      _count: { _all: true },
    });
    const attendanceCountByMeetingId = new Map(
      attendanceCounts.map((row) => [row.occurrenceId, row._count._all]),
    );

    const skippedMeetings: Array<{
      meetingId: string;
      date: string;
      reason: string;
    }> = [];
    const candidates: Array<{ id: string; scheduledDate: Date }> = [];
    for (const meeting of meetings) {
      const dateLabel = toDateOnlyString(meeting.scheduledDate);
      if (meeting.status !== 'SCHEDULED') {
        skippedMeetings.push({
          meetingId: meeting.id,
          date: dateLabel,
          reason: 'Encontro ja realizado ou cancelado.',
        });
        continue;
      }
      const attendanceCount = attendanceCountByMeetingId.get(meeting.id) ?? 0;
      if (meetingHasRecords(meeting, attendanceCount)) {
        skippedMeetings.push({
          meetingId: meeting.id,
          date: dateLabel,
          reason:
            'Encontro ja tem registro (presenca, planejamento ou relato).',
        });
        continue;
      }
      candidates.push({ id: meeting.id, scheduledDate: meeting.scheduledDate });
    }

    const dateCounts = new Map<string, number>();
    for (const candidate of candidates) {
      const key = toDateOnlyString(candidate.scheduledDate);
      dateCounts.set(key, (dateCounts.get(key) ?? 0) + 1);
    }
    const eligible: Array<{ id: string; scheduledDate: Date }> = [];
    for (const candidate of candidates) {
      const key = toDateOnlyString(candidate.scheduledDate);
      if ((dateCounts.get(key) ?? 0) > 1) {
        skippedMeetings.push({
          meetingId: candidate.id,
          date: key,
          reason:
            'Conflita com outro Encontro desta mesma serie na mesma data.',
        });
        continue;
      }
      eligible.push(candidate);
    }

    return { eligible, skippedMeetings };
  }

  /// Fase 11 (sub-entrega 2): facilitador/pessoa pra checar conflito
  /// numa serie ja existente - aproximacao "safe-biased" (uniao de
  /// todo mundo que participa de algum Encontro elegivel do batch,
  /// aplicada a todos eles), ja que trocar facilitador por Encontro em
  /// lote esta fora de escopo nesta rodada.
  private async resolveBatchTeamPersonIds(
    tenantId: string,
    meetingIds: string[],
  ): Promise<{ facilitadorPersonIds: string[]; warningPersonIds: string[] }> {
    if (meetingIds.length === 0) {
      return { facilitadorPersonIds: [], warningPersonIds: [] };
    }
    const participations = await this.prisma.meetingTeamParticipation.findMany({
      where: { tenantId, meetingId: { in: meetingIds } },
      select: { personId: true, role: true },
    });
    return {
      facilitadorPersonIds: Array.from(
        new Set(
          participations
            .filter((row) => row.role === 'FACILITADOR')
            .map((row) => row.personId),
        ),
      ),
      warningPersonIds: Array.from(
        new Set(participations.map((row) => row.personId)),
      ),
    };
  }

  async previewActionOccurrenceBatchUpdate(
    user: JwtUser,
    projectId: string,
    actionId: string,
    recurrenceBatchId: string,
    dto: PreviewActionOccurrenceBatchUpdateDto,
  ) {
    await this.ensureProjectExists(user.tenantId, projectId);
    await this.ensureProjectActionExists(user, projectId, actionId);

    if (dto.salaId) {
      await this.ensureSalaExists(user.tenantId, dto.salaId);
    }

    const where = this.buildMeetingBatchWhere(
      user.tenantId,
      actionId,
      recurrenceBatchId,
      dto.fromDate,
    );
    const existing = await this.prisma.meeting.count({ where });
    if (existing === 0) {
      throw new NotFoundException('Leva de encontros nao encontrada');
    }

    const { eligible, skippedMeetings } =
      await this.resolveEligibleBatchMeetings(user.tenantId, where);
    if (eligible.length === 0) {
      return { changed: [], skippedMeetings };
    }

    const eligibleIds = eligible.map((meeting) => meeting.id);
    const { facilitadorPersonIds, warningPersonIds } =
      await this.resolveBatchTeamPersonIds(user.tenantId, eligibleIds);
    const { blockedDates, warningsByDate } =
      await this.checkBulkMeetingScheduleConflicts({
        tenantId: user.tenantId,
        projectId,
        dates: eligible.map((meeting) => meeting.scheduledDate),
        startTime: dto.startTime,
        endTime: dto.endTime,
        salaId: dto.salaId,
        facilitadorPersonIds,
        warningPersonIds,
        excludeMeetingIds: eligibleIds,
      });

    const changed = eligible.map((meeting) => {
      const key = toDateOnlyString(meeting.scheduledDate);
      return {
        meetingId: meeting.id,
        date: key,
        blocked: blockedDates.get(key) ?? null,
        warnings: warningsByDate.get(key) ?? [],
      };
    });

    return { changed, skippedMeetings };
  }

  async updateActionOccurrenceBatch(
    user: JwtUser,
    projectId: string,
    actionId: string,
    recurrenceBatchId: string,
    dto: UpdateActionOccurrenceBatchDto,
  ) {
    await this.ensureProjectExists(user.tenantId, projectId);
    await this.ensureProjectActionExists(user, projectId, actionId);

    if (dto.status !== undefined && dto.startTime !== undefined) {
      throw new BadRequestException(
        'Informe status ou horario/sala, nao os dois na mesma chamada',
      );
    }
    if (dto.status === undefined && dto.startTime === undefined) {
      throw new BadRequestException('Informe status ou horario/sala');
    }

    if (dto.status !== undefined) {
      return this.applyStatusOnlyBatch(user, actionId, recurrenceBatchId, dto);
    }
    return this.applyScheduleBatch(
      user,
      projectId,
      actionId,
      recurrenceBatchId,
      dto,
    );
  }

  /// Caminho original (status em lote, ex. "Cancelar a partir desta
  /// data") - comportamento idêntico a antes da Fase 11 sub-entrega 2,
  /// extraído sem nenhuma mudança de logica.
  private async applyStatusOnlyBatch(
    user: JwtUser,
    actionId: string,
    recurrenceBatchId: string,
    dto: UpdateActionOccurrenceBatchDto,
  ) {
    const where = this.buildMeetingBatchWhere(
      user.tenantId,
      actionId,
      recurrenceBatchId,
      dto.fromDate,
    );

    const existing = await this.prisma.meeting.count({ where });
    if (existing === 0) {
      throw new NotFoundException('Leva de encontros nao encontrada');
    }

    const result = await this.prisma.meeting.updateMany({
      where,
      data: { status: dto.status },
    });

    return { ok: true as const, updated: result.count };
  }

  /// Caminho novo (J2-03, "editar serie"): mesma elegibilidade/conflito
  /// do preview, revalidados aqui (defensivo - o tempo entre prever e
  /// confirmar pode ter mudado algo) antes de aplicar. Bloqueados/
  /// inelegiveis sao pulados, nao abortam a leva (mesma filosofia da
  /// sub-entrega 1 pro bulkCreateActionOccurrences).
  private async applyScheduleBatch(
    user: JwtUser,
    projectId: string,
    actionId: string,
    recurrenceBatchId: string,
    dto: UpdateActionOccurrenceBatchDto,
  ) {
    if (dto.salaId) {
      await this.ensureSalaExists(user.tenantId, dto.salaId);
    }

    const where = this.buildMeetingBatchWhere(
      user.tenantId,
      actionId,
      recurrenceBatchId,
      dto.fromDate,
    );
    const existing = await this.prisma.meeting.count({ where });
    if (existing === 0) {
      throw new NotFoundException('Leva de encontros nao encontrada');
    }

    const { eligible, skippedMeetings } =
      await this.resolveEligibleBatchMeetings(user.tenantId, where);
    if (eligible.length === 0) {
      return {
        ok: true as const,
        updated: 0,
        skippedMeetings,
        scheduleWarnings: [] as string[],
      };
    }

    const eligibleIds = eligible.map((meeting) => meeting.id);
    const { facilitadorPersonIds, warningPersonIds } =
      await this.resolveBatchTeamPersonIds(user.tenantId, eligibleIds);
    const { blockedDates, warningsByDate } =
      await this.checkBulkMeetingScheduleConflicts({
        tenantId: user.tenantId,
        projectId,
        dates: eligible.map((meeting) => meeting.scheduledDate),
        startTime: dto.startTime!,
        endTime: dto.endTime,
        salaId: dto.salaId,
        facilitadorPersonIds,
        warningPersonIds,
        excludeMeetingIds: eligibleIds,
      });

    const allSkipped = [...skippedMeetings];
    const toUpdate: Array<{ id: string; scheduledDate: Date }> = [];
    for (const meeting of eligible) {
      const key = toDateOnlyString(meeting.scheduledDate);
      const blockedReason = blockedDates.get(key);
      if (blockedReason) {
        allSkipped.push({
          meetingId: meeting.id,
          date: key,
          reason: blockedReason,
        });
        continue;
      }
      toUpdate.push(meeting);
    }

    for (const meeting of toUpdate) {
      await this.prisma.meeting.update({
        where: { id: meeting.id },
        data: {
          startTime: combineDateAndTime(meeting.scheduledDate, dto.startTime!),
          endTime: dto.endTime
            ? combineDateAndTime(meeting.scheduledDate, dto.endTime)
            : null,
          ...(dto.salaId !== undefined ? { salaId: dto.salaId ?? null } : {}),
        },
      });
    }

    const scheduleWarnings = Array.from(warningsByDate.values()).flat();

    return {
      ok: true as const,
      updated: toUpdate.length,
      skippedMeetings: allSkipped,
      scheduleWarnings,
    };
  }

  async deleteActionOccurrence(
    user: JwtUser,
    projectId: string,
    actionId: string,
    occurrenceId: string,
  ) {
    await this.ensureProjectExists(user.tenantId, projectId);
    await this.ensureProjectActionExists(user, projectId, actionId);
    const existing = await this.ensureActionOccurrenceExists(
      user.tenantId,
      actionId,
      occurrenceId,
    );

    const attendances = await this.prisma.meetingAttendance.findMany({
      where: { tenantId: user.tenantId, occurrenceId: existing.id },
      select: { status: true, enrollment: { select: { personId: true } } },
    });

    // Fase 12 (cancelar em vez de excluir): um Encontro com registro vira
    // CANCELED em vez de ser apagado de verdade (RT-04/D-06 das jornadas) -
    // ver meetingHasRecords. So segue pra exclusao real quando nao ha
    // absolutamente nenhum registro (ex.: Encontro criado por engano, nunca
    // ocorreu nem foi planejado).
    if (meetingHasRecords(existing, attendances.length)) {
      if (existing.status !== 'CANCELED') {
        await this.prisma.meeting.update({
          where: { id: existing.id },
          data: { status: 'CANCELED' },
        });
      }
      return { ok: true as const, cancelled: true };
    }

    // Fase 3: capturar quem tinha presenca PRESENT neste encontro antes de
    // apagar, para reavaliar a presenca diaria depois (pode ser que essa
    // fosse a unica presenca da pessoa naquele dia). Sem registros (ramo
    // acima), isto fica sempre vazio, mas o calculo e mantido por simetria.
    const presentAttendances = attendances.filter(
      (row) => row.status === 'PRESENT',
    );

    // As FKs de MeetingAttendance/ActionOccurrenceTeamGroup/
    // ActionOccurrencePeopleGroup.occurrenceId sao RESTRICT (mesmo padrao
    // manual de cascade ja usado em deleteActivity) - sem isso, excluir um
    // encontro com Grupos vinculados falharia com erro de FK.
    await this.prisma.meetingAttendance.deleteMany({
      where: { tenantId: user.tenantId, occurrenceId: existing.id },
    });
    await this.prisma.actionOccurrenceTeamGroup.deleteMany({
      where: { tenantId: user.tenantId, occurrenceId: existing.id },
    });
    await this.prisma.actionOccurrencePeopleGroup.deleteMany({
      where: { tenantId: user.tenantId, occurrenceId: existing.id },
    });
    // Revisão da hierarquia de equipe (2026-11-21): mesmo padrão manual de
    // cascade acima - MeetingTeamParticipation.meetingId também é RESTRICT.
    // Só remove o vínculo pontual deste Encontro; não mexe no que já foi
    // encadeado pra Atividade/Projeto (cadeia automática só soma, nunca
    // remove sozinha - mesmo princípio de não-remoção da Fase de equipe).
    await this.prisma.meetingTeamParticipation.deleteMany({
      where: { tenantId: user.tenantId, meetingId: existing.id },
    });
    await this.prisma.meeting.delete({ where: { id: existing.id } });

    await this.syncDailyAttendanceForPeopleDate(
      user.tenantId,
      presentAttendances.map((row) => row.enrollment.personId),
      existing.scheduledDate,
    );

    return { ok: true as const, cancelled: false };
  }

  async listProjectActionPeopleParticipations(
    user: JwtUser,
    projectId: string,
    actionId: string,
    query: ListProjectActionPeopleParticipationsQueryDto,
  ) {
    await this.ensureProjectExists(user.tenantId, projectId);
    await this.ensureProjectActionExists(user, projectId, actionId);

    const { page, limit, skip, take } = resolvePagination({
      page: query.page,
      limit: query.limit,
      all: false,
      defaultLimit: DEFAULT_LIMIT,
      maxLimit: MAX_LIMIT,
    });

    const q = normalizeString(query.q);
    const where: Prisma.ProjectActionPeopleParticipationWhereInput = {
      tenantId: user.tenantId,
      actionId,
      isActive: true,
      deletedAt: null,
      ...(query.participationKind
        ? { participationKind: query.participationKind }
        : {}),
      ...(query.role ? { role: query.role } : {}),
      ...(q
        ? {
          OR: [
            { person: { fullName: { contains: q } } },
            { person: { socialName: { contains: q } } },
            { enrollment: { person: { status: { contains: q } } } },
          ],
        }
        : {}),
    };

    const [data, total] = await Promise.all([
      this.prisma.projectActionPeopleParticipation.findMany({
        where,
        include: {
          person: {
            select: {
              id: true,
              fullName: true,
              socialName: true,
              birthDate: true,
              status: true,
              avatarUrl: true,
              sex: true,
              gender: true,
              raceColor: true,
              peopleGroupParticipations: {
                where: { isActive: true, deletedAt: null },
                select: {
                  peopleGroup: {
                    select: {
                      id: true,
                      name: true,
                      category: true,
                    },
                  },
                },
              },
              _count: { select: { healthConditions: true, medications: true } },
            },
          },
          enrollment: {
            include: {
              person: {
                select: {
                  id: true,
                  fullName: true,
                  avatarUrl: true,
                  birthDate: true,
                  status: true,
                  sex: true,
                  gender: true,
                  raceColor: true,
                  peopleGroupParticipations: {
                    where: { isActive: true, deletedAt: null },
                    select: {
                      peopleGroup: {
                        select: {
                          id: true,
                          name: true,
                          category: true,
                        },
                      },
                    },
                  },
                  _count: {
                    select: { healthConditions: true, medications: true },
                  },
                },
              },
            },
          },
        },
        orderBy: [{ role: 'asc' }, { person: { fullName: 'asc' } }],
        skip,
        take,
      }),
      this.prisma.projectActionPeopleParticipation.count({ where }),
    ]);

    return {
      data: data.map((row) => ({
        ...row,
        person: {
          ...row.person,
          hasHealthCondition: (row.person._count.healthConditions ?? 0) > 0,
          hasMedication: (row.person._count.medications ?? 0) > 0,
          _count: undefined,
        },
        enrollment: row.enrollment
          ? this.serializeEnrollment(row.enrollment as any)
          : null,
      })),
      pagination: buildPaginationMeta({ page, limit, total, isAll: false }),
    };
  }

  async listEligibleProjectActionPeople(
    user: JwtUser,
    projectId: string,
    actionId: string,
    query: ListEligibleProjectActionPeopleQueryDto,
  ) {
    await this.ensureProjectExists(user.tenantId, projectId);
    await this.ensureProjectActionExists(user, projectId, actionId);

    const { page, limit, skip, take } = resolvePagination({
      page: query.page,
      limit: query.limit,
      all: false,
      defaultLimit: DEFAULT_LIMIT,
      maxLimit: MAX_LIMIT,
    });

    const q = normalizeString(query.q);
    const filters = parseAdvancedFilters(query.filters);
    const participationKind: ParticipationKind =
      query.participationKind ?? 'TEAM';
    const actionPeopleGroups = await this.prisma.activityPeopleGroup.findMany({
      where: {
        tenantId: user.tenantId,
        actionId,
        participationKind,
      },
      select: { peopleGroupId: true },
      distinct: ['peopleGroupId'],
    });
    let scopedPeopleGroupIds = actionPeopleGroups.map(
      (row) => row.peopleGroupId,
    );
    if (!scopedPeopleGroupIds.length) {
      const projectPeopleGroups = await this.prisma.projectPeopleGroup.findMany(
        {
          where: {
            tenantId: user.tenantId,
            projectId,
            participationKind,
          },
          select: { peopleGroupId: true },
          distinct: ['peopleGroupId'],
        },
      );
      scopedPeopleGroupIds = projectPeopleGroups.map(
        (row) => row.peopleGroupId,
      );
    }
    const personBaseWhere = buildPeopleWhere({
      tenantId: user.tenantId,
      query: q ?? undefined,
      filters,
    });
    const peopleGroupScope: Prisma.PersonWhereInput | null =
      scopedPeopleGroupIds.length
        ? {
          peopleGroupParticipations: {
            some: {
              tenantId: user.tenantId,
              peopleGroupId: { in: scopedPeopleGroupIds },
              isActive: true,
              deletedAt: null,
            },
          },
        }
        : null;
    const where: Prisma.ProjectEnrollmentWhereInput = {
      tenantId: user.tenantId,
      projectId,
      participationKind,
      status: 'ACTIVE',
      deletedAt: null,
      actionPeopleParticipations: {
        none: {
          tenantId: user.tenantId,
          actionId,
          isActive: true,
          deletedAt: null,
        },
      },
      person:
        peopleGroupScope !== null
          ? { AND: [personBaseWhere, peopleGroupScope] }
          : personBaseWhere,
    };

    const [data, total] = await Promise.all([
      this.prisma.projectEnrollment.findMany({
        where,
        include: {
          person: {
            select: {
              id: true,
              fullName: true,
              avatarUrl: true,
              birthDate: true,
              status: true,
              sex: true,
              gender: true,
              raceColor: true,
              peopleGroupParticipations: {
                where: { isActive: true, deletedAt: null },
                select: {
                  peopleGroup: {
                    select: {
                      id: true,
                      name: true,
                      category: true,
                    },
                  },
                },
              },
              _count: { select: { healthConditions: true, medications: true } },
            },
          },
        },
        orderBy: [{ person: { fullName: 'asc' } }],
        skip,
        take,
      }),
      this.prisma.projectEnrollment.count({ where }),
    ]);

    return {
      data: data.map((enrollment) =>
        this.serializeEnrollment(enrollment as any),
      ),
      pagination: buildPaginationMeta({ page, limit, total, isAll: false }),
    };
  }

  async createProjectActionPeopleParticipation(
    user: JwtUser,
    projectId: string,
    actionId: string,
    dto: CreateProjectActionPeopleParticipationDto,
  ) {
    await this.ensureProjectExists(user.tenantId, projectId);
    const action = await this.ensureProjectActionExists(user, projectId, actionId);

    const person = await this.prisma.person.findFirst({
      where: { id: dto.personId, tenantId: user.tenantId },
      select: { id: true, birthDate: true },
    });
    if (!person) throw new BadRequestException('Pessoa invalida');

    let enrollmentId: string | null = null;
    if (dto.enrollmentId) {
      const enrollment = await this.prisma.projectEnrollment.findFirst({
        where: {
          id: dto.enrollmentId,
          tenantId: user.tenantId,
          projectId,
          personId: dto.personId,
          participationKind: dto.participationKind ?? 'TEAM',
          deletedAt: null,
        },
        select: { id: true },
      });
      if (!enrollment) {
        throw new BadRequestException('Participacao no projeto invalida');
      }
      enrollmentId = enrollment.id;
    } else {
      const activeEnrollment = await this.prisma.projectEnrollment.findFirst({
        where: {
          tenantId: user.tenantId,
          projectId,
          personId: dto.personId,
          participationKind: dto.participationKind ?? 'TEAM',
          status: 'ACTIVE',
          deletedAt: null,
        },
        select: { id: true },
      });
      enrollmentId = activeEnrollment?.id ?? null;
    }

    const role: ActionPeopleParticipationRole = dto.role ?? 'PARTICIPANTE';
    const participationKind: ParticipationKind =
      dto.participationKind ?? 'TEAM';
    const activeKey = `${actionId}:${dto.personId}:${participationKind}:${role}`;
    const startsAt = parseDateInput(dto.startsAt) ?? new Date();

    if (participationKind === 'PARTICIPANT') {
      assertPersonFitsActivityAgeRange({
        activityTitle: action.title,
        ageMin: action.ageMin,
        ageMax: action.ageMax,
        birthDate: person.birthDate,
        atDate: startsAt,
      });
    }

    const existing =
      await this.prisma.projectActionPeopleParticipation.findFirst({
        where: {
          tenantId: user.tenantId,
          actionId,
          personId: dto.personId,
          participationKind,
          role,
          isActive: true,
          deletedAt: null,
        },
        select: { id: true },
      });
    if (existing) {
      throw new BadRequestException(
        'Pessoa ja esta vinculada a esta acao com esse papel.',
      );
    }

    const created = await this.prisma.projectActionPeopleParticipation
      .create({
        data: {
          tenantId: user.tenantId,
          actionId,
          personId: dto.personId,
          enrollmentId,
          participationKind,
          role,
          activeKey,
          isActive: true,
          startsAt,
          internalNotes: dto.internalNotes?.trim()
            ? dto.internalNotes.trim()
            : null,
        },
        include: {
          person: {
            select: {
              id: true,
              fullName: true,
              socialName: true,
              birthDate: true,
              status: true,
              avatarUrl: true,
              sex: true,
              gender: true,
              raceColor: true,
              peopleGroupParticipations: {
                where: { isActive: true, deletedAt: null },
                select: {
                  peopleGroup: {
                    select: {
                      id: true,
                      name: true,
                      category: true,
                    },
                  },
                },
              },
              _count: { select: { healthConditions: true, medications: true } },
            },
          },
          enrollment: {
            include: {
              person: {
                select: {
                  id: true,
                  fullName: true,
                  avatarUrl: true,
                  birthDate: true,
                  status: true,
                  sex: true,
                  gender: true,
                  raceColor: true,
                  peopleGroupParticipations: {
                    where: { isActive: true, deletedAt: null },
                    select: {
                      peopleGroup: {
                        select: {
                          id: true,
                          name: true,
                          category: true,
                        },
                      },
                    },
                  },
                  _count: {
                    select: { healthConditions: true, medications: true },
                  },
                },
              },
            },
          },
        },
      })
      .then((row) => ({
        ...row,
        person: {
          ...row.person,
          hasHealthCondition: (row.person._count.healthConditions ?? 0) > 0,
          hasMedication: (row.person._count.medications ?? 0) > 0,
          _count: undefined,
        },
        enrollment: row.enrollment
          ? this.serializeEnrollment(row.enrollment as any)
          : null,
      }));

    if (participationKind === 'TEAM') {
      await this.ensurePersonOnProjectTeam(
        user.tenantId,
        projectId,
        dto.personId,
        role,
      );
    }

    return created;
  }

  async endProjectActionPeopleParticipation(
    user: JwtUser,
    projectId: string,
    actionId: string,
    participationId: string,
    dto: EndProjectActionPeopleParticipationDto,
  ) {
    await this.ensureProjectExists(user.tenantId, projectId);
    await this.ensureProjectActionExists(user, projectId, actionId);

    const existing =
      await this.prisma.projectActionPeopleParticipation.findFirst({
        where: { id: participationId, tenantId: user.tenantId, actionId },
        select: { id: true, internalNotes: true, deletedAt: true },
      });
    if (!existing)
      throw new NotFoundException('Participacao da acao nao encontrada');
    if (existing.deletedAt) return { ok: true as const };

    const endsAt = parseDateInput(dto.endsAt, { endOfDay: true }) ?? new Date();
    const noteSuffix = dto.internalNotes?.trim()
      ? dto.internalNotes.trim()
      : null;

    await this.prisma.projectActionPeopleParticipation.update({
      where: { id: existing.id },
      data: {
        activeKey: null,
        isActive: false,
        endsAt,
        deletedAt: new Date(),
        internalNotes: noteSuffix
          ? [existing.internalNotes?.trim(), noteSuffix]
            .filter(Boolean)
            .join('\n\n')
          : existing.internalNotes,
      },
    });

    return { ok: true as const };
  }

  /**
   * Revisão da hierarquia de equipe (2026-11-21): ao vincular alguém como
   * responsável de um Encontro, garante (sem duplicar) que a mesma pessoa
   * já está na equipe da Atividade e do Projeto - cadeia automática só
   * soma, nunca remove sozinha. Devolve se criou um vínculo novo, pra o
   * backend acumular um resumo do que é de fato inédito.
   */
  private async ensurePersonOnActivityTeam(
    tenantId: string,
    actionId: string,
    personId: string,
    role: ActionPeopleParticipationRole,
  ): Promise<boolean> {
    const existing =
      await this.prisma.projectActionPeopleParticipation.findFirst({
        where: {
          tenantId,
          actionId,
          personId,
          participationKind: 'TEAM',
          role,
          isActive: true,
          deletedAt: null,
        },
        select: { id: true },
      });
    if (existing) return false;

    await this.prisma.projectActionPeopleParticipation.create({
      data: {
        tenantId,
        actionId,
        personId,
        participationKind: 'TEAM',
        role,
        activeKey: `${actionId}:${personId}:TEAM:${role}`,
        isActive: true,
        startsAt: new Date(),
      },
    });
    return true;
  }

  private async ensurePersonOnProjectTeam(
    tenantId: string,
    projectId: string,
    personId: string,
    role: ActionPeopleParticipationRole,
  ): Promise<boolean> {
    const existing = await this.prisma.projectTeamParticipation.findFirst({
      where: {
        tenantId,
        projectId,
        personId,
        role,
        isActive: true,
        deletedAt: null,
      },
      select: { id: true },
    });
    if (existing) return false;

    await this.prisma.projectTeamParticipation.create({
      data: {
        tenantId,
        projectId,
        personId,
        role,
        activeKey: `${projectId}:${personId}:${role}`,
        isActive: true,
        startsAt: new Date(),
      },
    });
    return true;
  }

  async listMeetingTeamParticipations(
    user: JwtUser,
    projectId: string,
    actionId: string,
    occurrenceId: string,
  ) {
    await this.ensureProjectExists(user.tenantId, projectId);
    await this.ensureProjectActionExists(user, projectId, actionId);
    await this.ensureActionOccurrenceExists(
      user.tenantId,
      actionId,
      occurrenceId,
    );

    return this.prisma.meetingTeamParticipation.findMany({
      where: { tenantId: user.tenantId, meetingId: occurrenceId },
      include: {
        person: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
            birthDate: true,
            status: true,
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async addMeetingTeamParticipations(
    user: JwtUser,
    projectId: string,
    actionId: string,
    occurrenceId: string,
    dto: AddMeetingTeamParticipationDto,
  ) {
    await this.ensureProjectExists(user.tenantId, projectId);
    await this.ensureProjectActionExists(user, projectId, actionId);
    const occurrence = await this.ensureActionOccurrenceExists(
      user.tenantId,
      actionId,
      occurrenceId,
    );

    const role: ActionPeopleParticipationRole = dto.role ?? 'PARTICIPANTE';
    const personIds = Array.from(new Set(dto.personIds));
    if (personIds.length === 0) {
      throw new BadRequestException('Selecione ao menos uma pessoa.');
    }

    const people = await this.prisma.person.findMany({
      where: { id: { in: personIds }, tenantId: user.tenantId },
      select: { id: true, fullName: true },
    });
    if (people.length !== personIds.length) {
      throw new BadRequestException(
        'Uma ou mais pessoas selecionadas sao invalidas.',
      );
    }

    const alreadyLinked = await this.prisma.meetingTeamParticipation.findMany({
      where: {
        tenantId: user.tenantId,
        meetingId: occurrenceId,
        personId: { in: personIds },
        role,
      },
      select: { personId: true },
    });
    const alreadyLinkedIds = new Set(alreadyLinked.map((row) => row.personId));
    const newPersonIds = personIds.filter((id) => !alreadyLinkedIds.has(id));

    if (newPersonIds.length > 0) {
      const existingCount = await this.prisma.meetingTeamParticipation.count({
        where: { tenantId: user.tenantId, meetingId: occurrenceId },
      });
      if (
        existingCount + newPersonIds.length >
        MEETING_TEAM_PARTICIPATION_MAX
      ) {
        throw new BadRequestException(
          `Limite de ${MEETING_TEAM_PARTICIPATION_MAX} responsaveis por encontro (ja existem ${existingCount}).`,
        );
      }
    }

    // Fase 10: facilitador adicionado aqui (aba Responsaveis), nao so na
    // criacao do Encontro, tambem entra na checagem de conflito - senao o
    // bloqueio da decisao 10 seria contornavel so adicionando depois.
    const scheduleWarnings =
      newPersonIds.length > 0
        ? await this.checkMeetingScheduleConflicts({
            tenantId: user.tenantId,
            projectId,
            excludeMeetingId: occurrenceId,
            scheduledDate: occurrence.scheduledDate,
            startTime: occurrence.startTime,
            endTime: occurrence.endTime,
            facilitadorPersonIds: role === 'FACILITADOR' ? newPersonIds : [],
            warningPersonIds: newPersonIds,
          })
        : [];

    const cascaded: Array<{
      personId: string;
      fullName: string;
      activity: boolean;
      project: boolean;
    }> = [];

    for (const personId of newPersonIds) {
      await this.prisma.meetingTeamParticipation.create({
        data: {
          tenantId: user.tenantId,
          meetingId: occurrenceId,
          personId,
          role,
        },
      });
      const activityCreated = await this.ensurePersonOnActivityTeam(
        user.tenantId,
        actionId,
        personId,
        role,
      );
      const projectCreated = await this.ensurePersonOnProjectTeam(
        user.tenantId,
        projectId,
        personId,
        role,
      );
      const person = people.find((item) => item.id === personId);
      cascaded.push({
        personId,
        fullName: person?.fullName ?? '',
        activity: activityCreated,
        project: projectCreated,
      });
    }

    return {
      created: newPersonIds.length,
      skipped: personIds.length - newPersonIds.length,
      cascaded,
      scheduleWarnings,
    };
  }

  async removeMeetingTeamParticipation(
    user: JwtUser,
    projectId: string,
    actionId: string,
    occurrenceId: string,
    participationId: string,
  ) {
    await this.ensureProjectExists(user.tenantId, projectId);
    await this.ensureProjectActionExists(user, projectId, actionId);
    await this.ensureActionOccurrenceExists(
      user.tenantId,
      actionId,
      occurrenceId,
    );

    const existing = await this.prisma.meetingTeamParticipation.findFirst({
      where: {
        id: participationId,
        tenantId: user.tenantId,
        meetingId: occurrenceId,
      },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException(
        'Vinculo de equipe do encontro nao encontrado',
      );
    }

    await this.prisma.meetingTeamParticipation.delete({
      where: { id: existing.id },
    });
    return { ok: true as const };
  }

  async listProjectActionAttendances(
    user: JwtUser,
    projectId: string,
    actionId: string,
    occurrenceId: string,
    query: ListProjectActionAttendancesQueryDto,
  ) {
    await this.ensureProjectExists(user.tenantId, projectId);
    const action = await this.ensureProjectActionExists(
      user,
      projectId,
      actionId,
    );
    const occurrence = await this.ensureActionOccurrenceExists(
      user.tenantId,
      actionId,
      occurrenceId,
    );

    const { page, limit, skip, take } = resolvePagination({
      page: query.page,
      limit: query.limit,
      all: false,
      defaultLimit: DEFAULT_LIMIT,
      maxLimit: MAX_LIMIT,
    });

    const q = normalizeString(query.q);
    // O encontro pode ter seus proprios Grupos-alvo (ex.: a atividade atende
    // 3 Grupos, mas este encontro especifico e so pros Grupos A e B) -
    // prevalece sobre os Grupos da atividade quando presente.
    const occurrencePeopleGroupIds = occurrence.peopleGroups.map(
      (row) => row.peopleGroupId,
    );
    const scopedPeopleGroupIds = occurrencePeopleGroupIds.length
      ? occurrencePeopleGroupIds
      : ((action.peopleGroupIds as string[] | undefined) ?? []);

    const where: Prisma.ProjectEnrollmentWhereInput = {
      tenantId: user.tenantId,
      projectId,
      status: 'ACTIVE',
      ...(action.targetEnrollmentId ? { id: action.targetEnrollmentId } : {}),
      ...(q
        ? {
          OR: [
            { person: { fullName: { contains: q } } },
            {
              person: {
                peopleGroupParticipations: {
                  some: {
                    tenantId: user.tenantId,
                    isActive: true,
                    deletedAt: null,
                    peopleGroup: { name: { contains: q } },
                  },
                },
              },
            },
          ],
        }
        : {}),
      ...(scopedPeopleGroupIds.length
        ? {
          person: {
            peopleGroupParticipations: {
              some: {
                tenantId: user.tenantId,
                peopleGroupId: { in: scopedPeopleGroupIds },
                isActive: true,
                deletedAt: null,
              },
            },
          },
        }
        : {}),
    };

    const [enrollments, total] = await Promise.all([
      this.prisma.projectEnrollment.findMany({
        where,
        include: {
          person: {
            select: {
              id: true,
              fullName: true,
              avatarUrl: true,
              birthDate: true,
              status: true,
              sex: true,
              gender: true,
              raceColor: true,
              peopleGroupParticipations: {
                where: { isActive: true, deletedAt: null },
                select: {
                  peopleGroup: {
                    select: {
                      id: true,
                      name: true,
                      category: true,
                    },
                  },
                },
              },
              _count: { select: { healthConditions: true, medications: true } },
            },
          },
        },
        orderBy: [{ person: { fullName: 'asc' } }],
        skip,
        take,
      }),
      this.prisma.projectEnrollment.count({ where }),
    ]);

    const attendanceRows = await this.prisma.meetingAttendance.findMany({
      where: {
        tenantId: user.tenantId,
        occurrenceId,
        enrollmentId: { in: enrollments.map((row) => row.id) },
        ...(query.status ? { status: query.status } : {}),
      },
      select: {
        id: true,
        enrollmentId: true,
        status: true,
        notes: true,
        qualityScore: true,
        qualityNotes: true,
        isHighlight: true,
        updatedAt: true,
      },
    });

    const attendanceByEnrollment = new Map(
      attendanceRows.map((row) => [row.enrollmentId, row]),
    );

    const data = enrollments
      .map((enrollment) => {
        const serialized = this.serializeEnrollment(enrollment as any);
        const attendance = attendanceByEnrollment.get(enrollment.id) ?? null;
        return { enrollment: serialized, attendance };
      })
      .filter((row) => (query.status ? row.attendance !== null : true));

    return {
      action: {
        id: action.id,
        title: action.title,
        peopleGroupId: (action.peopleGroupId as string | null) ?? null,
        targetEnrollmentId: action.targetEnrollmentId ?? null,
      },
      occurrence: {
        id: occurrence.id,
        scheduledDate: occurrence.scheduledDate,
        status: occurrence.status,
        peopleGroupId: occurrencePeopleGroupIds[0] ?? null,
      },
      data,
      pagination: buildPaginationMeta({ page, limit, total, isAll: false }),
    };
  }

  /**
   * Resumo agregado por pessoa (aba "Participantes" da Atividade): soma
   * todos os Encontros (nao so 1, como `listProjectActionAttendances`) para
   * dar frequencia (%), media de avaliacao e contagem de ocorrencias
   * (hardcoded 0 ate a Fase 5/Ocorrencia existir). So leitura - a edicao de
   * presenca em si fica na aba "Presenca" do dialogo do Encontro.
   */
  async listProjectActionAttendanceSummary(
    user: JwtUser,
    projectId: string,
    actionId: string,
    query: ListProjectActionAttendanceSummaryQueryDto,
  ) {
    await this.ensureProjectExists(user.tenantId, projectId);
    const action = await this.ensureProjectActionExists(
      user,
      projectId,
      actionId,
    );

    const { page, limit, skip, take } = resolvePagination({
      page: query.page,
      limit: query.limit,
      all: false,
      defaultLimit: DEFAULT_LIMIT,
      maxLimit: MAX_LIMIT,
    });

    const q = normalizeString(query.q);
    const from = parseDateInput(query.from);
    const to = parseDateInput(query.to, { endOfDay: true });

    // Revisao da estrutura de Projetos (2026-11-24): roster deixou de ser
    // calculado por scope (Grupos/targetEnrollmentId da Atividade) - agora
    // vem da lista de participantes diretos (`ProjectActionPeopleParticipation`,
    // kind PARTICIPANT), a mesma fonte que "Novo"/fan-out de Grupo escrevem.
    const where: Prisma.ProjectEnrollmentWhereInput = {
      tenantId: user.tenantId,
      projectId,
      status: 'ACTIVE',
      actionPeopleParticipations: {
        some: {
          tenantId: user.tenantId,
          actionId,
          participationKind: 'PARTICIPANT',
          isActive: true,
          deletedAt: null,
        },
      },
      ...(q
        ? {
          OR: [
            { person: { fullName: { contains: q } } },
            {
              person: {
                peopleGroupParticipations: {
                  some: {
                    tenantId: user.tenantId,
                    isActive: true,
                    deletedAt: null,
                    peopleGroup: { name: { contains: q } },
                  },
                },
              },
            },
          ],
        }
        : {}),
    };

    const [enrollments, total] = await Promise.all([
      this.prisma.projectEnrollment.findMany({
        where,
        include: {
          person: {
            select: {
              id: true,
              fullName: true,
              avatarUrl: true,
              peopleGroupParticipations: {
                where: { isActive: true, deletedAt: null },
                select: {
                  peopleGroup: {
                    select: { id: true, name: true, category: true },
                  },
                },
              },
            },
          },
          // So pra expor o id do vinculo direto (ProjectActionPeopleParticipation)
          // pro frontend poder remover ("Remover" na aba Participantes) -
          // o `where` acima ja garante que existe exatamente esse vinculo.
          actionPeopleParticipations: {
            where: {
              tenantId: user.tenantId,
              actionId,
              participationKind: 'PARTICIPANT',
              isActive: true,
              deletedAt: null,
            },
            select: { id: true },
            take: 1,
          },
        },
        orderBy: [{ person: { fullName: 'asc' } }],
        skip,
        take,
      }),
      this.prisma.projectEnrollment.count({ where }),
    ]);

    const meetings = await this.prisma.meeting.findMany({
      where: {
        tenantId: user.tenantId,
        actionId,
        status: { not: 'CANCELED' },
        ...(from || to
          ? {
            scheduledDate: {
              ...(from ? { gte: from } : {}),
              ...(to ? { lte: to } : {}),
            },
          }
          : {}),
      },
      select: {
        id: true,
        peopleGroups: { select: { peopleGroupId: true } },
      },
    });

    if (!meetings.length || !enrollments.length) {
      return {
        action: { id: action.id, title: action.title },
        data: enrollments.map((enrollment) => ({
          enrollment: this.serializeEnrollment(enrollment as any),
          participationId: (enrollment as any).actionPeopleParticipations?.[0]?.id ?? null,
          totalMeetings: 0,
          presentCount: 0,
          attendanceRate: null as number | null,
          averageQuality: null as number | null,
          occurrencesCount: 0,
        })),
        pagination: buildPaginationMeta({ page, limit, total, isAll: false }),
      };
    }

    const personIds = enrollments.map((row) => row.personId);
    const personGroupRows = await this.prisma.peopleGroupParticipation.findMany(
      {
        where: {
          tenantId: user.tenantId,
          personId: { in: personIds },
          isActive: true,
          deletedAt: null,
        },
        select: { personId: true, peopleGroupId: true },
      },
    );
    const groupIdsByPerson = new Map<string, Set<string>>();
    for (const row of personGroupRows) {
      const set = groupIdsByPerson.get(row.personId) ?? new Set<string>();
      set.add(row.peopleGroupId);
      groupIdsByPerson.set(row.personId, set);
    }

    const isEligibleForMeeting = (
      personId: string,
      meeting: { peopleGroups: { peopleGroupId: string }[] },
    ) => {
      if (!meeting.peopleGroups.length) return true;
      const personGroupIds =
        groupIdsByPerson.get(personId) ?? new Set<string>();
      return meeting.peopleGroups.some((row) =>
        personGroupIds.has(row.peopleGroupId),
      );
    };

    const attendanceRows = await this.prisma.meetingAttendance.findMany({
      where: {
        tenantId: user.tenantId,
        occurrenceId: { in: meetings.map((row) => row.id) },
        enrollmentId: { in: enrollments.map((row) => row.id) },
      },
      select: {
        enrollmentId: true,
        occurrenceId: true,
        status: true,
        qualityScore: true,
      },
    });
    const attendanceByEnrollment = new Map<string, typeof attendanceRows>();
    for (const row of attendanceRows) {
      const list = attendanceByEnrollment.get(row.enrollmentId) ?? [];
      list.push(row);
      attendanceByEnrollment.set(row.enrollmentId, list);
    }

    const data = enrollments.map((enrollment) => {
      const eligibleMeetings = meetings.filter((meeting) =>
        isEligibleForMeeting(enrollment.personId, meeting),
      );
      const totalMeetings = eligibleMeetings.length;
      const attendanceRowsForEnrollment =
        attendanceByEnrollment.get(enrollment.id) ?? [];
      const attendanceByMeeting = new Map(
        attendanceRowsForEnrollment.map((row) => [row.occurrenceId, row]),
      );

      let presentCount = 0;
      let scoreSum = 0;
      let scoreCount = 0;
      for (const meeting of eligibleMeetings) {
        const attendance = attendanceByMeeting.get(meeting.id);
        if (!attendance) continue;
        if (attendance.status === 'PRESENT') presentCount += 1;
        if (
          attendance.qualityScore !== null &&
          attendance.qualityScore !== undefined
        ) {
          scoreSum += attendance.qualityScore;
          scoreCount += 1;
        }
      }

      return {
        enrollment: this.serializeEnrollment(enrollment as any),
        participationId: (enrollment as any).actionPeopleParticipations?.[0]?.id ?? null,
        totalMeetings,
        presentCount,
        attendanceRate: totalMeetings > 0 ? presentCount / totalMeetings : null,
        averageQuality: scoreCount > 0 ? scoreSum / scoreCount : null,
        occurrencesCount: 0,
      };
    });

    return {
      action: { id: action.id, title: action.title },
      data,
      pagination: buildPaginationMeta({ page, limit, total, isAll: false }),
    };
  }

  /**
   * Fase 17 (plano Oficinas/Percursos, Acompanhamento - J7-01):
   * andamento do Projeto (Encontros previstos/realizados/cancelados e
   * percentual concluido) - so leitura, nunca armazenado. `action: {
   * projectId }` cobre todas as Oficinas do Projeto de uma vez, nao
   * uma so (diferente de toda consulta de Meeting ja existente, que
   * sempre exige `actionId`).
   */
  async getProjectProgress(tenantId: string, projectId: string) {
    await this.ensureProjectExists(tenantId, projectId);

    const counts = await this.prisma.meeting.groupBy({
      by: ['status'],
      where: { tenantId, action: { projectId } },
      _count: { _all: true },
    });

    const byStatus: Record<string, number> = {
      SCHEDULED: 0,
      DONE: 0,
      CANCELED: 0,
    };
    for (const row of counts) {
      byStatus[row.status] = row._count._all;
    }
    const total = byStatus.SCHEDULED + byStatus.DONE + byStatus.CANCELED;

    return {
      total,
      scheduled: byStatus.SCHEDULED,
      done: byStatus.DONE,
      canceled: byStatus.CANCELED,
      completionPercent: computeCompletionPercent(
        byStatus.DONE,
        byStatus.CANCELED,
        total,
      ),
    };
  }

  /**
   * Fase 17 (Acompanhamento - J7-02, versao Projeto): mesma frequencia
   * por pessoa que `listProjectActionAttendanceSummary` (Fase 7) ja
   * calcula por Oficina, mas atravessando todas as Oficinas do Projeto
   * de uma vez - 1 linha por (pessoa, Oficina). Quando `actionId` vem
   * no query, delega 100% pro metodo singular ja testado (nunca o
   * altera - mesmo cuidado de toda fase anterior que mexeu perto de
   * endpoint ja em producao).
   */
  async listProjectAttendanceSummary(
    user: JwtUser,
    projectId: string,
    query: ListProjectAttendanceSummaryQueryDto,
  ) {
    if (query.actionId) {
      return this.listProjectActionAttendanceSummary(
        user,
        projectId,
        query.actionId,
        query,
      );
    }

    await this.ensureProjectExists(user.tenantId, projectId);

    const { page, limit, skip, take } = resolvePagination({
      page: query.page,
      limit: query.limit,
      all: false,
      defaultLimit: DEFAULT_LIMIT,
      maxLimit: MAX_LIMIT,
    });

    const q = normalizeString(query.q);
    const from = parseDateInput(query.from);
    const to = parseDateInput(query.to, { endOfDay: true });

    const participationWhere: Prisma.ProjectActionPeopleParticipationWhereInput =
      {
        tenantId: user.tenantId,
        participationKind: 'PARTICIPANT',
        isActive: true,
        deletedAt: null,
        action: { projectId },
        enrollment: {
          status: 'ACTIVE',
          deletedAt: null,
          ...(q
            ? {
                OR: [
                  { person: { fullName: { contains: q } } },
                  {
                    person: {
                      peopleGroupParticipations: {
                        some: {
                          tenantId: user.tenantId,
                          isActive: true,
                          deletedAt: null,
                          peopleGroup: { name: { contains: q } },
                        },
                      },
                    },
                  },
                ],
              }
            : {}),
        },
      };

    const [participations, total] = await Promise.all([
      this.prisma.projectActionPeopleParticipation.findMany({
        where: participationWhere,
        include: {
          action: { select: { id: true, title: true } },
          enrollment: {
            include: {
              person: {
                select: {
                  id: true,
                  fullName: true,
                  avatarUrl: true,
                  peopleGroupParticipations: {
                    where: { isActive: true, deletedAt: null },
                    select: {
                      peopleGroup: {
                        select: { id: true, name: true, category: true },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        orderBy: [
          { action: { title: 'asc' } },
          { person: { fullName: 'asc' } },
        ],
        skip,
        take,
      }),
      this.prisma.projectActionPeopleParticipation.count({
        where: participationWhere,
      }),
    ]);

    const pagination = buildPaginationMeta({
      page,
      limit,
      total,
      isAll: false,
    });

    if (!participations.length) {
      return { data: [], pagination };
    }

    const actionIds = Array.from(
      new Set(participations.map((row) => row.actionId)),
    );
    const meetings = await this.prisma.meeting.findMany({
      where: {
        tenantId: user.tenantId,
        actionId: { in: actionIds },
        status: { not: 'CANCELED' },
        ...(from || to
          ? {
              scheduledDate: {
                ...(from ? { gte: from } : {}),
                ...(to ? { lte: to } : {}),
              },
            }
          : {}),
      },
      select: {
        id: true,
        actionId: true,
        peopleGroups: { select: { peopleGroupId: true } },
      },
    });
    const meetingsByAction = new Map<string, typeof meetings>();
    for (const meeting of meetings) {
      const list = meetingsByAction.get(meeting.actionId) ?? [];
      list.push(meeting);
      meetingsByAction.set(meeting.actionId, list);
    }

    const personIds = Array.from(
      new Set(participations.map((row) => row.enrollment!.personId)),
    );
    const personGroupRows = await this.prisma.peopleGroupParticipation.findMany(
      {
        where: {
          tenantId: user.tenantId,
          personId: { in: personIds },
          isActive: true,
          deletedAt: null,
        },
        select: { personId: true, peopleGroupId: true },
      },
    );
    const groupIdsByPerson = new Map<string, Set<string>>();
    for (const row of personGroupRows) {
      const set = groupIdsByPerson.get(row.personId) ?? new Set<string>();
      set.add(row.peopleGroupId);
      groupIdsByPerson.set(row.personId, set);
    }

    const isEligibleForMeeting = (
      personId: string,
      meeting: { peopleGroups: { peopleGroupId: string }[] },
    ) => {
      if (!meeting.peopleGroups.length) return true;
      const personGroupIds =
        groupIdsByPerson.get(personId) ?? new Set<string>();
      return meeting.peopleGroups.some((row) =>
        personGroupIds.has(row.peopleGroupId),
      );
    };

    const enrollmentIds = Array.from(
      new Set(participations.map((row) => row.enrollmentId).filter(Boolean)),
    ) as string[];
    const attendanceRows = await this.prisma.meetingAttendance.findMany({
      where: {
        tenantId: user.tenantId,
        occurrenceId: { in: meetings.map((row) => row.id) },
        enrollmentId: { in: enrollmentIds },
      },
      select: {
        enrollmentId: true,
        occurrenceId: true,
        status: true,
        qualityScore: true,
      },
    });
    const attendanceByEnrollment = new Map<string, typeof attendanceRows>();
    for (const row of attendanceRows) {
      const list = attendanceByEnrollment.get(row.enrollmentId) ?? [];
      list.push(row);
      attendanceByEnrollment.set(row.enrollmentId, list);
    }

    const data = participations.map((participation) => {
      const actionMeetings = meetingsByAction.get(participation.actionId) ?? [];
      const eligibleMeetings = actionMeetings.filter((meeting) =>
        isEligibleForMeeting(participation.enrollment!.personId, meeting),
      );
      const totalMeetings = eligibleMeetings.length;
      const attendanceRowsForEnrollment = participation.enrollmentId
        ? (attendanceByEnrollment.get(participation.enrollmentId) ?? [])
        : [];
      const attendanceByMeeting = new Map(
        attendanceRowsForEnrollment.map((row) => [row.occurrenceId, row]),
      );

      let presentCount = 0;
      const scores: number[] = [];
      for (const meeting of eligibleMeetings) {
        const attendance = attendanceByMeeting.get(meeting.id);
        if (!attendance) continue;
        if (attendance.status === 'PRESENT') presentCount += 1;
        if (
          attendance.qualityScore !== null &&
          attendance.qualityScore !== undefined
        ) {
          scores.push(attendance.qualityScore);
        }
      }

      return {
        action: participation.action,
        enrollment: this.serializeEnrollment(participation.enrollment as any),
        participationId: participation.id,
        totalMeetings,
        presentCount,
        attendanceRate: totalMeetings > 0 ? presentCount / totalMeetings : null,
        averageQuality: computeAverageScore(scores),
        occurrencesCount: 0,
      };
    });

    return { data, pagination };
  }

  /**
   * Fase 17 (Acompanhamento - J7-03 + J7-05): lista de Encontros do
   * Projeto inteiro (todas as Oficinas), com filtros - serve tanto o
   * relatorio por facilitador/periodo (J7-03) quanto o relatorio de
   * Encontros extraordinarios (J7-05), que no fundo pedem a mesma
   * lista com filtros diferentes. Reaproveita `actionOccurrenceInclude`/
   * `serializeMeeting` (mesma forma do GET singular, Fase 13) - cada
   * linha ja carrega planHtml/executedHtml/conclusionHtml/notes/
   * isExtraordinary prontos pro link de cada Encontro abrir a aba
   * "Relatorio" (Fase 13) sem precisar de outra chamada.
   */
  async listProjectOccurrencesReport(
    user: JwtUser,
    projectId: string,
    query: ListProjectOccurrencesReportQueryDto,
  ) {
    await this.ensureProjectExists(user.tenantId, projectId);

    const { page, limit, skip, take } = resolvePagination({
      page: query.page,
      limit: query.limit,
      all: false,
      defaultLimit: DEFAULT_LIMIT,
      maxLimit: MAX_LIMIT,
    });

    const from = parseDateInput(query.from);
    const to = parseDateInput(query.to, { endOfDay: true });

    const where: Prisma.MeetingWhereInput = {
      tenantId: user.tenantId,
      action: { projectId },
      ...(query.actionId ? { actionId: query.actionId } : {}),
      ...(from || to
        ? {
            scheduledDate: {
              ...(from ? { gte: from } : {}),
              ...(to ? { lte: to } : {}),
            },
          }
        : {}),
      ...(query.isExtraordinaryValue !== undefined
        ? { isExtraordinary: query.isExtraordinaryValue }
        : {}),
      ...(query.facilitadorPersonId
        ? {
            teamParticipations: {
              some: {
                personId: query.facilitadorPersonId,
                role: 'FACILITADOR',
              },
            },
          }
        : {}),
    };

    const [data, total] = await Promise.all([
      this.prisma.meeting.findMany({
        where,
        include: {
          ...actionOccurrenceInclude,
          action: { select: { id: true, title: true } },
        },
        orderBy: [{ scheduledDate: 'desc' }, { startTime: 'desc' }],
        skip,
        take,
      }),
      this.prisma.meeting.count({ where }),
    ]);

    return {
      data: data.map((item) => serializeMeeting(item)),
      pagination: buildPaginationMeta({ page, limit, total, isAll: false }),
    };
  }

  /**
   * Fase 17 (Acompanhamento - J7-04): avanco por Percurso, pra todo
   * mundo que o Projeto atende (nao so 1 pessoa, como
   * `computeTrilhaProgress`/Fase 14; nao so 1 Oficina, como
   * `averageQuality`/Fase 7). So pessoa×Percurso com pelo menos 1
   * registro de presenca aparece (evita explosao combinatoria de quem
   * nunca participou daquele Percurso) - media `null` quando nao ha
   * nota, nunca 0 (J7-04: "sem avaliacoes" deve aparecer como tal).
   */
  async listProjectPercursoProgress(
    tenantId: string,
    projectId: string,
    query: ListProjectPercursoProgressQueryDto,
  ) {
    await this.ensureProjectExists(tenantId, projectId);

    const from = parseDateInput(query.from);
    const to = parseDateInput(query.to, { endOfDay: true });

    const rows = await this.prisma.meetingAttendance.findMany({
      where: {
        tenantId,
        occurrence: {
          action: { projectId },
          percursoId: { not: null },
          ...(from || to
            ? {
                scheduledDate: {
                  ...(from ? { gte: from } : {}),
                  ...(to ? { lte: to } : {}),
                },
              }
            : {}),
        },
      },
      select: {
        qualityScore: true,
        enrollment: {
          select: { personId: true, person: { select: { fullName: true } } },
        },
        occurrence: {
          select: { percursoId: true, percurso: { select: { name: true } } },
        },
      },
    });

    type PercursoProgressEntry = {
      personId: string;
      fullName: string;
      percursoId: string;
      percursoName: string;
      scores: number[];
      attendanceCount: number;
    };
    const grouped = new Map<string, PercursoProgressEntry>();
    for (const row of rows) {
      const percursoId = row.occurrence.percursoId;
      if (!percursoId) continue;
      const personId = row.enrollment.personId;
      const key = `${personId}:${percursoId}`;
      const entry =
        grouped.get(key) ??
        ({
          personId,
          fullName: row.enrollment.person.fullName,
          percursoId,
          percursoName: row.occurrence.percurso?.name ?? '',
          scores: [],
          attendanceCount: 0,
        } satisfies PercursoProgressEntry);
      entry.attendanceCount += 1;
      if (row.qualityScore !== null && row.qualityScore !== undefined) {
        entry.scores.push(row.qualityScore);
      }
      grouped.set(key, entry);
    }

    const data = Array.from(grouped.values())
      .map((entry) => ({
        personId: entry.personId,
        fullName: entry.fullName,
        percursoId: entry.percursoId,
        percursoName: entry.percursoName,
        averageScore: computeAverageScore(entry.scores),
        evaluatedCount: entry.scores.length,
        attendanceCount: entry.attendanceCount,
      }))
      .sort(
        (a, b) =>
          a.fullName.localeCompare(b.fullName) ||
          a.percursoName.localeCompare(b.percursoName),
      );

    return { data };
  }

  async upsertProjectActionAttendances(
    user: JwtUser,
    projectId: string,
    actionId: string,
    occurrenceId: string,
    dto: UpsertProjectActionAttendancesDto,
  ) {
    await this.ensureProjectExists(user.tenantId, projectId);
    await this.ensureProjectActionExists(user, projectId, actionId);
    const occurrence = await this.ensureActionOccurrenceExists(
      user.tenantId,
      actionId,
      occurrenceId,
    );

    const items = dto.items ?? [];
    if (items.length === 0)
      return { ok: true as const, created: 0, updated: 0 };

    const enrollmentIds = Array.from(
      new Set(items.map((item) => item.enrollmentId)),
    );
    const enrollments = await this.prisma.projectEnrollment.findMany({
      where: { tenantId: user.tenantId, projectId, id: { in: enrollmentIds } },
      select: { id: true, personId: true },
    });
    if (enrollments.length !== enrollmentIds.length) {
      throw new BadRequestException('Matricula invalida');
    }
    const personIdByEnrollment = new Map(
      enrollments.map((enrollment) => [enrollment.id, enrollment.personId]),
    );

    const existing = await this.prisma.meetingAttendance.findMany({
      where: {
        tenantId: user.tenantId,
        occurrenceId,
        enrollmentId: { in: enrollmentIds },
      },
      select: { id: true, enrollmentId: true },
    });
    const existingByEnrollment = new Map(
      existing.map((row) => [row.enrollmentId, row.id]),
    );

    let created = 0;
    let updated = 0;

    const batchSize = 25;
    for (let i = 0; i < items.length; i += batchSize) {
      const batch = items.slice(i, i + batchSize);
      const results = await Promise.allSettled(
        batch.map(async (item) => {
          const notes =
            item.notes === undefined
              ? undefined
              : item.notes === null
                ? null
                : item.notes.trim()
                  ? item.notes.trim()
                  : null;
          const qualityNotes =
            item.qualityNotes === undefined
              ? undefined
              : item.qualityNotes === null
                ? null
                : item.qualityNotes.trim()
                  ? item.qualityNotes.trim()
                  : null;

          const existingId =
            existingByEnrollment.get(item.enrollmentId) ?? null;

          if (existingId) {
            await this.prisma.meetingAttendance.update({
              where: { id: existingId },
              data: {
                status: item.status,
                ...(notes !== undefined ? { notes } : {}),
                ...(item.qualityScore !== undefined
                  ? { qualityScore: item.qualityScore ?? null }
                  : {}),
                ...(qualityNotes !== undefined ? { qualityNotes } : {}),
                ...(item.isHighlight !== undefined
                  ? { isHighlight: item.isHighlight }
                  : {}),
              },
            });
            updated += 1;
            return;
          }

          await this.prisma.meetingAttendance.create({
            data: {
              tenantId: user.tenantId,
              actionId,
              occurrenceId,
              enrollmentId: item.enrollmentId,
              status: item.status,
              notes: notes === undefined ? null : notes,
              qualityScore: item.qualityScore ?? null,
              qualityNotes: qualityNotes === undefined ? null : qualityNotes,
              isHighlight: item.isHighlight ?? false,
            },
          });
          created += 1;
        }),
      );

      const failed = results.find((result) => result.status === 'rejected');
      if (failed && failed.status === 'rejected') {
        throw failed.reason;
      }
    }

    const affectedPersonIds = items
      .map((item) => personIdByEnrollment.get(item.enrollmentId))
      .filter((personId): personId is string => Boolean(personId));
    await this.syncDailyAttendanceForPeopleDate(
      user.tenantId,
      affectedPersonIds,
      occurrence.scheduledDate,
    );

    return { ok: true as const, created, updated };
  }

  private async resolveMentionUserIds(
    tenantId: string,
    mentionUserIds?: string[] | null,
  ) {
    const normalized = Array.from(
      new Set(
        (mentionUserIds ?? []).map((entry) => entry.trim()).filter(Boolean),
      ),
    );

    if (!normalized.length) {
      return [];
    }

    const users = await this.prisma.user.findMany({
      where: {
        tenantId,
        id: { in: normalized },
      },
      select: { id: true },
    });

    return users.map((user) => user.id);
  }
}
