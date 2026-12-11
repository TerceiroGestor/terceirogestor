import {
  BadRequestException,
  Controller,
  Post,
  UnauthorizedException,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { JwtUser } from '../auth/strategies/jwt.strategy';
import { memoryStorage } from 'multer';
import { extname } from 'path';
import { randomUUID } from 'crypto';
import { StorageService } from './storage.service';
import { matchesFileSignature } from './file-signature';

const MAX_AVATAR_FILE_SIZE = 2 * 1024 * 1024;
const MAX_HEALTH_FILE_SIZE = 6 * 1024 * 1024;
const MAX_TENANT_LOGO_SIZE = 3 * 1024 * 1024;
const MAX_ACTION_PHOTO_FILE_SIZE = 6 * 1024 * 1024;
const MAX_PEOPLE_ATTACHMENT_FILE_SIZE = 10 * 1024 * 1024;
const MAX_PANTRY_ATTACHMENT_FILE_SIZE = 10 * 1024 * 1024;
const MAX_DEPOSIT_ATTACHMENT_FILE_SIZE = 10 * 1024 * 1024;
const MAX_PROGRAM_ATTACHMENT_FILE_SIZE = 10 * 1024 * 1024;
const MAX_PEOPLE_GROUP_ATTACHMENT_FILE_SIZE = 10 * 1024 * 1024;
const MAX_PROJECT_ATTACHMENT_FILE_SIZE = 10 * 1024 * 1024;
const MAX_ACTION_ATTACHMENT_FILE_SIZE = 10 * 1024 * 1024;
const MAX_TASK_ATTACHMENT_FILE_SIZE = 10 * 1024 * 1024;
const MAX_REFERRAL_ATTACHMENT_FILE_SIZE = 10 * 1024 * 1024;
const MAX_TENANT_ATTACHMENT_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_AVATAR_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
]);
const ALLOWED_HEALTH_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.pdf',
]);
const ALLOWED_TENANT_LOGO_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
]);
const ALLOWED_ACTION_PHOTO_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
]);
const ALLOWED_ATTACHMENT_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.pdf',
  '.txt',
  '.csv',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.ppt',
  '.pptx',
  '.zip',
]);

function buildFilename(originalname: string, allowedExtensions: Set<string>) {
  const ext = extname(originalname).toLowerCase();
  const safeExt = allowedExtensions.has(ext) ? ext : '';
  return `${randomUUID()}${safeExt}`;
}

// The mime-based multer filters below only see the client-declared
// Content-Type of the multipart field, which is trivially spoofed; the
// extension allowlist filters only see the client-supplied filename.
// Neither inspects the actual bytes. This runs after multer has buffered
// the file (fileFilter runs before that, so it can't check this), as the
// authoritative check: the extension must both be on the allowlist and
// match the file's real magic bytes.
function assertFileContentMatchesExtension(
  file: Express.Multer.File,
  allowedExtensions: Set<string>,
) {
  const ext = extname(file.originalname).toLowerCase();
  if (!allowedExtensions.has(ext) || !matchesFileSignature(ext, file.buffer)) {
    throw new BadRequestException(
      'O conteudo do arquivo nao corresponde ao tipo esperado.',
    );
  }
}

function imageOnlyFilter(
  _req: unknown,
  file: Express.Multer.File,
  cb: (error: Error | null, acceptFile: boolean) => void,
) {
  if (!file.mimetype.startsWith('image/')) {
    cb(new BadRequestException('Formato de arquivo invalido.'), false);
    return;
  }
  cb(null, true);
}

function extensionAllowlistFilter(allowedExtensions: Set<string>) {
  return (
    _req: unknown,
    file: Express.Multer.File,
    cb: (error: Error | null, acceptFile: boolean) => void,
  ) => {
    const ext = extname(file.originalname).toLowerCase();
    if (!allowedExtensions.has(ext)) {
      cb(new BadRequestException('Formato de arquivo invalido.'), false);
      return;
    }
    cb(null, true);
  };
}

@Controller('files')
export class FilesController {
  constructor(private readonly storage: StorageService) {}

  private getTenantId(user?: JwtUser): string {
    if (!user?.tenantId) {
      throw new UnauthorizedException('Token invalid');
    }
    return user.tenantId;
  }

