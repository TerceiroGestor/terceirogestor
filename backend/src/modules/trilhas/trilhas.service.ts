import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../../generated/prisma';
import { calculateAge } from '../../core/utils/age';
import { PrismaService } from '../../core/prisma/prisma.service';
import {
  buildPaginationMeta,
  resolvePagination,
} from '../../core/utils/pagination';
import { normalizeString } from '../../core/utils/strings';
import { CreateNivelDto } from './dto/create-nivel.dto';
import { CreateRequisitoDto } from './dto/create-requisito.dto';
import { ListNiveisQueryDto } from './dto/list-niveis-query.dto';
import { UpdateNivelDto } from './dto/update-nivel.dto';
import { computeNivelProgress, type NivelInput } from './nivel-progress';

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

export function buildNivelWhere({
  tenantId,
  query,
}: {
  tenantId: string;
  query: ListNiveisQueryDto;
}): Prisma.NivelWhereInput {
  const where: Prisma.NivelWhereInput = { tenantId };

  if (query.eixoId) {
    where.eixoId = query.eixoId;
  }

  if (query.isActiveValue !== undefined) {
    where.isActive = query.isActiveValue;
  }

  const q = normalizeString(query.q);
  if (q) {
    where.OR = [
      { name: { contains: q, mode: 'insensitive' } },
      { description: { contains: q, mode: 'insensitive' } },
    ];
  }

  return where;
}

@Injectable()
export class TrilhasService {
  constructor(private readonly prisma: PrismaService) {}

  async list(tenantId: string, query: ListNiveisQueryDto) {
    const { page, limit, skip, take, isAll } = resolvePagination({
      page: query.page,
      limit: query.limit,
      all: query.all,
      defaultLimit: DEFAULT_LIMIT,
      maxLimit: MAX_LIMIT,
    });

    const where = buildNivelWhere({ tenantId, query });

    const [data, total] = await Promise.all([
      this.prisma.nivel.findMany({
        where,
        include: {
          eixo: { select: { id: true, name: true } },
          _count: { select: { requisitos: true } },
        },
        orderBy: [{ eixoId: 'asc' }, { order: 'asc' }],
        ...(isAll ? {} : { skip, take }),
      }),
      this.prisma.nivel.count({ where }),
    ]);

    return {
      data,
      pagination: buildPaginationMeta({ page, limit, total, isAll }),
    };
  }

  async get(tenantId: string, id: string) {
    return this.ensureNivelExists(tenantId, id);
  }

  async create(tenantId: string, dto: CreateNivelDto) {
    const name = dto.name.trim();
    if (!name) throw new BadRequestException('Nome e obrigatorio');

    await this.ensureEixoExists(tenantId, dto.eixoId);
    this.ensureValidAgeRange(dto.ageMin, dto.ageMax);
    await this.ensureOrderIsFree(tenantId, dto.eixoId, dto.order);

    return this.prisma.nivel.create({
      data: {
        tenantId,
        eixoId: dto.eixoId,
        name,
        description: normalizeString(dto.description),
        order: dto.order,
        ageMin: dto.ageMin ?? null,
        ageMax: dto.ageMax ?? null,
        isActive: dto.isActive ?? true,
      },
      include: { eixo: { select: { id: true, name: true } } },
    });
  }

