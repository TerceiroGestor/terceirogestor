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
import { CreateSalaDto } from './dto/create-sala.dto';
import { ListSalaOccupancyQueryDto } from './dto/list-sala-occupancy-query.dto';
import { ListSalasQueryDto } from './dto/list-salas-query.dto';
import { UpdateSalaDto } from './dto/update-sala.dto';
import { SalasService } from './salas.service';

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('salas')
export class SalasController {
  constructor(private readonly service: SalasService) {}

  @Get()
  @Permissions('salas.read')
  async list(@CurrentUser() user: JwtUser, @Query() query: ListSalasQueryDto) {
    return this.service.list(user.tenantId, query);
  }

  @Get(':id')
  @Permissions('salas.read')
  async get(
    @CurrentUser() user: JwtUser,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ) {
    return this.service.get(user.tenantId, id);
  }

  @Get(':id/occupancy')
  @Permissions('salas.read')
  async listOccupancy(
    @CurrentUser() user: JwtUser,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Query() query: ListSalaOccupancyQueryDto,
  ) {
    return this.service.listOccupancy(user.tenantId, id, query);
  }

  @Post()
  @Permissions('salas.create')
  async create(@CurrentUser() user: JwtUser, @Body() dto: CreateSalaDto) {
    return this.service.create(user.tenantId, dto);
  }

  @Patch(':id')
  @Permissions('salas.update')
  async update(
    @CurrentUser() user: JwtUser,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: UpdateSalaDto,
  ) {
    return this.service.update(user.tenantId, id, dto);
  }

  @Delete(':id')
  @Permissions('salas.delete')
  async remove(
    @CurrentUser() user: JwtUser,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ) {
    return this.service.delete(user.tenantId, id);
  }
}
