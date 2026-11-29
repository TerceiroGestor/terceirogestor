import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../../core/auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../core/auth/guards/jwt-auth.guard';
import type { JwtUser } from '../../core/auth/strategies/jwt.strategy';
import { Permissions } from '../../core/authorization/permissions.decorator';
import { PermissionsGuard } from '../../core/authorization/permissions.guard';
import { ListPendenciasQueryDto } from './dto/list-pendencias-query.dto';
import { UpdatePendenciaDto } from './dto/update-pendencia.dto';
import { PendenciasService } from './pendencias.service';

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('pendencias')
export class PendenciasController {
  constructor(private readonly service: PendenciasService) {}

  @Get()
  @Permissions('pendencias.read')
  async list(
    @CurrentUser() user: JwtUser,
    @Query() query: ListPendenciasQueryDto,
  ) {
    return this.service.list(user.tenantId, query);
  }

  @Post('scan/age-violations')
  @Permissions('pendencias.create')
  async scanAgeViolations(@CurrentUser() user: JwtUser) {
    return this.service.scanAgeViolations(user.tenantId);
  }

  @Get('assignable-users')
  @Permissions('pendencias.read')
  async listAssignableUsers(@CurrentUser() user: JwtUser) {
    return this.service.listAssignableUsers(user.tenantId);
  }

  @Get(':id')
  @Permissions('pendencias.read')
  async get(
    @CurrentUser() user: JwtUser,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ) {
    return this.service.get(user.tenantId, id);
  }

  @Patch(':id')
  @Permissions('pendencias.update')
  async update(
    @CurrentUser() user: JwtUser,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: UpdatePendenciaDto,
  ) {
    return this.service.update(user.tenantId, id, dto);
  }

  @Delete(':id')
  @Permissions('pendencias.delete')
  async remove(
    @CurrentUser() user: JwtUser,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ) {
    return this.service.delete(user.tenantId, id);
  }
}
