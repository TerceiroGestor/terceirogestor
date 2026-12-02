import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { OccurrenceStatus } from '../../../generated/prisma';

const TIME_OF_DAY_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export class UpdateActionOccurrenceDto {
  @IsOptional()
  @IsString()
  @MaxLength(160)
  title?: string | null;

  @IsOptional()
  @IsString()
  scheduledDate?: string;

  @IsOptional()
  @Matches(TIME_OF_DAY_PATTERN, {
    message: 'startTime deve estar no formato HH:mm',
  })
  startTime?: string;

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
  @IsEnum(OccurrenceStatus)
  status?: OccurrenceStatus;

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
  photoPaths?: string[] | null;
}

const TIME_OF_DAY_PATTERN_BATCH = /^([01]\d|2[0-3]):([0-5]\d)$/;

/**
 * Fase 11 (sub-entrega 2): 2 operacoes distintas no mesmo DTO -
 * `status` (uso original, ex. "Cancelar a partir desta data": so
 * muda status em lote, sem checar conflito/registro) OU `startTime`
 * (novo, "editar serie": muda horario/sala dos elegiveis, pulando
 * quem ja tem registro ou conflito). O service rejeita se vierem os
 * dois juntos ou nenhum dos dois - nao faz sentido cancelar e mudar
 * horario na mesma chamada (mesma logica de "duas acoes separadas"
 * ja decidida pro fluxo cancelar+recriar).
 */
export class UpdateActionOccurrenceBatchDto {
  @IsOptional()
  @IsEnum(OccurrenceStatus)
  status?: OccurrenceStatus;

  @IsOptional()
  @IsString()
  fromDate?: string;

  @IsOptional()
  @Matches(TIME_OF_DAY_PATTERN_BATCH, {
    message: 'startTime deve estar no formato HH:mm',
  })
  startTime?: string;

  @IsOptional()
  @Matches(TIME_OF_DAY_PATTERN_BATCH, {
    message: 'endTime deve estar no formato HH:mm',
  })
  endTime?: string | null;

  @IsOptional()
  @IsUUID('4')
  salaId?: string | null;
}
