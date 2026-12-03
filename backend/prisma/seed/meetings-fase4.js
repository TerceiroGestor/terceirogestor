"use strict";
// Fase 4 do seed de homologacao (Encontros) - ver PLAN.md. Ultima fase
// do seed grande pedido pelo usuario (1 Pessoas, 2 Atendimentos/
// Ocorrencias, 3 Programas/Projetos/Atividades, 4 Encontros).
//
// Diferente das fases anteriores, NAO recebe o `PeopleFase1Result` -
// consulta direto o que a Fase 3 ja gravou no banco (Activity,
// ProjectEnrollment, ProjectActionPeopleParticipation), o mesmo dado que
// o app real leria. So recebe o `TrilhasFase5Result` (trilhas-fase5.ts,
// roda antes desta) - a nota-base por pessoa, pra gerar `qualityScore`
// coerente com quem acaba alcancando Nivel/Conquista.
//
// Gera Encontro (`Meeting`, tabela `ActionOccurrence`) pras Atividades
// que "ja aconteceram" (status EXECUTED, e uma fatia das INACTIVE que
// chegaram a comecar antes de serem descontinuadas) - e tambem, desde o
// redesenho do seed (pedido do usuario: "encontros de 2025 e 2026",
// passado E futuro), pras Atividades PLANNED: 1 serie curta de Encontro
// SCHEDULED no futuro, a partir de `plannedStartAt`.
//
// Frequencia por tipo de Atividade (`ActivityType.name`, catalogo fixo
// da Fase 3): os tipos "regulares" (turma/oficina continua) geram
// Encontros semanais no periodo executado; os tipos "evento" geram 1-3
// Encontros; os tipos ENROLLMENT (visita/acompanhamento individual) e um
// unico Encontro. `MeetingAttendance`: todo Encontro nao cancelado recebe
// presenca pra cada matricula PUBLICO_ATENDIDO do projeto ainda valida
// naquela data (mesmo escopo que `upsertProjectActionAttendances`
// valida - matriculas do projeto, nao so da atividade); quando o
// Encontro tem `percursoId` (Oficina de Ciclo, vinculo gravado pela Fase
// 5) e a presenca e PRESENT, grava tambem `qualityScore`.
// `MeetingTeamParticipation`: reaproveita a equipe ja escolhida na Fase 3
// pra aquela Atividade (`ProjectActionPeopleParticipation`) - os dois
// vinculos "em cascata" que o service cria ao adicionar equipe a um
// Encontro (`ensurePersonOnActivityTeam`/`ensurePersonOnProjectTeam`) ja
// existem desde a Fase 3, entao so falta o `MeetingTeamParticipation` em
// si.
Object.defineProperty(exports, "__esModule", { value: true });
exports.seedMeetingsFase4 = seedMeetingsFase4;
const faker_helpers_1 = require("./faker-helpers");
const NOW = new Date();
const SALA_NAMES = [
    'Sala Multiuso 1',
    'Sala Multiuso 2',
    'Sala de Artes',
    'Quadra Coberta',
    'Sala de Informatica',
    'Auditorio',
];
const RECURRING_TYPE_NAMES = new Set([
    'Atividade de Projeto',
    'Oficina Tematica',
    'Atendimento em Grupo',
    'Aula/Turma Regular',
]);
const SINGLE_OCCURRENCE_TYPE_NAMES = new Set([
    'Visita Domiciliar',
    'Acompanhamento Individual',
]);
function occurrenceKindFor(activityTypeName) {
    if (RECURRING_TYPE_NAMES.has(activityTypeName))
        return 'RECURRING';
    if (SINGLE_OCCURRENCE_TYPE_NAMES.has(activityTypeName))
        return 'SINGLE';
    return 'FEW';
}
function addDays(date, days) {
    return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}
