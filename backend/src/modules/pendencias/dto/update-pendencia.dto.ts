import { IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';
import { PendenciaStatus } from '../../../generated/prisma';

export class UpdatePendenciaDto {
  @IsOptional()
  @IsEnum(PendenciaStatus)
  status?: PendenciaStatus;

  @IsOptional()
  @IsUUID('4')
  assignedToUserId?: string | null;

  @IsOptional()
  @IsString()
  resolutionNotes?: string | null;
}
