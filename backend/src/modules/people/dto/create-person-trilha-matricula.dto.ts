import { IsUUID } from 'class-validator';

export class CreatePersonTrilhaMatriculaDto {
  @IsUUID('4')
  eixoId!: string;
}