/** Mesmo formato de `buildDefaultMeetingTitle` em actions.service.ts. */
function defaultMeetingTitle(scheduledDate) {
    const day = String(scheduledDate.getUTCDate()).padStart(2, '0');
    const month = String(scheduledDate.getUTCMonth() + 1).padStart(2, '0');
    const year = scheduledDate.getUTCFullYear();
    return `Encontro - ${day}/${month}/${year}`;
}
function weeklyDates(start, end) {
    const dates = [];
    let current = start;
    // Cap de seguranca (nunca atingido no cenario real: ate 90 dias de
    // janela executada / 7 = ~13 datas) - evita loop infinito se as datas
    // de entrada vierem invertidas por algum motivo.
    while (current.getTime() <= end.getTime() && dates.length < 60) {
        dates.push(current);
        current = addDays(current, 7);
    }
    return dates;
}
function fewDatesBetween(start, end, count) {
    if (end.getTime() <= start.getTime())
        return [start];
    const dates = Array.from({ length: count }, () => faker_helpers_1.faker.date.between({ from: start, to: end }));
    dates.sort((a, b) => a.getTime() - b.getTime());
    return dates;
}
/** Mesmo helper duplicado nas fases anteriores - cada arquivo fica independente. */
async function insertInChunks(items, chunkSize, insert) {
    for (let i = 0; i < items.length; i += chunkSize) {
        await insert(items.slice(i, i + chunkSize));
    }
}
function pickMeetingStatus(scheduledDate) {
    if (scheduledDate.getTime() > NOW.getTime())
        return 'SCHEDULED';
    return (0, faker_helpers_1.pickWeighted)([
        { value: 'DONE', weight: 90 },
        { value: 'CANCELED', weight: 10 },
    ]);
}
function pickAttendanceStatus() {
    return (0, faker_helpers_1.pickWeighted)([
        { value: 'PRESENT', weight: 80 },
        { value: 'ABSENT', weight: 15 },
        { value: 'EXCUSED', weight: 5 },
    ]);
}
async function seedMeetingsFase4(prisma, tenantId, trilhas) {
    // --- Sala (Fase 10, plano Oficinas/Percursos) - sem dependencia de
    // Projeto/Atividade, so precisa existir antes dos Encontros pra poder
    // ser referenciada.
    const salaRows = SALA_NAMES.map((name) => ({ id: (0, faker_helpers_1.newId)(), name }));
    await prisma.sala.createMany({
        data: salaRows.map((s) => ({
            id: s.id,
            tenantId,
            name: s.name,
            capacity: faker_helpers_1.faker.number.int({ min: 15, max: 40 }),
        })),
    });
    const activities = await prisma.activity.findMany({
        where: { tenantId, status: { in: ['EXECUTED', 'COMPLETED', 'INACTIVE', 'PLANNED'] } },
        select: {
            id: true,
            projectId: true,
            status: true,
            executedStartAt: true,
            executedEndAt: true,
            plannedStartAt: true,
            actionType: { select: { name: true } },
        },
    });
    // OficinaPercurso ja gravado pela Fase 5 (trilhas-fase5.ts, roda antes
    // desta) - so essas Atividades podem ter `Meeting.percursoId`
    // (`ensurePercursoBelongsToAction`, actions.service.ts).
    const oficinaPercursoLinks = await prisma.oficinaPercurso.findMany({
        where: { tenantId },
        select: { actionId: true, percursoId: true },
    });
    const percursoIdsByActivity = new Map();
    for (const link of oficinaPercursoLinks) {
        const list = percursoIdsByActivity.get(link.actionId) ?? [];
        list.push(link.percursoId);
        percursoIdsByActivity.set(link.actionId, list);
    }
    const enrollments = await prisma.projectEnrollment.findMany({
        where: { tenantId, role: 'PUBLICO_ATENDIDO' },
        select: { id: true, projectId: true, personId: true, startsAt: true, endsAt: true },
    });
    const enrollmentsByProject = new Map();
    for (const enrollment of enrollments) {
        const list = enrollmentsByProject.get(enrollment.projectId) ?? [];
        list.push(enrollment);
        enrollmentsByProject.set(enrollment.projectId, list);
    }
    const teamParticipations = await prisma.projectActionPeopleParticipation.findMany({
        where: { tenantId },
        select: { actionId: true, personId: true, role: true },
    });
    const teamByActivity = new Map();
    for (const participation of teamParticipations) {
        const list = teamByActivity.get(participation.actionId) ?? [];
        list.push(participation);
        teamByActivity.set(participation.actionId, list);
    }
    const meetingPlans = [];
    const salaUsageByDate = new Map(); // dateKey -> salaIds ja usados naquele dia
    for (const activity of activities) {
        const isPlanned = activity.status === 'PLANNED';
        let start;
        let cappedEnd;
        if (isPlanned) {
            // Atividade planejada (projeto ja ACTIVE, atividade ainda nao
            // comecou) - gera Encontro(s) futuro(s) SCHEDULED. Sem isso, nenhum
            // Encontro futuro de verdade existia (so passado) - "Criar
            // encontros de 2025 e 2026" pede os dois lados da janela.
            start = activity.plannedStartAt;
            if (!start)
                continue;
            cappedEnd = addDays(start, 21);
        }
        else {
            // Janela "real" da atividade: COMPLETED sempre tem executedStartAt/
            // executedEndAt fechados (ver Fase 3); EXECUTED ("Em Execucao") tem
            // executedStartAt mas executedEndAt nulo - janela aberta, gera
            // Encontro ate "agora" (ver `end` abaixo); INACTIVE so gera Encontro
            // quando chegou a comecar antes de ser descontinuada (executedStartAt
            // preenchido) - sem isso, nao houve nenhum Encontro de verdade.
            if (activity.status === 'INACTIVE' && !activity.executedStartAt)
                continue;
            start = activity.executedStartAt ?? activity.plannedStartAt;
            if (!start)
                continue;
            // Rede de seguranca: uma atividade "ja aconteceu" nunca deveria ter
            // data no futuro - se acontecer (ex.: dado antigo gerado antes da
            // correcao de 2026-11-24 em pickActivityStatus), pula em vez de gerar
            // um Encontro inconsistente (status aconteceu no passado, data no
            // futuro).
            if (start.getTime() > NOW.getTime())
                continue;
            const end = activity.executedEndAt ?? (activity.status === 'INACTIVE' ? start : NOW);
            cappedEnd = end.getTime() > NOW.getTime() ? NOW : end;
        }
        let dates;
        let recurrenceBatchId = null;
        let kind;
        if (!isPlanned && activity.status === 'INACTIVE') {
            // Descontinuada logo no inicio - no maximo 1-2 encontros, pouco
            // importa o tipo da atividade.
            kind = 'FEW';
            dates = fewDatesBetween(start, cappedEnd, faker_helpers_1.faker.number.int({ min: 1, max: 2 }));
        }
        else {
            kind = occurrenceKindFor(activity.actionType.name);
            if (kind === 'RECURRING') {
                dates = weeklyDates(start, cappedEnd);
                if (isPlanned)
                    dates = dates.slice(0, 4); // serie futura - so as proximas datas, nao 60 de uma vez
                if (dates.length > 1)
                    recurrenceBatchId = (0, faker_helpers_1.newId)();
            }
            else if (kind === 'SINGLE') {
                dates = [start];
            }
            else {
                dates = fewDatesBetween(start, cappedEnd, faker_helpers_1.faker.number.int({ min: 1, max: 3 }));
            }
        }
        const percursoIds = percursoIdsByActivity.get(activity.id) ?? [];
        for (const scheduledDate of dates) {
            const status = pickMeetingStatus(scheduledDate);
            // isExtraordinary so faz sentido pra Encontro avulso/singular, nunca
            // numa serie gerada em lote (ver schema.prisma, campo
            // `Meeting.isExtraordinary`) - exclui RECURRING.
            const isExtraordinary = kind !== 'RECURRING' && (0, faker_helpers_1.chance)(0.08);
            const percursoId = status === 'DONE' && percursoIds.length > 0 && (0, faker_helpers_1.chance)(0.7) ? (0, faker_helpers_1.pick)(percursoIds) : null;
            const id = (0, faker_helpers_1.newId)();
            let salaId = null;
            if ((0, faker_helpers_1.chance)(0.4)) {
                const dateKey = scheduledDate.toISOString().slice(0, 10);
                const usedToday = salaUsageByDate.get(dateKey) ?? new Set();
                const freeSala = salaRows.find((s) => !usedToday.has(s.id));
                if (freeSala) {
                    salaId = freeSala.id;
                    usedToday.add(freeSala.id);
                    salaUsageByDate.set(dateKey, usedToday);
                }
            }
            meetingPlans.push({
                id,
                activityId: activity.id,
                projectId: activity.projectId,
                scheduledDate,
                status,
                title: (0, faker_helpers_1.chance)(0.85) ? defaultMeetingTitle(scheduledDate) : `Encontro - ${activity.actionType.name}`,
                recurrenceBatchId,
                percursoId,
                isExtraordinary,
                salaId,
            });
        }
    }
    await insertInChunks(meetingPlans, 500, (chunk) => prisma.meeting.createMany({
        data: chunk.map((m) => ({
            id: m.id,
            tenantId,
            actionId: m.activityId,
            title: m.title,
            scheduledDate: m.scheduledDate,
            startTime: new Date(Date.UTC(m.scheduledDate.getUTCFullYear(), m.scheduledDate.getUTCMonth(), m.scheduledDate.getUTCDate(), 9, 0)),
            endTime: new Date(Date.UTC(m.scheduledDate.getUTCFullYear(), m.scheduledDate.getUTCMonth(), m.scheduledDate.getUTCDate(), 11, 0)),
            status: m.status,
            notes: null,
            executedHtml: m.status === 'DONE' ? '<p>Encontro realizado conforme planejado.</p>' : null,
            recurrenceBatchId: m.recurrenceBatchId,
            percursoId: m.percursoId,
            salaId: m.salaId,
            isExtraordinary: m.isExtraordinary,
        })),
    }));
    // --- MeetingAttendance ---------------------------------------------------
    // So pros Encontros nao cancelados - um Encontro CANCELED nunca teve
    // presenca registrada de verdade.
    const attendanceRows = [];
    for (const meeting of meetingPlans) {
        if (meeting.status !== 'DONE')
            continue;
        const projectEnrollments = enrollmentsByProject.get(meeting.projectId) ?? [];
        for (const enrollment of projectEnrollments) {
            if (enrollment.startsAt.getTime() > meeting.scheduledDate.getTime())
                continue;
            if (enrollment.endsAt && enrollment.endsAt.getTime() < meeting.scheduledDate.getTime())
                continue;
            const status = pickAttendanceStatus();
            // qualityScore: so quando o Encontro tem Percurso (trilhas-fase5.ts
            // ja validou o vinculo OficinaPercurso) e a pessoa esteve presente -
            // alimenta `computeTrilhaProgress` (Fase 14), que concede Conquista
            // (Fase 15) on-read na primeira vez que a Trilha for aberta.
            const baseline = trilhas.qualityBaselineByPersonId.get(enrollment.personId);
            const qualityScore = meeting.percursoId && status === 'PRESENT' && baseline !== undefined
                ? Math.min(10, Math.max(1, baseline + faker_helpers_1.faker.number.int({ min: -1, max: 1 })))
                : null;
            attendanceRows.push({
                id: (0, faker_helpers_1.newId)(),
                tenantId,
                actionId: meeting.activityId,
                occurrenceId: meeting.id,
                enrollmentId: enrollment.id,
                status,
                isHighlight: (0, faker_helpers_1.chance)(0.03),
                qualityScore,
            });
        }
    }
    await insertInChunks(attendanceRows, 500, (chunk) => prisma.meetingAttendance.createMany({ data: chunk }));
    // --- MeetingTeamParticipation ---------------------------------------------
    // Reaproveita a equipe ja escolhida na Fase 3 pra essa Atividade - os
    // vinculos em cascata (ProjectActionPeopleParticipation/
    // ProjectTeamParticipation) ja existem, so falta o registro por Encontro.
    const teamRows = [];
    for (const meeting of meetingPlans) {
        const pool = teamByActivity.get(meeting.activityId) ?? [];
        if (pool.length === 0)
            continue;
        const picks = faker_helpers_1.faker.helpers.arrayElements(pool, Math.min(pool.length, faker_helpers_1.faker.number.int({ min: 1, max: 2 })));
        for (const member of picks) {
            teamRows.push({
                id: (0, faker_helpers_1.newId)(),
                tenantId,
                meetingId: meeting.id,
                personId: member.personId,
                role: member.role,
            });
        }
    }
    await insertInChunks(teamRows, 500, (chunk) => prisma.meetingTeamParticipation.createMany({ data: chunk }));
    return {
        meetings: meetingPlans.length,
        attendances: attendanceRows.length,
        teamParticipations: teamRows.length,
        salas: salaRows.length,
    };
}
//# sourceMappingURL=meetings-fase4.js.map