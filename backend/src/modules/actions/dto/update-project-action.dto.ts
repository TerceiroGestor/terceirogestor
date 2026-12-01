import {
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ActionStatus } from '../../../generated/prisma';

export class UpdateProjectActionDto {
  @IsOptional()
  @IsUUID('4')
  actionTypeId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string | null;

  @IsOptional()
  @IsString()
  pedagogicalPlanHtml?: string | null;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @IsOptional()
  @IsString()
  internalNotes?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  completionPercent?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(130)
  ageMin?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(130)
  ageMax?: number | null;

  @IsOptional()
  @IsEnum(ActionStatus)
  status?: ActionStatus;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  peopleGroupIds?: string[];

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  percursoIds?: string[];

  @IsOptional()
  @IsUUID('4')
  targetEnrollmentId?: string | null;

  @IsOptional()
  @IsUUID('4')
  goalId?: string | null;

  @IsOptional()
  @IsUUID('4')
  etapaId?: string | null;

  @IsOptional()
  @IsString()
  plannedStartAt?: string | null;

  @IsOptional()
  @IsString()
  plannedEndAt?: string | null;

  @IsOptional()
  @IsString()
  executedStartAt?: string | null;

  @IsOptional()
  @IsString()
  executedEndAt?: string | null;
}
