import { Module } from '@nestjs/common';
import { PrismaModule } from '../../core/prisma/prisma.module';
import { PercursosController } from './percursos.controller';
import { PercursosService } from './percursos.service';

@Module({
  imports: [PrismaModule],
  controllers: [PercursosController],
  providers: [PercursosService],
})
export class PercursosModule {}
