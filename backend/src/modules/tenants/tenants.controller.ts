import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../core/auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../core/auth/decorators/current-user.decorator';
import type { JwtUser } from '../../core/auth/strategies/jwt.strategy';
import { Permissions } from '../../core/authorization/permissions.decorator';
import { PermissionsGuard } from '../../core/authorization/permissions.guard';
import { TenantsService } from './tenants.service';
import { CreateTenantAttachmentDto } from './dto/create-tenant-attachment.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';

@Controller('tenants')
export class TenantsController {
  constructor(private readonly tenantsService: TenantsService) {}

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async getCurrentTenant(@CurrentUser() user: JwtUser) {
    return this.tenantsService.getTenant(user.tenantId);
  }

  @Get('slug/:slug')
  async getTenantBySlug(@Param('slug') slug: string) {
    return this.tenantsService.getTenantBySlug(slug);
  }

  @Patch('me')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('tenants.update')
  async updateCurrentTenant(
    @CurrentUser() user: JwtUser,
    @Body() dto: UpdateTenantDto,
  ) {
    return this.tenantsService.updateTenant(user.tenantId, dto);
  }

  @Post('me/attachments')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('tenants.update')
  async addAttachment(
    @CurrentUser() user: JwtUser,
    @Body() dto: CreateTenantAttachmentDto,
  ) {
    return this.tenantsService.addAttachment(user.tenantId, user.userId, dto);
  }

  @Delete('me/attachments/:attachmentId')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('tenants.update')
  async deleteAttachment(
    @CurrentUser() user: JwtUser,
    @Param('attachmentId', new ParseUUIDPipe({ version: '4' }))
    attachmentId: string,
  ) {
    return this.tenantsService.deleteAttachment(user.tenantId, attachmentId);
  }
}
