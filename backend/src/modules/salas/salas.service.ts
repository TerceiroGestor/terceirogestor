import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../../generated/prisma';
import { parseDateInput } from '../../core/utils/dates';
import { PrismaService } from '../../core/prisma/prisma.service';
import {
  buildPaginationMeta,
  resolvePagination,
} from '../../core/utils/pagination';
import { normalizeString } from '../../core/utils/strings';
import { CreateSalaDto } from './dto/create-sala.dto';
import { ListSalaOccupancyQueryDto } from './dto/list-sala-occupancy-query.dto';
import { ListSalasQueryDto } from './dto/list-salas-query.dto';
import { UpdateSalaDto } from './dto/update-sala.dto';

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

export function buildSalaWhere({
  tenantId,
  query,
}: {
  tenantId: string;
  query: ListSalasQueryDto;
}): Prisma.SalaWhereInput {
  const where: Prisma.SalaWhereInput = { tenantId };

  if (query.isActiveValue !== undefined) {
    where.isActive = query.isActiveValue;
  }

  const q = normalizeString(query.q);
  if (q) {
    where.name = { contains: q, mode: 'insensitive' };
  }

  return where;
}

@Injectable()
export class SalasService {
  constructor(private readonly prisma: PrismaService) {}

  async list(tenantId: string, query: ListSalasQueryDto) {
    const { page, limit, skip, take, isAll } = resolvePagination({
      page: query.page,
      limit: query.limit,
      all: query.all,
      defaultLimit: DEFAULT_LIMIT,
      maxLimit: MAX_LIMIT,
    });

    const where = buildSalaWhere({ tenantId, query });

    const [data, total] = await Promise.all([
      this.prisma.sala.findMany({
        where,
        orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
        ...(isAll ? {} : { skip, take }),
      }),
      this.prisma.sala.count({ where }),
    ]);

    return {
      data,
      pagination: buildPaginationMeta({ page, limit, total, isAll }),
    };
  }

  async get(tenantId: string, id: string) {
    return this.ensureSalaExists(tenantId, id);
  }

  async create(tenantId: string, dto: CreateSalaDto) {
    const name = dto.name.trim();
    if (!name) throw new BadRequestException('Nome e obrigatorio');

    return this.prisma.sala.create({
      data: {
        tenantId,
        name,
        capacity: dto.capacity ?? null,
        isActive: dto.isActive ?? true,
      },
    });
  }

  async update(tenantId: string, id: string, dto: UpdateSalaDto) {
    await this.ensureSalaExists(tenantId, id);

    const name = dto.name !== undefined ? dto.name.trim() : undefined;
    if (name !== undefined && !name) {
      throw new BadRequestException('Nome e obrigatorio');
    }

    return this.prisma.sala.update({
      where: { id },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(dto.capacity !== undefined ? { capacity: dto.capacity } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });
  }

  async delete(tenantId: string, id: string) {
    await this.ensureSalaExists(tenantId, id);

    const usage = await this.prisma.meeting.count({
      where: { tenantId, salaId: id },
    });
    if (usage > 0) {
      throw new BadRequestException(
        'Nao e possivel excluir: Sala ja utilizada em um ou mais Encontros',
      );
    }

    await this.prisma.sala.delete({ where: { id } });
    return { ok: true as const };
  }

  /**
   * Fase 10: "visao de ocupacao de salas por periodo" (J3-02), versao
   * lista simples (decisao do usuario: visual fica para depois, ver
   * docs/backlog.md). Sem paginacao - periodo default de 30 dias cobre
   * o uso real (agenda, nao historico).
   */
  async listOccupancy(
    tenantId: string,
    id: string,
    query: ListSalaOccupancyQueryDto,
  ) {
    await this.ensureSalaExists(tenantId, id);

    const from = query.from ? parseDateInput(query.from) : new Date();
    const to = query.to
      ? parseDateInput(query.to)
      : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    if ((query.from && !from) || (query.to && !to)) {
      throw new BadRequestException('Periodo invalido');
    }

    const meetings = await this.prisma.meeting.findMany({
      where: {
        tenantId,
        salaId: id,
        scheduledDate: { gte: from ?? undefined, lte: to ?? undefined },
      },
      select: {
        id: true,
        title: true,
        scheduledDate: true,
        startTime: true,
        endTime: true,
        status: true,
        action: { select: { id: true, title: true } },
      },
      orderBy: [{ scheduledDate: 'asc' }, { startTime: 'asc' }],
    });

    return { data: meetings };
  }

  private async ensureSalaExists(tenantId: string, id: string) {
    const existing = await this.prisma.sala.findFirst({
      where: { id, tenantId },
    });
    if (!existing) throw new NotFoundException('Sala nao encontrada');
    return existing;
  }
}
