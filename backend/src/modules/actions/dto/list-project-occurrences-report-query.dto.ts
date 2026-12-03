import { Transform } from 'class-transformer';
import {
  IsBooleanString,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class ListProjectOccurrencesReportQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  q?: string;

  @IsOptional()
  @IsString()
  from?: string;

  @IsOptional()
  @IsString()
  to?: string;

  @IsOptional()
  @IsUUID('4')
  actionId?: string;

  @IsOptional()
  @IsUUID('4')
  facilitadorPersonId?: string;

  @IsOptional()
  @IsBooleanString()
  isExtraordinary?: string;

  @IsOptional()
  @Transform(({ value }) => (value !== undefined ? Number(value) : undefined))
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Transform(({ value }) => (value !== undefined ? Number(value) : undefined))
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;

  get isExtraordinaryValue(): boolean | undefined {
    if (this.isExtraordinary === undefined) return undefined;
    return this.isExtraordinary === 'true';
  }
}
