import { IsInt, IsUUID, Max, Min } from 'class-validator';

export class CreateRequisitoDto {
  @IsUUID('4')
  percursoId!: string;

  @IsInt()
  @Min(1)
  @Max(5)
  minAverageScore!: number;
}