  @Post('avatars')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_AVATAR_FILE_SIZE },
      fileFilter: imageOnlyFilter,
    }),
  )
  async uploadAvatar(
    @UploadedFile() file?: Express.Multer.File,
    @CurrentUser() user?: JwtUser,
  ) {
    if (!file) {
      throw new BadRequestException('Arquivo obrigatorio.');
    }
    const tenantId = this.getTenantId(user);
    assertFileContentMatchesExtension(file, ALLOWED_AVATAR_EXTENSIONS);
    const filename = buildFilename(
      file.originalname,
      ALLOWED_AVATAR_EXTENSIONS,
    );
    await this.storage.put('avatars', tenantId, filename, file.buffer);

    return {
      path: `/uploads/avatars/${tenantId}/${filename}`,
    };
  }

  @Post('health-documents')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_HEALTH_FILE_SIZE },
      fileFilter: (_req, file, cb) => {
        if (
          !file.mimetype.startsWith('image/') &&
          file.mimetype !== 'application/pdf'
        ) {
          cb(new BadRequestException('Formato de arquivo invalido.'), false);
          return;
        }
        cb(null, true);
      },
    }),
  )
  async uploadHealthDocument(
    @UploadedFile() file?: Express.Multer.File,
    @CurrentUser() user?: JwtUser,
  ) {
    if (!file) {
      throw new BadRequestException('Arquivo obrigatorio.');
    }
    const tenantId = this.getTenantId(user);
    assertFileContentMatchesExtension(file, ALLOWED_HEALTH_EXTENSIONS);
    const filename = buildFilename(
      file.originalname,
      ALLOWED_HEALTH_EXTENSIONS,
    );
    await this.storage.put('health', tenantId, filename, file.buffer);

    return {
      path: `/uploads/health/${tenantId}/${filename}`,
    };
  }

  @Post('tenant-logos')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_TENANT_LOGO_SIZE },
      fileFilter: imageOnlyFilter,
    }),
  )
  async uploadTenantLogo(
    @UploadedFile() file?: Express.Multer.File,
    @CurrentUser() user?: JwtUser,
  ) {
    if (!file) {
      throw new BadRequestException('Arquivo obrigatorio.');
    }
    const tenantId = this.getTenantId(user);
    assertFileContentMatchesExtension(file, ALLOWED_TENANT_LOGO_EXTENSIONS);
    const filename = buildFilename(
      file.originalname,
      ALLOWED_TENANT_LOGO_EXTENSIONS,
    );
    await this.storage.put('tenants', tenantId, filename, file.buffer);

    return {
      path: `/uploads/tenants/${tenantId}/${filename}`,
    };
  }

  @Post('action-photos')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_ACTION_PHOTO_FILE_SIZE },
      fileFilter: imageOnlyFilter,
    }),
  )
  async uploadActionPhoto(
    @UploadedFile() file?: Express.Multer.File,
    @CurrentUser() user?: JwtUser,
  ) {
    if (!file) {
      throw new BadRequestException('Arquivo obrigatorio.');
    }
    const tenantId = this.getTenantId(user);
    assertFileContentMatchesExtension(file, ALLOWED_ACTION_PHOTO_EXTENSIONS);
    const filename = buildFilename(
      file.originalname,
      ALLOWED_ACTION_PHOTO_EXTENSIONS,
    );
    await this.storage.put('actions', tenantId, filename, file.buffer);

    return {
      path: `/uploads/actions/${tenantId}/${filename}`,
    };
  }

  @Post('people-attachments')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_PEOPLE_ATTACHMENT_FILE_SIZE },
      fileFilter: extensionAllowlistFilter(ALLOWED_ATTACHMENT_EXTENSIONS),
    }),
  )
  async uploadPeopleAttachment(
    @UploadedFile() file?: Express.Multer.File,
    @CurrentUser() user?: JwtUser,
  ) {
    if (!file) {
      throw new BadRequestException('Arquivo obrigatorio.');
    }
    const tenantId = this.getTenantId(user);
    assertFileContentMatchesExtension(file, ALLOWED_ATTACHMENT_EXTENSIONS);
    const filename = buildFilename(
      file.originalname,
      ALLOWED_ATTACHMENT_EXTENSIONS,
    );
    await this.storage.put('people', tenantId, filename, file.buffer);

    return {
      path: `/uploads/people/${tenantId}/${filename}`,
      mimeType: file.mimetype || null,
      size: file.size ?? null,
      originalName: file.originalname || filename,
    };
  }

  @Post('pantry-attachments')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_PANTRY_ATTACHMENT_FILE_SIZE },
      fileFilter: extensionAllowlistFilter(ALLOWED_ATTACHMENT_EXTENSIONS),
    }),
  )
  async uploadPantryAttachment(
    @UploadedFile() file?: Express.Multer.File,
    @CurrentUser() user?: JwtUser,
  ) {
    if (!file) {
      throw new BadRequestException('Arquivo obrigatorio.');
    }
    const tenantId = this.getTenantId(user);
    assertFileContentMatchesExtension(file, ALLOWED_ATTACHMENT_EXTENSIONS);
    const filename = buildFilename(
      file.originalname,
      ALLOWED_ATTACHMENT_EXTENSIONS,
    );
    await this.storage.put('pantry', tenantId, filename, file.buffer);

    return {
      path: `/uploads/pantry/${tenantId}/${filename}`,
      mimeType: file.mimetype || null,
      size: file.size ?? null,
      originalName: file.originalname || filename,
    };
  }

  @Post('deposit-attachments')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_DEPOSIT_ATTACHMENT_FILE_SIZE },
      fileFilter: extensionAllowlistFilter(ALLOWED_ATTACHMENT_EXTENSIONS),
    }),
  )
  async uploadDepositAttachment(
    @UploadedFile() file?: Express.Multer.File,
    @CurrentUser() user?: JwtUser,
  ) {
    if (!file) {
      throw new BadRequestException('Arquivo obrigatorio.');
    }
    const tenantId = this.getTenantId(user);
    assertFileContentMatchesExtension(file, ALLOWED_ATTACHMENT_EXTENSIONS);
    const filename = buildFilename(
      file.originalname,
      ALLOWED_ATTACHMENT_EXTENSIONS,
    );
    await this.storage.put('deposit', tenantId, filename, file.buffer);

    return {
      path: `/uploads/deposit/${tenantId}/${filename}`,
      mimeType: file.mimetype || null,
      size: file.size ?? null,
      originalName: file.originalname || filename,
    };
  }

  @Post('program-attachments')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_PROGRAM_ATTACHMENT_FILE_SIZE },
      fileFilter: extensionAllowlistFilter(ALLOWED_ATTACHMENT_EXTENSIONS),
    }),
  )
  async uploadProgramAttachment(
    @UploadedFile() file?: Express.Multer.File,
    @CurrentUser() user?: JwtUser,
  ) {
    if (!file) {
      throw new BadRequestException('Arquivo obrigatorio.');
    }
    const tenantId = this.getTenantId(user);
    assertFileContentMatchesExtension(file, ALLOWED_ATTACHMENT_EXTENSIONS);
    const filename = buildFilename(
      file.originalname,
      ALLOWED_ATTACHMENT_EXTENSIONS,
    );
    await this.storage.put('programs', tenantId, filename, file.buffer);

    return {
      path: `/uploads/programs/${tenantId}/${filename}`,
      mimeType: file.mimetype || null,
      size: file.size ?? null,
      originalName: file.originalname || filename,
    };
  }

  @Post('project-attachments')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_PROJECT_ATTACHMENT_FILE_SIZE },
      fileFilter: extensionAllowlistFilter(ALLOWED_ATTACHMENT_EXTENSIONS),
    }),
  )
  async uploadProjectAttachment(
    @UploadedFile() file?: Express.Multer.File,
    @CurrentUser() user?: JwtUser,
  ) {
    if (!file) {
      throw new BadRequestException('Arquivo obrigatorio.');
    }
    const tenantId = this.getTenantId(user);
    assertFileContentMatchesExtension(file, ALLOWED_ATTACHMENT_EXTENSIONS);
    const filename = buildFilename(
      file.originalname,
      ALLOWED_ATTACHMENT_EXTENSIONS,
    );
    await this.storage.put('projects', tenantId, filename, file.buffer);

    return {
      path: `/uploads/projects/${tenantId}/${filename}`,
      mimeType: file.mimetype || null,
      size: file.size ?? null,
      originalName: file.originalname || filename,
    };
  }

  @Post('action-attachments')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_ACTION_ATTACHMENT_FILE_SIZE },
      fileFilter: extensionAllowlistFilter(ALLOWED_ATTACHMENT_EXTENSIONS),
    }),
  )
  async uploadActionAttachment(
    @UploadedFile() file?: Express.Multer.File,
    @CurrentUser() user?: JwtUser,
  ) {
    if (!file) {
      throw new BadRequestException('Arquivo obrigatorio.');
    }
    const tenantId = this.getTenantId(user);
    assertFileContentMatchesExtension(file, ALLOWED_ATTACHMENT_EXTENSIONS);
    const filename = buildFilename(
      file.originalname,
      ALLOWED_ATTACHMENT_EXTENSIONS,
    );
    await this.storage.put('action-attachments', tenantId, filename, file.buffer);

    return {
      path: `/uploads/action-attachments/${tenantId}/${filename}`,
      mimeType: file.mimetype || null,
      size: file.size ?? null,
      originalName: file.originalname || filename,
    };
  }

  @Post('people-group-attachments')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_PEOPLE_GROUP_ATTACHMENT_FILE_SIZE },
      fileFilter: extensionAllowlistFilter(ALLOWED_ATTACHMENT_EXTENSIONS),
    }),
  )
  async uploadPeopleGroupAttachment(
    @UploadedFile() file?: Express.Multer.File,
    @CurrentUser() user?: JwtUser,
  ) {
    if (!file) {
      throw new BadRequestException('Arquivo obrigatorio.');
    }
    const tenantId = this.getTenantId(user);
    assertFileContentMatchesExtension(file, ALLOWED_ATTACHMENT_EXTENSIONS);
    const filename = buildFilename(
      file.originalname,
      ALLOWED_ATTACHMENT_EXTENSIONS,
    );
    await this.storage.put('people-groups', tenantId, filename, file.buffer);

    return {
      path: `/uploads/people-groups/${tenantId}/${filename}`,
      mimeType: file.mimetype || null,
      size: file.size ?? null,
      originalName: file.originalname || filename,
    };
  }

  @Post('referral-attachments')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_REFERRAL_ATTACHMENT_FILE_SIZE },
      fileFilter: extensionAllowlistFilter(ALLOWED_ATTACHMENT_EXTENSIONS),
    }),
  )
  async uploadReferralAttachment(
    @UploadedFile() file?: Express.Multer.File,
    @CurrentUser() user?: JwtUser,
  ) {
    if (!file) {
      throw new BadRequestException('Arquivo obrigatorio.');
    }
    const tenantId = this.getTenantId(user);
    assertFileContentMatchesExtension(file, ALLOWED_ATTACHMENT_EXTENSIONS);
    const filename = buildFilename(
      file.originalname,
      ALLOWED_ATTACHMENT_EXTENSIONS,
    );
    await this.storage.put(
      'referral-attachments',
      tenantId,
      filename,
      file.buffer,
    );

    return {
      path: `/uploads/referral-attachments/${tenantId}/${filename}`,
      mimeType: file.mimetype || null,
      size: file.size ?? null,
      originalName: file.originalname || filename,
    };
  }

  @Post('task-attachments')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_TASK_ATTACHMENT_FILE_SIZE },
      fileFilter: extensionAllowlistFilter(ALLOWED_ATTACHMENT_EXTENSIONS),
    }),
  )
  async uploadTaskAttachment(
    @UploadedFile() file?: Express.Multer.File,
    @CurrentUser() user?: JwtUser,
  ) {
    if (!file) {
      throw new BadRequestException('Arquivo obrigatorio.');
    }
    const tenantId = this.getTenantId(user);
    assertFileContentMatchesExtension(file, ALLOWED_ATTACHMENT_EXTENSIONS);
    const filename = buildFilename(
      file.originalname,
      ALLOWED_ATTACHMENT_EXTENSIONS,
    );
    await this.storage.put('tasks', tenantId, filename, file.buffer);

    return {
      path: `/uploads/tasks/${tenantId}/${filename}`,
      mimeType: file.mimetype || null,
      size: file.size ?? null,
      originalName: file.originalname || filename,
    };
  }

  @Post('tenant-attachments')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_TENANT_ATTACHMENT_FILE_SIZE },
      fileFilter: extensionAllowlistFilter(ALLOWED_ATTACHMENT_EXTENSIONS),
    }),
  )
  async uploadTenantAttachment(
    @UploadedFile() file?: Express.Multer.File,
    @CurrentUser() user?: JwtUser,
  ) {
    if (!file) {
      throw new BadRequestException('Arquivo obrigatorio.');
    }
    const tenantId = this.getTenantId(user);
    assertFileContentMatchesExtension(file, ALLOWED_ATTACHMENT_EXTENSIONS);
    const filename = buildFilename(
      file.originalname,
      ALLOWED_ATTACHMENT_EXTENSIONS,
    );
    await this.storage.put(
      'tenant-attachments',
      tenantId,
      filename,
      file.buffer,
    );

    return {
      path: `/uploads/tenant-attachments/${tenantId}/${filename}`,
      mimeType: file.mimetype || null,
      size: file.size ?? null,
      originalName: file.originalname || filename,
    };
  }
}
