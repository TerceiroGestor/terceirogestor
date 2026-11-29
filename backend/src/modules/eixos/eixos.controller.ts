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
import { CreateEixoDto } from './dto/create-eixo.dto';
import { ListEixosQueryDto } from './dto/list-eixos-query.dto';
import { UpdateEixoDto } from './dto/update-eixo.dto';
import { EixosService } from './eixos.service';

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('eixos')
export class EixosController {
  constructor(private readonly service: EixosService) {}

  @Get()
  @Permissions('eixos.read')
  async list(@CurrentUser() user: JwtUser, @Query() query: ListEixosQueryDto) {
    return this.service.list(user.tenantId, query);
  }

  @Get(':id')
  @Permissions('eixos.read')
  async get(
    @CurrentUser() user: JwtUser,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ) {
    return this.service.get(user.tenantId, id);
  }

  @Post()
  @Permissions('eixos.create')
  async create(@CurrentUser() user: JwtUser, @Body() dto: CreateEixoDto) {
    return this.service.create(user.tenantId, dto);
  }

  @Patch(':id')
  @Permissions('eixos.update')
  async update(
    @CurrentUser() user: JwtUser,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: UpdateEixoDto,
  ) {
    return this.service.update(user.tenantId, id, dto);
  }

  @Delete(':id')
  @Permissions('eixos.delete')
  async remove(
    @CurrentUser() user: JwtUser,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ) {
    return this.service.delete(user.tenantId, id);
  }
}
