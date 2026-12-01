import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../../generated/prisma';
import { PrismaService } from '../../core/prisma/prisma.service';
import {
  buildPaginationMeta,
  resolvePagination,
} from '../../core/utils/pagination';
import { normalizeString } from '../../core/utils/strings';
import { CreateEixoDto } from './dto/create-eixo.dto';
import { ListEixosQueryDto } from './dto/list-eixos-query.dto';
import { UpdateEixoDto } from './dto/update-eixo.dto';

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

export function buildEixoWhere({
  tenantId,
  query,
}: {
  tenantId: string;
  query: ListEixosQueryDto;
}): Prisma.EixoWhereInput {
  const where: Prisma.EixoWhereInput = { tenantId };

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
export class EixosService {
  constructor(private readonly prisma: PrismaService) {}

  async list(tenantId: string, query: ListEixosQueryDto) {
    const { page, limit, skip, take, isAll } = resolvePagination({
      page: query.page,
      limit: query.limit,
      all: query.all,
      defaultLimit: DEFAULT_LIMIT,
      maxLimit: MAX_LIMIT,
    });

    const where = buildEixoWhere({ tenantId, query });

    const [data, total] = await Promise.all([
      this.prisma.eixo.findMany({
        where,
        orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
        ...(isAll ? {} : { skip, take }),
      }),
      this.prisma.eixo.count({ where }),
    ]);

    return {
      data,
      pagination: buildPaginationMeta({ page, limit, total, isAll }),
    };
  }

  async get(tenantId: string, id: string) {
    return this.ensureEixoExists(tenantId, id);
  }

  async create(tenantId: string, dto: CreateEixoDto) {
    const name = dto.name.trim();
    if (!name) throw new BadRequestException('Nome e obrigatorio');

    return this.prisma.eixo.create({
      data: {
        tenantId,
        name,
        description: normalizeString(dto.description),
        isActive: dto.isActive ?? true,
      },
    });
  }

  async update(tenantId: string, id: string, dto: UpdateEixoDto) {
    await this.ensureEixoExists(tenantId, id);

    const name = dto.name !== undefined ? dto.name.trim() : undefined;
    if (name !== undefined && !name) {
      throw new BadRequestException('Nome e obrigatorio');
    }

    return this.prisma.eixo.update({
      where: { id },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(dto.description !== undefined
          ? { description: normalizeString(dto.description) }
          : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });
  }

  async delete(tenantId: string, id: string) {
    await this.ensureEixoExists(tenantId, id);

    const usage = await this.prisma.percurso.count({
      where: { tenantId, eixoId: id },
    });
    if (usage > 0) {
      throw new BadRequestException(
        'Nao e possivel excluir: Eixo ja utilizado em um ou mais Percursos',
      );
    }

    await this.prisma.eixo.delete({ where: { id } });
    return { ok: true as const };
  }

  private async ensureEixoExists(tenantId: string, id: string) {
    const existing = await this.prisma.eixo.findFirst({
      where: { id, tenantId },
    });
    if (!existing) throw new NotFoundException('Eixo nao encontrado');
    return existing;
  }
}
