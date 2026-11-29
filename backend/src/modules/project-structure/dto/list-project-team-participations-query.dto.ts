import { IsOptional, IsUUID } from 'class-validator';

export class ListProjectTeamParticipationsQueryDto {
  @IsOptional()
  @IsUUID('4')
  peopleGroupId?: string;
}
