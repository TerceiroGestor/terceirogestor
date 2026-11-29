import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateEixoDto {
  @IsString()
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
