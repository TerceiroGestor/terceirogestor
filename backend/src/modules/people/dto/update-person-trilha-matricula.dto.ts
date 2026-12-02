import { IsEnum } from 'class-validator';
import { EnrollmentStatus } from '../../../generated/prisma';

export class UpdatePersonTrilhaMatriculaDto {
  @IsEnum(EnrollmentStatus)
  status!: EnrollmentStatus;
}
