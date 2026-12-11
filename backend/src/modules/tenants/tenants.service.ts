import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service';
import { CreateTenantAttachmentDto } from './dto/create-tenant-attachment.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';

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

const attachmentInclude = {
  tenantAttachments: {
    orderBy: { createdAt: 'desc' as const },
    include: {
      uploadedByUser: {
        select: { id: true, name: true, email: true, avatarUrl: true },
      },
    },
  },
};

const mapTenantAttachmentItem = (attachment: {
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
    avatarUrl: string | null;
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

@Injectable()
export class TenantsService {
  constructor(private readonly prisma: PrismaService) {}

  async getTenant(tenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      include: attachmentInclude,
    });
    if (!tenant) {
      throw new NotFoundException('Instituicao nao encontrada');
    }
    return {
      id: tenant.id,
      name: tenant.name,
      slug: tenant.slug,
      logoUrl: tenant.logoUrl,
      cnpj: tenant.cnpj,
      startYear: tenant.startYear,
      description: tenant.description,
      tags: parseTags(tenant.tags),
      internalNotes: tenant.internalNotes,
      status: tenant.status,
      createdAt: tenant.createdAt,
      updatedAt: tenant.updatedAt,
      attachments: tenant.tenantAttachments.map(mapTenantAttachmentItem),
    };
  }

  async updateTenant(tenantId: string, dto: UpdateTenantDto) {
    const existing = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    });
    if (!existing) {
      throw new NotFoundException('Instituicao nao encontrada');
    }

    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: {
        name: dto.name ?? existing.name,
        slug: dto.slug ?? existing.slug,
        logoUrl: dto.logoUrl ?? existing.logoUrl,
        cnpj: dto.cnpj ?? existing.cnpj,
        startYear: dto.startYear ?? existing.startYear,
        description: dto.description ?? existing.description,
        ...(dto.tags !== undefined ? { tags: normalizeTags(dto.tags) } : {}),
        ...(dto.internalNotes !== undefined
          ? { internalNotes: dto.internalNotes }
          : {}),
      },
    });

    return this.getTenant(tenantId);
  }

  async addAttachment(
    tenantId: string,
    actorUserId: string,
    dto: CreateTenantAttachmentDto,
  ) {
    const label = dto.label.trim();
    const filePath = dto.filePath.trim();

    if (!label) {
      throw new BadRequestException('Informe um nome para o anexo.');
    }

    if (!filePath.startsWith('/uploads/tenant-attachments/')) {
      throw new BadRequestException('Caminho de anexo invalido.');
    }

    await this.prisma.tenantAttachment.create({
      data: {
        tenantId,
        uploadedByUserId: actorUserId,
        label,
        filePath,
        mimeType: dto.mimeType?.trim() || null,
        fileSizeBytes: dto.fileSizeBytes ?? null,
      },
    });

    return this.getTenant(tenantId);
  }

  async deleteAttachment(tenantId: string, attachmentId: string) {
    const attachment = await this.prisma.tenantAttachment.findFirst({
      where: { id: attachmentId, tenantId },
      select: { id: true },
    });
    if (!attachment) {
      throw new NotFoundException('Anexo nao encontrado');
    }

    await this.prisma.tenantAttachment.delete({
      where: { id: attachment.id },
    });
    return this.getTenant(tenantId);
  }

  async getTenantBySlug(slug: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { slug },
    });
    if (!tenant) {
      throw new NotFoundException('Instituicao nao encontrada');
    }

    return {
      id: tenant.id,
      name: tenant.name,
      slug: tenant.slug,
      logoUrl: tenant.logoUrl,
      status: tenant.status,
    };
  }
}
