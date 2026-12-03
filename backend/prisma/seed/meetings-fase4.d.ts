import type { PrismaClient } from '../../src/generated/prisma';
import type { TrilhasFase5Result } from './trilhas-fase5';
export type MeetingsFase4Result = {
    meetings: number;
    attendances: number;
    teamParticipations: number;
    salas: number;
};
export declare function seedMeetingsFase4(prisma: PrismaClient, tenantId: string, trilhas: TrilhasFase5Result): Promise<MeetingsFase4Result>;
