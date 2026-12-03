"use strict";
// Fase 5 do seed de homologacao (Trilhas/Niveis/Requisitos/Matricula) -
// ver PLAN.md. Numero "5" segue o plano de Oficinas/Percursos, nao a
// ordem de execucao (mesmo caso de fase2 rodar antes de fase3 hoje) -
// este arquivo roda ENTRE fase3 e fase4: precisa dos Projetos/Oficinas
// "Convivencia Ciclo N" ja criados (pra ligar Percurso via
// OficinaPercurso), mas precisa terminar antes da Fase 4 criar os
// Encontros (um Encontro so pode ter `percursoId` se a Oficina ja tiver
// esse vinculo - `ensurePercursoBelongsToAction`, actions.service.ts).
//
// So cria os insumos (Eixo/Percurso/Nivel/Requisito/MatriculaTrilha) -
// NUNCA Conquista: essa so e concedida por
// `TrilhasService.computeTrilhaProgress`, on-read, na primeira vez que
// alguem abrir `/people/:id/trilhas` (ver PLAN.md). Reimplementar esse
// calculo aqui arriscaria divergir do real.
Object.defineProperty(exports, "__esModule", { value: true });
exports.seedTrilhasFase5 = seedTrilhasFase5;
const faker_helpers_1 = require("./faker-helpers");
/** Mesmo helper duplicado nas outras fases - cada arquivo fica independente. */
async function insertInChunks(items, chunkSize, insert) {
    for (let i = 0; i < items.length; i += chunkSize) {
        await insert(items.slice(i, i + chunkSize));
    }
}
const EIXO_SPECS = [
    {
        key: 'convivencia',
        name: 'Convivencia e Fortalecimento de Vinculos',
        description: 'Trilha de desenvolvimento socioeducativo acompanhada ao longo da participacao no SCFV.',
        percursos: [
            { name: 'Habilidades Sociais', description: 'Comunicacao, respeito e resolucao de conflitos em grupo.' },
            { name: 'Participacao Comunitaria', description: 'Engajamento em atividades coletivas e senso de pertencimento.' },
        ],
    },
    {
        key: 'cultura',
        name: 'Cultura e Expressao',
        description: 'Trilha de desenvolvimento artistico e expressivo acompanhada ao longo da participacao no SCFV.',
        percursos: [
            { name: 'Expressao Artistica', description: 'Criatividade e expressao por meio de linguagens artisticas.' },
            { name: 'Trabalho em Equipe', description: 'Cooperacao e corresponsabilidade em atividades de grupo.' },
        ],
    },
];
// `ageMin` crescente, `ageMax` sempre null (ver PLAN.md - decisao
// 2026-12-02 do redesenho do seed): `computeNivelProgress` para no
// primeiro Nivel nao alcancado e avalia `ageOk` contra a idade ATUAL da
// pessoa, nao historica - uma faixa com teto (ex. 6-8) bloquearia pra
// sempre quem ja cresceu alem dela, mesmo tendo cumprido o Nivel antes.
// Com so piso, envelhecer so adiciona elegibilidade.
const NIVEL_SPECS = [
    { order: 1, name: 'Nivel 1 - Iniciante', ageMin: 6, minAverageScore: 6 },
    { order: 2, name: 'Nivel 2 - Intermediario', ageMin: 9, minAverageScore: 7 },
    { order: 3, name: 'Nivel 3 - Avancado', ageMin: 12, minAverageScore: 8 },
];
async function seedTrilhasFase5(prisma, tenantId, people, fase3) {
    // --- 1) Eixo ------------------------------------------------------------
    const eixoRows = EIXO_SPECS.map((spec) => ({ id: (0, faker_helpers_1.newId)(), spec }));
    await prisma.eixo.createMany({
        data: eixoRows.map((e) => ({ id: e.id, tenantId, name: e.spec.name, description: e.spec.description })),
    });
    const percursoRows = [];
    for (const eixo of eixoRows) {
        for (const p of eixo.spec.percursos) {
            percursoRows.push({ id: (0, faker_helpers_1.newId)(), eixoId: eixo.id, eixoKey: eixo.spec.key, name: p.name });
        }
    }
    await prisma.percurso.createMany({
        data: percursoRows.map((p) => {
            const spec = eixoRows.find((e) => e.id === p.eixoId).spec.percursos.find((x) => x.name === p.name);
            return {
                id: p.id,
                tenantId,
                eixoId: p.eixoId,
                name: p.name,
                description: spec.description,
            };
        }),
    });
    // --- 3) OficinaPercurso (todas as Oficinas de Ciclo, todos os Percursos) -
    const oficinaPercursoRows = [];
    for (const activityId of fase3.cicloActivityIds) {
        for (const percurso of percursoRows) {
            oficinaPercursoRows.push({ id: (0, faker_helpers_1.newId)(), tenantId, actionId: activityId, percursoId: percurso.id });
        }
    }
    await insertInChunks(oficinaPercursoRows, 500, (chunk) => prisma.oficinaPercurso.createMany({ data: chunk }));
    const nivelRows = [];
    for (const eixo of eixoRows) {
        for (const spec of NIVEL_SPECS) {
            nivelRows.push({ id: (0, faker_helpers_1.newId)(), eixoId: eixo.id, eixoKey: eixo.spec.key, order: spec.order, minAverageScore: spec.minAverageScore });
        }
    }
    await prisma.nivel.createMany({
        data: nivelRows.map((n) => {
            const spec = NIVEL_SPECS.find((s) => s.order === n.order);
            return {
                id: n.id,
                tenantId,
                eixoId: n.eixoId,
                name: spec.name,
                order: spec.order,
                ageMin: spec.ageMin,
                ageMax: null,
            };
        }),
    });
    const requisitoRows = [];
    for (const nivel of nivelRows) {
        const eixoPercursos = percursoRows.filter((p) => p.eixoKey === nivel.eixoKey);
        for (const percurso of eixoPercursos) {
            requisitoRows.push({
                id: (0, faker_helpers_1.newId)(),
                tenantId,
                nivelId: nivel.id,
                percursoId: percurso.id,
                minAverageScore: nivel.minAverageScore,
            });
        }
    }
    await insertInChunks(requisitoRows, 500, (chunk) => prisma.requisito.createMany({ data: chunk }));
    // --- 5) MatriculaTrilha (atendidos ativos, nos 2 Eixos) --------------------
    const matriculaRows = [];
    const preWindowStart = new Date(Date.UTC(2023, 0, 1));
    const windowStart = new Date(Date.UTC(2025, 0, 1));
    for (const personId of people.atendidosAtivos) {
        for (const eixo of eixoRows) {
            matriculaRows.push({
                id: (0, faker_helpers_1.newId)(),
                tenantId,
                personId,
                eixoId: eixo.id,
                status: 'ACTIVE',
                startsAt: faker_helpers_1.faker.date.between({ from: preWindowStart, to: windowStart }),
            });
        }
    }
    await insertInChunks(matriculaRows, 500, (chunk) => prisma.matriculaTrilha.createMany({ data: chunk }));
    // --- 6) Nota-base por pessoa (consumido pela Fase 4) -----------------------
    // Distribuicao ampla (1-10) de proposito - gera gente que nao bate
    // nenhum Nivel, gente que bate so o 1o/2o e gente que bate os 3, pra
    // a tela de Trilhas mostrar variedade real quando aberta pela primeira
    // vez (Conquista concedida on-read, ver cabecalho deste arquivo).
    const qualityBaselineByPersonId = new Map();
    for (const personId of people.atendidosAtivos) {
        qualityBaselineByPersonId.set(personId, faker_helpers_1.faker.number.int({ min: 3, max: 10 }));
    }
    return {
        eixos: eixoRows.length,
        percursos: percursoRows.length,
        niveis: nivelRows.length,
        requisitos: requisitoRows.length,
        matriculas: matriculaRows.length,
        cicloPercursoIds: percursoRows.map((p) => p.id),
        qualityBaselineByPersonId,
    };
}
//# sourceMappingURL=trilhas-fase5.js.map