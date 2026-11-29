import { IsOptional, IsString } from 'class-validator';

export class CreateEtapaDto {
  @IsString()
  name: string;

  @IsOptional()
  @IsString()
  startsAt?: string | null;

  @IsOptional()
  @IsString()
  endsAt?: string | null;
}
