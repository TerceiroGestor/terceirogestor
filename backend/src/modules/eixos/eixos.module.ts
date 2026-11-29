import { Module } from '@nestjs/common';
import { PrismaModule } from '../../core/prisma/prisma.module';
import { EixosController } from './eixos.controller';
import { EixosService } from './eixos.service';

@Module({
  imports: [PrismaModule],
  controllers: [EixosController],
  providers: [EixosService],
})
export class EixosModule {}
