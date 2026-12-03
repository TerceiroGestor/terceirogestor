import type { PrismaClient } from '../../src/generated/prisma';
import type { PeopleFase1Result } from './people-fase1';
import type { ProgramsProjectsActivitiesFase3Result } from './programs-projects-activities-fase3';
export type TrilhasFase5Result = {
    eixos: number;
    percursos: number;
    niveis: number;
    requisitos: number;
    matriculas: number;
    cicloPercursoIds: string[];
    qualityBaselineByPersonId: Map<string, number>;
};
export declare function seedTrilhasFase5(prisma: PrismaClient, tenantId: string, people: PeopleFase1Result, fase3: ProgramsProjectsActivitiesFase3Result): Promise<TrilhasFase5Result>;
