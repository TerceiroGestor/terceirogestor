import { IsEnum } from 'class-validator';
import { ActionPeopleParticipationRole } from '../../../generated/prisma';

export class UpdateProjectTeamParticipationDto {
  @IsEnum(ActionPeopleParticipationRole)
  role!: ActionPeopleParticipationRole;
}
