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
import { CreatePercursoDto } from './dto/create-percurso.dto';
import { ListPercursosQueryDto } from './dto/list-percursos-query.dto';
import { UpdatePercursoDto } from './dto/update-percurso.dto';

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

export function buildPercursoWhere({
  tenantId,
  query,
}: {
  tenantId: string;
  query: ListPercursosQueryDto;
}): Prisma.PercursoWhereInput {
  const where: Prisma.PercursoWhereInput = { tenantId };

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
export class PercursosService {
  constructor(private readonly prisma: PrismaService) {}

  async list(tenantId: string, query: ListPercursosQueryDto) {
    const { page, limit, skip, take, isAll } = resolvePagination({
      page: query.page,
      limit: query.limit,
      all: query.all,
      defaultLimit: DEFAULT_LIMIT,
      maxLimit: MAX_LIMIT,
    });

    const where = buildPercursoWhere({ tenantId, query });

    const [data, total] = await Promise.all([
      this.prisma.percurso.findMany({
        where,
        include: { eixo: { select: { id: true, name: true } } },
        orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
        ...(isAll ? {} : { skip, take }),
      }),
      this.prisma.percurso.count({ where }),
    ]);

    return {
      data,
      pagination: buildPaginationMeta({ page, limit, total, isAll }),
    };
  }

  async get(tenantId: string, id: string) {
    return this.ensurePercursoExists(tenantId, id);
  }

  async create(tenantId: string, dto: CreatePercursoDto) {
    const name = dto.name.trim();
    if (!name) throw new BadRequestException('Nome e obrigatorio');

    await this.ensureEixoExists(tenantId, dto.eixoId);

    return this.prisma.percurso.create({
      data: {
        tenantId,
        eixoId: dto.eixoId,
        name,
        description: normalizeString(dto.description),
        sensitive: dto.sensitive ?? false,
        isActive: dto.isActive ?? true,
      },
      include: { eixo: { select: { id: true, name: true } } },
    });
  }

  async update(tenantId: string, id: string, dto: UpdatePercursoDto) {
    await this.ensurePercursoExists(tenantId, id);

    const name = dto.name !== undefined ? dto.name.trim() : undefined;
    if (name !== undefined && !name) {
      throw new BadRequestException('Nome e obrigatorio');
    }

    if (dto.eixoId !== undefined) {
      await this.ensureEixoExists(tenantId, dto.eixoId);
    }

    return this.prisma.percurso.update({
      where: { id },
      data: {
        ...(dto.eixoId !== undefined ? { eixoId: dto.eixoId } : {}),
        ...(name !== undefined ? { name } : {}),
        ...(dto.description !== undefined
          ? { description: normalizeString(dto.description) }
          : {}),
        ...(dto.sensitive !== undefined ? { sensitive: dto.sensitive } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
      include: { eixo: { select: { id: true, name: true } } },
    });
  }

  async delete(tenantId: string, id: string) {
    await this.ensurePercursoExists(tenantId, id);

    const usage = await this.prisma.oficinaPercurso.count({
      where: { tenantId, percursoId: id },
    });
    if (usage > 0) {
      throw new BadRequestException(
        'Nao e possivel excluir: Percurso ja vinculado a uma ou mais Oficinas',
      );
    }

    await this.prisma.percurso.delete({ where: { id } });
    return { ok: true as const };
  }

  private async ensurePercursoExists(tenantId: string, id: string) {
    const existing = await this.prisma.percurso.findFirst({
      where: { id, tenantId },
      include: { eixo: { select: { id: true, name: true } } },
    });
    if (!existing) throw new NotFoundException('Percurso nao encontrado');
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
}
