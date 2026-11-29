import { Module } from '@nestjs/common';
import { PrismaModule } from '../../core/prisma/prisma.module';
import { PendenciasModule } from '../pendencias/pendencias.module';
import { CasesController } from './cases.controller';
import { CasesService } from './cases.service';

@Module({
  imports: [PrismaModule, PendenciasModule],
  controllers: [CasesController],
  providers: [CasesService],
})
export class CasesModule {}
