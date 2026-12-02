import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { ActionPeopleParticipationRole } from '../../../generated/prisma';
import { WEEK_DAYS } from '../action-occurrence-schedule';

const TIME_OF_DAY_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

/**
 * "Responsáveis" na criação do Encontro (revisão da estrutura de
 * Projetos, 2026-11-24) - evita um passo extra depois pra adicionar quem
 * vai conduzir o Encontro (`MeetingTeamParticipation`).
 */
export class MeetingTeamParticipantInputDto {
  @IsUUID('4')
  personId!: string;

  @IsOptional()
  @IsEnum(ActionPeopleParticipationRole)
  role?: ActionPeopleParticipationRole;
}

export class CreateActionOccurrenceDto {
  @IsOptional()
  @IsString()
  @MaxLength(160)
  title?: string | null;

  @IsString()
  scheduledDate!: string;

  @Matches(TIME_OF_DAY_PATTERN, {
    message: 'startTime deve estar no formato HH:mm',
  })
  startTime!: string;

  @IsOptional()
  @Matches(TIME_OF_DAY_PATTERN, {
    message: 'endTime deve estar no formato HH:mm',
  })
  endTime?: string | null;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  peopleGroupIds?: string[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MeetingTeamParticipantInputDto)
  teamParticipants?: MeetingTeamParticipantInputDto[];

  @IsOptional()
  @IsUUID('4')
  percursoId?: string | null;

  @IsOptional()
  @IsUUID('4')
  salaId?: string | null;

  /// Fase 11 (sub-entrega 2, J2-06): Encontro avulso fora de serie.
  @IsOptional()
  @IsBoolean()
  isExtraordinary?: boolean;

  @IsOptional()
  @IsString()
  notes?: string | null;

  @IsOptional()
  @IsString()
  planHtml?: string | null;

  @IsOptional()
  @IsString()
  executedHtml?: string | null;

  @IsOptional()
  @IsString()
  conclusionHtml?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @IsString({ each: true })
  @MaxLength(500, { each: true })
  photoPaths?: string[];
}

export class PreviewActionOccurrencesDto {
  @IsString()
  startDate!: string;

  @IsString()
  endDate!: string;

  @IsArray()
  @ArrayMinSize(1)
  @IsIn(WEEK_DAYS, { each: true })
  daysOfWeek!: (typeof WEEK_DAYS)[number][];

  /// Fase 11 (sub-entrega 1): precisa do horario (e opcionalmente Sala/
  /// facilitador) pra calcular conflito por data na mesma chamada que
  /// gera a previa - sem isso nao ha o que comparar.
  @Matches(TIME_OF_DAY_PATTERN, {
    message: 'startTime deve estar no formato HH:mm',
  })
  startTime!: string;

  @IsOptional()
  @Matches(TIME_OF_DAY_PATTERN, {
    message: 'endTime deve estar no formato HH:mm',
  })
  endTime?: string | null;

  @IsOptional()
  @IsUUID('4')
  salaId?: string | null;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MeetingTeamParticipantInputDto)
  teamParticipants?: MeetingTeamParticipantInputDto[];
}

export class BulkCreateActionOccurrencesDto {
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  peopleGroupIds?: string[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MeetingTeamParticipantInputDto)
  teamParticipants?: MeetingTeamParticipantInputDto[];

  @IsOptional()
  @IsUUID('4')
  percursoId?: string | null;

  @IsOptional()
  @IsUUID('4')
  salaId?: string | null;

  @IsString()
  startDate!: string;

  @IsString()
  endDate!: string;

  @IsArray()
  @ArrayMinSize(1)
  @IsIn(WEEK_DAYS, { each: true })
  daysOfWeek!: (typeof WEEK_DAYS)[number][];

  @Matches(TIME_OF_DAY_PATTERN, {
    message: 'startTime deve estar no formato HH:mm',
  })
  startTime!: string;

  @IsOptional()
  @Matches(TIME_OF_DAY_PATTERN, {
    message: 'endTime deve estar no formato HH:mm',
  })
  endTime?: string | null;

  @IsOptional()
  @IsString()
  notes?: string | null;

  @IsOptional()
  @IsString()
  planHtml?: string | null;

  @IsOptional()
  @IsString()
  executedHtml?: string | null;

  @IsOptional()
  @IsString()
  conclusionHtml?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @IsString({ each: true })
  @MaxLength(500, { each: true })
  photoPaths?: string[];

  /** Datas (feriados/pontos facultativos) removidas no preview, excluidas da geracao. */
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  excludedDates?: string[];
}

/**
 * Fase 11 (sub-entrega 2, J2-03): prevê o impacto de mudar horario/
 * sala dos Encontros futuros de uma serie - mantem a scheduledDate de
 * cada um, so troca a hora (e opcionalmente a Sala). Mesmo par
 * preview/confirmar da sub-entrega 1, so que pra Encontros que ja
 * existem em vez de datas novas.
 */
export class PreviewActionOccurrenceBatchUpdateDto {
  @IsOptional()
  @IsString()
  fromDate?: string;

  @Matches(TIME_OF_DAY_PATTERN, {
    message: 'startTime deve estar no formato HH:mm',
  })
  startTime!: string;

  @IsOptional()
  @Matches(TIME_OF_DAY_PATTERN, {
    message: 'endTime deve estar no formato HH:mm',
  })
  endTime?: string | null;

  @IsOptional()
  @IsUUID('4')
  salaId?: string | null;
}
