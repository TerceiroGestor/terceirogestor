import { IsOptional, IsString } from 'class-validator';

export class ListProjectPercursoProgressQueryDto {
  @IsOptional()
  @IsString()
  from?: string;

  @IsOptional()
  @IsString()
  to?: string;
}
