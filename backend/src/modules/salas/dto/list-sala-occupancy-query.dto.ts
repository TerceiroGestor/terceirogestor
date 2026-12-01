import { IsOptional, IsString } from 'class-validator';

export class ListSalaOccupancyQueryDto {
  @IsOptional()
  @IsString()
  from?: string;

  @IsOptional()
  @IsString()
  to?: string;
}
