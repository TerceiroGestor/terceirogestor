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
import { CreateNivelDto } from './dto/create-nivel.dto';
import { CreateRequisitoDto } from './dto/create-requisito.dto';
import { ListNiveisQueryDto } from './dto/list-niveis-query.dto';
import { UpdateNivelDto } from './dto/update-nivel.dto';
import { TrilhasService } from './trilhas.service';

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('trilhas')
export class TrilhasController {
  constructor(private readonly service: TrilhasService) {}

  @Get()
  @Permissions('trilhas.read')
  async list(@CurrentUser() user: JwtUser, @Query() query: ListNiveisQueryDto) {
    return this.service.list(user.tenantId, query);
  }

  @Get(':id')
  @Permissions('trilhas.read')
  async get(
    @CurrentUser() user: JwtUser,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ) {
    return this.service.get(user.tenantId, id);
  }

  @Post()
  @Permissions('trilhas.create')
  async create(@CurrentUser() user: JwtUser, @Body() dto: CreateNivelDto) {
    return this.service.create(user.tenantId, dto);
  }

  @Patch(':id')
  @Permissions('trilhas.update')
  async update(
    @CurrentUser() user: JwtUser,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: UpdateNivelDto,
  ) {
    return this.service.update(user.tenantId, id, dto);
  }

  @Delete(':id')
  @Permissions('trilhas.delete')
  async remove(
    @CurrentUser() user: JwtUser,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ) {
    return this.service.delete(user.tenantId, id);
  }

  @Get(':id/requisitos')
  @Permissions('trilhas.read')
  async listRequisitos(
    @CurrentUser() user: JwtUser,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ) {
    return this.service.listRequisitos(user.tenantId, id);
  }

  @Post(':id/requisitos')
  @Permissions('trilhas.update')
  async createRequisito(
    @CurrentUser() user: JwtUser,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: CreateRequisitoDto,
  ) {
    return this.service.createRequisito(user.tenantId, id, dto);
  }

  @Delete(':id/requisitos/:requisitoId')
  @Permissions('trilhas.update')
  async removeRequisito(
    @CurrentUser() user: JwtUser,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Param('requisitoId', new ParseUUIDPipe({ version: '4' }))
    requisitoId: string,
  ) {
    return this.service.removeRequisito(user.tenantId, id, requisitoId);
  }
}
