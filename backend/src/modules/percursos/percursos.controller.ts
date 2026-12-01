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
import { CreatePercursoDto } from './dto/create-percurso.dto';
import { ListPercursosQueryDto } from './dto/list-percursos-query.dto';
import { UpdatePercursoDto } from './dto/update-percurso.dto';
import { PercursosService } from './percursos.service';

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('percursos')
export class PercursosController {
  constructor(private readonly service: PercursosService) {}

  @Get()
  @Permissions('percursos.read')
  async list(
    @CurrentUser() user: JwtUser,
    @Query() query: ListPercursosQueryDto,
  ) {
    return this.service.list(user.tenantId, query);
  }

  @Get(':id')
  @Permissions('percursos.read')
  async get(
    @CurrentUser() user: JwtUser,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ) {
    return this.service.get(user.tenantId, id);
  }

  @Post()
  @Permissions('percursos.create')
  async create(@CurrentUser() user: JwtUser, @Body() dto: CreatePercursoDto) {
    return this.service.create(user.tenantId, dto);
  }

  @Patch(':id')
  @Permissions('percursos.update')
  async update(
    @CurrentUser() user: JwtUser,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: UpdatePercursoDto,
  ) {
    return this.service.update(user.tenantId, id, dto);
  }

  @Delete(':id')
  @Permissions('percursos.delete')
  async remove(
    @CurrentUser() user: JwtUser,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ) {
    return this.service.delete(user.tenantId, id);
  }
}