  async update(tenantId: string, id: string, dto: UpdateNivelDto) {
    const existing = await this.ensureNivelExists(tenantId, id);

    const name = dto.name !== undefined ? dto.name.trim() : undefined;
    if (name !== undefined && !name) {
      throw new BadRequestException('Nome e obrigatorio');
    }

    const eixoId = dto.eixoId !== undefined ? dto.eixoId : existing.eixoId;
    if (dto.eixoId !== undefined) {
      await this.ensureEixoExists(tenantId, dto.eixoId);
    }

    const ageMin = dto.ageMin !== undefined ? dto.ageMin : existing.ageMin;
    const ageMax = dto.ageMax !== undefined ? dto.ageMax : existing.ageMax;
    this.ensureValidAgeRange(ageMin, ageMax);

    if (dto.order !== undefined) {
      await this.ensureOrderIsFree(tenantId, eixoId, dto.order, id);
    }

    return this.prisma.nivel.update({
      where: { id },
      data: {
        ...(dto.eixoId !== undefined ? { eixoId: dto.eixoId } : {}),
        ...(name !== undefined ? { name } : {}),
        ...(dto.description !== undefined
          ? { description: normalizeString(dto.description) }
          : {}),
        ...(dto.order !== undefined ? { order: dto.order } : {}),
        ...(dto.ageMin !== undefined ? { ageMin: dto.ageMin ?? null } : {}),
        ...(dto.ageMax !== undefined ? { ageMax: dto.ageMax ?? null } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
      include: { eixo: { select: { id: true, name: true } } },
    });
  }

  async delete(tenantId: string, id: string) {
    await this.ensureNivelExists(tenantId, id);
    // Requisito e sub-recurso exclusivo do Nivel (sem reuso entre
    // Niveis, ao contrario de Percurso) - cascade no schema
    // (`onDelete: Cascade`) cuida da limpeza, sem guarda de uso.
    // Conquista (Fase 15) e diferente - e um selo historico permanente,
    // entao bloqueia a exclusao (mesma guarda de uso de Eixo/Percurso)
    // em vez de apagar junto.
    const conquistasCount = await this.prisma.conquista.count({
      where: { tenantId, nivelId: id },
    });
    if (conquistasCount > 0) {
      throw new BadRequestException(
        'Nao e possivel excluir: Nivel ja tem Conquistas concedidas - desative-o em vez de excluir',
      );
    }
    await this.prisma.nivel.delete({ where: { id } });
    return { ok: true as const };
  }

  async listRequisitos(tenantId: string, nivelId: string) {
    await this.ensureNivelExists(tenantId, nivelId);
    return this.prisma.requisito.findMany({
      where: { tenantId, nivelId },
      include: { percurso: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'asc' },
    });
  }

  async createRequisito(
    tenantId: string,
    nivelId: string,
    dto: CreateRequisitoDto,
  ) {
    const nivel = await this.ensureNivelExists(tenantId, nivelId);

    const percurso = await this.prisma.percurso.findFirst({
      where: { id: dto.percursoId, tenantId },
      select: { id: true, eixoId: true, name: true },
    });
    if (!percurso) throw new BadRequestException('Percurso invalido');
    if (percurso.eixoId !== nivel.eixoId) {
      throw new BadRequestException(
        'Percurso nao pertence ao mesmo Eixo do Nivel',
      );
    }

    const existing = await this.prisma.requisito.findFirst({
      where: { tenantId, nivelId, percursoId: dto.percursoId },
      select: { id: true },
    });
    if (existing) {
      throw new BadRequestException('Este Percurso ja e Requisito deste Nivel');
    }

    return this.prisma.requisito.create({
      data: {
        tenantId,
        nivelId,
        percursoId: dto.percursoId,
        minAverageScore: dto.minAverageScore,
      },
      include: { percurso: { select: { id: true, name: true } } },
    });
  }

  async removeRequisito(
    tenantId: string,
    nivelId: string,
    requisitoId: string,
  ) {
    await this.ensureNivelExists(tenantId, nivelId);
    const requisito = await this.prisma.requisito.findFirst({
      where: { id: requisitoId, tenantId, nivelId },
    });
    if (!requisito) throw new NotFoundException('Requisito nao encontrado');

    await this.prisma.requisito.delete({ where: { id: requisitoId } });
    return { ok: true as const };
  }

  /**
   * Fase 14: progresso de uma Pessoa na Trilha de um Eixo, sempre
   * calculado on-read (nunca armazenado). Chamado por
   * PeopleService (sub-recurso /people/:id/trilhas) sem dependencia
   * de modulo - so acesso direto ao Prisma, igual qualquer outro
   * service deste codebase.
   */
  async computeTrilhaProgress(
    tenantId: string,
    personId: string,
    eixoId: string,
  ) {
    const niveisRaw = await this.prisma.nivel.findMany({
      where: { tenantId, eixoId, isActive: true },
      orderBy: { order: 'asc' },
      include: {
        requisitos: {
          include: { percurso: { select: { id: true, name: true } } },
        },
      },
    });

    const person = await this.prisma.person.findFirst({
      where: { tenantId, id: personId },
      select: { birthDate: true },
    });
    const personAge = person?.birthDate ? calculateAge(person.birthDate) : null;

    const percursoIds = Array.from(
      new Set(
        niveisRaw.flatMap((nivel) =>
          nivel.requisitos.map((requisito) => requisito.percursoId),
        ),
      ),
    );

    const averagesByPercursoId = new Map<string, number | null>();
    for (const percursoId of percursoIds) {
      const rows = await this.prisma.meetingAttendance.findMany({
        where: {
          tenantId,
          qualityScore: { not: null },
          enrollment: { personId, deletedAt: null },
          occurrence: { percursoId },
        },
        select: { qualityScore: true },
      });
      const scores = rows
        .map((row) => row.qualityScore)
        .filter((score): score is number => score !== null);
      const average = scores.length
        ? scores.reduce((sum, score) => sum + score, 0) / scores.length
        : null;
      averagesByPercursoId.set(percursoId, average);
    }

    const niveis: NivelInput[] = niveisRaw.map((nivel) => ({
      id: nivel.id,
      name: nivel.name,
      order: nivel.order,
      ageMin: nivel.ageMin,
      ageMax: nivel.ageMax,
      requisitos: nivel.requisitos.map((requisito) => ({
        percursoId: requisito.percursoId,
        percursoName: requisito.percurso.name,
        minAverageScore: requisito.minAverageScore,
      })),
    }));

    const result = computeNivelProgress({
      niveis,
      personAge,
      averagesByPercursoId,
    });

    // Fase 15 (Conquistas): concede na hora, ao detectar - nao existe
    // nenhum evento real de "Nivel concluido" disparando em lugar
    // nenhum, so esta leitura on-read (decisao 2026-12-02, "sem
    // infraestrutura de evento/fila nova"). Idempotente (upsert pela
    // unique [tenantId, personId, nivelId]) - rodar de novo nao duplica
    // nem apaga o que ja foi concedido antes.
    const reachedNivelIds = result.niveis
      .filter((status) => status.status === 'reached')
      .map((status) => status.nivel.id);

    if (reachedNivelIds.length > 0) {
      await Promise.all(
        reachedNivelIds.map((nivelId) =>
          this.prisma.conquista.upsert({
            where: {
              tenantId_personId_nivelId: { tenantId, personId, nivelId },
            },
            create: { tenantId, personId, nivelId },
            update: {},
          }),
        ),
      );
    }

    const conquistasRaw = await this.prisma.conquista.findMany({
      where: { tenantId, personId, nivel: { eixoId } },
      include: { nivel: { select: { id: true, name: true, order: true } } },
      orderBy: { grantedAt: 'asc' },
    });
    const conquistas = conquistasRaw.map((conquista) => ({
      nivelId: conquista.nivelId,
      nivelName: conquista.nivel.name,
      nivelOrder: conquista.nivel.order,
      grantedAt: conquista.grantedAt,
    }));

    return { ...result, conquistas };
  }

  private async ensureNivelExists(tenantId: string, id: string) {
    const existing = await this.prisma.nivel.findFirst({
      where: { id, tenantId },
      include: { eixo: { select: { id: true, name: true } } },
    });
    if (!existing) throw new NotFoundException('Nivel nao encontrado');
    return existing;
  }

  private async ensureEixoExists(tenantId: string, eixoId: string) {
    const existing = await this.prisma.eixo.findFirst({
      where: { id: eixoId, tenantId },
      select: { id: true },
    });
    if (!existing) throw new BadRequestException('Eixo invalido');
    return existing;
  }

  private ensureValidAgeRange(
    ageMin: number | null | undefined,
    ageMax: number | null | undefined,
  ) {
    const min = ageMin ?? null;
    const max = ageMax ?? null;
    if (min !== null && max !== null && min > max) {
      throw new BadRequestException(
        'Idade minima nao pode ser maior que a idade maxima',
      );
    }
  }

  private async ensureOrderIsFree(
    tenantId: string,
    eixoId: string,
    order: number,
    excludeId?: string,
  ) {
    const existing = await this.prisma.nivel.findFirst({
      where: {
        tenantId,
        eixoId,
        order,
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      select: { id: true },
    });
    if (existing) {
      throw new BadRequestException(
        'Ja existe um Nivel com essa ordem neste Eixo',
      );
    }
  }
}
