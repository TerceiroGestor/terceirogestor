import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { PendenciaTipo, Prisma } from '../../generated/prisma';
import { calculateAge } from '../../core/utils/age';
import { PrismaService } from '../../core/prisma/prisma.service';
import {
  buildPaginationMeta,
  resolvePagination,
} from '../../core/utils/pagination';
import { normalizeString } from '../../core/utils/strings';
import { ListPendenciasQueryDto } from './dto/list-pendencias-query.dto';
import { UpdatePendenciaDto } from './dto/update-pendencia.dto';

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

const pendenciaInclude = {
  assignedToUser: { select: { id: true, name: true, email: true } },
} satisfies Prisma.PendenciaInclude;

export function buildPendenciaWhere({
  tenantId,
  query,
}: {
  tenantId: string;
  query: ListPendenciasQueryDto;
}): Prisma.PendenciaWhereInput {
  const where: Prisma.PendenciaWhereInput = { tenantId };

  if (query.status) where.status = query.status;
  if (query.tipo) where.tipo = query.tipo;
  if (query.assignedToUserId) where.assignedToUserId = query.assignedToUserId;

  const q = normalizeString(query.q);
  if (q) {
    where.OR = [
      { title: { contains: q, mode: 'insensitive' } },
      { description: { contains: q, mode: 'insensitive' } },
    ];
  }

  return where;
}

/**
 * Fase 16 (plano Oficinas/Percursos): primeiro mecanismo de fila/
 * notificacao interna do sistema. `createFromTrigger` e idempotente -
 * nunca duplica uma pendencia ainda aberta pra mesma entidade+tipo,
 * entao qualquer gatilho (manual ou futuro automatico) pode chamar
 * repetidas vezes sem medo.
 */
@Injectable()
export class PendenciasService {
  constructor(private readonly prisma: PrismaService) {}

  async list(tenantId: string, query: ListPendenciasQueryDto) {
    const { page, limit, skip, take, isAll } = resolvePagination({
      page: query.page,
      limit: query.limit,
      all: query.all,
      defaultLimit: DEFAULT_LIMIT,
      maxLimit: MAX_LIMIT,
    });

    const where = buildPendenciaWhere({ tenantId, query });

    const [data, total] = await Promise.all([
      this.prisma.pendencia.findMany({
        where,
        include: pendenciaInclude,
        orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
        ...(isAll ? {} : { skip, take }),
      }),
      this.prisma.pendencia.count({ where }),
    ]);

    return {
      data,
      pagination: buildPaginationMeta({ page, limit, total, isAll }),
    };
  }

  /**
   * Projecao minima, sem exigir `users.read` - quem pode ler/atualizar
   * Pendencia precisa listar usuarios pra atribuir, mas Atendimento nao
   * tem (nem deveria precisar de) acesso ao diretorio de usuarios
   * completo do admin.
   */
  async listAssignableUsers(tenantId: string) {
    return this.prisma.user.findMany({
      where: { tenantId, isActive: true },
      select: { id: true, name: true, email: true },
      orderBy: { name: 'asc' },
    });
  }

  async get(tenantId: string, id: string) {
    return this.ensureExists(tenantId, id);
  }

  async update(tenantId: string, id: string, dto: UpdatePendenciaDto) {
    const existing = await this.ensureExists(tenantId, id);

    if (dto.assignedToUserId) {
      const user = await this.prisma.user.findFirst({
        where: { id: dto.assignedToUserId, tenantId },
        select: { id: true },
      });
      if (!user) throw new BadRequestException('Usuario invalido');
    }

    const nextStatus = dto.status ?? existing.status;
    const becameResolved =
      nextStatus === 'RESOLVIDA' && existing.status !== 'RESOLVIDA';
    const leftResolved =
      nextStatus !== 'RESOLVIDA' && existing.status === 'RESOLVIDA';

    return this.prisma.pendencia.update({
      where: { id: existing.id },
      data: {
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.assignedToUserId !== undefined
          ? { assignedToUserId: dto.assignedToUserId }
          : {}),
        ...(dto.resolutionNotes !== undefined
          ? { resolutionNotes: normalizeString(dto.resolutionNotes) }
          : {}),
        ...(becameResolved ? { resolvedAt: new Date() } : {}),
        ...(leftResolved ? { resolvedAt: null } : {}),
      },
      include: pendenciaInclude,
    });
  }

  async delete(tenantId: string, id: string) {
    await this.ensureExists(tenantId, id);
    await this.prisma.pendencia.delete({ where: { id } });
    return { ok: true as const };
  }

  async createFromTrigger(
    tenantId: string,
    params: {
      tipo: PendenciaTipo;
      entity: string;
      entityId?: string | null;
      title: string;
      description?: string | null;
    },
  ): Promise<{ wasCreated: boolean }> {
    const existing = await this.prisma.pendencia.findFirst({
      where: {
        tenantId,
        tipo: params.tipo,
        entity: params.entity,
        entityId: params.entityId ?? null,
        status: { not: 'RESOLVIDA' },
      },
      select: { id: true },
    });
    if (existing) return { wasCreated: false };

    await this.prisma.pendencia.create({
      data: {
        tenantId,
        tipo: params.tipo,
        entity: params.entity,
        entityId: params.entityId ?? null,
        title: params.title,
        description: params.description ?? null,
      },
    });
    return { wasCreated: true };
  }

  /**
   * Fase 9/16: varredura manual (sem cron - decisao do usuario) de
   * `PeopleGroupParticipation` ativa cuja idade atual saiu da faixa
   * `ageMin`/`ageMax` do Grupo. So cria Pendencia nova pra violacao que
   * ainda nao tem uma aberta (`createFromTrigger`).
   */
  async scanAgeViolations(tenantId: string) {
    const rows = await this.prisma.peopleGroupParticipation.findMany({
      where: {
        tenantId,
        isActive: true,
        deletedAt: null,
        person: { birthDate: { not: null } },
      },
      select: {
        id: true,
        person: { select: { fullName: true, birthDate: true } },
        peopleGroup: { select: { name: true, ageMin: true, ageMax: true } },
      },
    });

    const now = new Date();
    let violationsFound = 0;
    let newlyCreated = 0;

    for (const row of rows) {
      const { ageMin, ageMax } = row.peopleGroup;
      if (ageMin === null && ageMax === null) continue;

      const age = calculateAge(row.person.birthDate!, now);
      const violates =
        (ageMin !== null && age < ageMin) || (ageMax !== null && age > ageMax);
      if (!violates) continue;

      violationsFound += 1;
      const { wasCreated } = await this.createFromTrigger(tenantId, {
        tipo: 'PARTICIPANTE_FAIXA_VENCIDA',
        entity: 'PeopleGroupParticipation',
        entityId: row.id,
        title: `${row.person.fullName} esta fora da faixa etaria do Grupo "${row.peopleGroup.name}"`,
        description: `Idade atual: ${age} anos. Faixa do Grupo: ${ageMin ?? '-'} a ${ageMax ?? '-'}.`,
      });
      if (wasCreated) newlyCreated += 1;
    }

    return {
      participationsScanned: rows.length,
      violationsFound,
      newlyCreated,
    };
  }

  private async ensureExists(tenantId: string, id: string) {
    const found = await this.prisma.pendencia.findFirst({
      where: { id, tenantId },
      include: pendenciaInclude,
    });
    if (!found) throw new NotFoundException('Pendencia nao encontrada');
    return found;
  }
}
