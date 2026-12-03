"use strict";
// Fase 1 do seed de homologacao (Pessoas) - ver PLAN.md. Gera um cenario
// grande e aleatorio (pelo Faker, `faker-helpers.ts`) em vez de dados
// fixos - escopo: Person + 7 sub-entidades (contato, endereco/household,
// documentos sensiveis criptografados, financeiro, saude, medicacao,
// escolaridade, reclusao), vinculos familiares e os grupos/ciclos.
//
// Fases seguintes (Atendimentos/Ocorrencias, Programas/Projetos/
// Atividades, Encontros) consomem o `PeopleFase1Result` devolvido daqui
// em vez de IDs fixos - cada rodada faz o seed inteiro do zero
// (`wipeDatabase()` em seed.ts), entao nao ha problema de dados antigos
// sobrarem.
Object.defineProperty(exports, "__esModule", { value: true });
exports.seedPeopleFase1 = seedPeopleFase1;
const pii_crypto_for_seed_1 = require("./pii-crypto-for-seed");
const faker_helpers_1 = require("./faker-helpers");
const SEX_OPTIONS = ['Masculino', 'Feminino'];
const GENDER_BY_SEX = {
    Masculino: 'Homem',
    Feminino: 'Mulher',
};
const RACE_COLOR_OPTIONS = ['Branca', 'Preta', 'Parda', 'Amarela', 'Indigena'];
const MARITAL_STATUS_OPTIONS = [
    'Solteiro(a)',
    'Casado(a)',
    'Divorciado(a)',
    'Viuvo(a)',
];
const CYCLES = [
    { key: 'c1m', name: 'C1M', description: 'Ciclo 1 da manha.', ageMin: 6, ageMax: 8 },
    { key: 'c2m', name: 'C2M', description: 'Ciclo 2 da manha.', ageMin: 9, ageMax: 11 },
    { key: 'c3m', name: 'C3M', description: 'Ciclo 3 da manha.', ageMin: 12, ageMax: 14 },
    { key: 'c1t', name: 'C1T', description: 'Ciclo 1 da tarde.', ageMin: 6, ageMax: 8 },
    { key: 'c2t', name: 'C2T', description: 'Ciclo 2 da tarde.', ageMin: 9, ageMax: 11 },
    { key: 'c3t', name: 'C3T', description: 'Ciclo 3 da tarde.', ageMin: 12, ageMax: 14 },
];
const SEGMENTS = [
    { key: 'familiares', name: 'Familiares', purpose: 'PUBLICO', description: 'Familiares e responsaveis legais.' },
    { key: 'funcionarios', name: 'Funcionarios', purpose: 'EQUIPE', description: 'Equipe contratada da instituicao.' },
    { key: 'voluntarios', name: 'Voluntarios', purpose: 'EQUIPE', description: 'Voluntarios ativos.' },
    { key: 'oficineiros', name: 'Oficineiros', purpose: 'EQUIPE', description: 'Oficineiros que conduzem atividades.' },
    { key: 'parceiros', name: 'Parceiros', purpose: 'PUBLICO', description: 'Organizacoes apoiadoras e patrocinadoras.' },
    { key: 'doadores', name: 'Doadores', purpose: 'PUBLICO', description: 'Doadores pessoa fisica/juridica.' },
];
function fullNameToEmail(fullName, index) {
    const slug = fullName
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z\s]/g, '')
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .join('.');
    return `${slug}.${index}@seed.local`;
}
function buildPersonRow(options) {
    const sex = (0, faker_helpers_1.pick)(SEX_OPTIONS);
    const fullName = faker_helpers_1.faker.person.fullName({
        sex: sex === 'Masculino' ? 'male' : 'female',
    });
    const avatarUrl = sex === 'Masculino' ? '/avatar.jpg' : '/avatar-female.jpg';
    return {
        id: (0, faker_helpers_1.newId)(),
        tenantId: options.tenantId,
        fullName,
        socialName: (0, faker_helpers_1.chance)(0.03) ? faker_helpers_1.faker.person.firstName() : null,
        birthDate: options.birthDate,
        sex,
        gender: GENDER_BY_SEX[sex],
        raceColor: (0, faker_helpers_1.pick)(RACE_COLOR_OPTIONS),
        maritalStatus: options.personType === 'Atendido' && isChildBirthdate(options.birthDate)
            ? null
            : (0, faker_helpers_1.pick)(MARITAL_STATUS_OPTIONS),
        nationality: 'Brasileira',
        email: fullNameToEmail(fullName, options.index),
        phone: (0, faker_helpers_1.randomPhone)(),
        personType: options.personType,
        status: options.status,
        departureReason: options.departureReason ?? null,
        tags: options.tags,
        profileSummary: options.profileSummary,
        avatarUrl,
    };
}
function isChildBirthdate(birthDate) {
    const ageMs = Date.now() - birthDate.getTime();
    const ageYears = ageMs / (1000 * 60 * 60 * 24 * 365.25);
    return ageYears < 18;
}
/**
 * Lote generico com `createMany` - todo o Fase 1 fica dentro de poucos
 * milhares de linhas por tabela (nunca precisa dividir em chunks pelo
 * limite de parametros do Postgres, diferente do volume de Encontros da
 * Fase 4), mas o helper fica pronto pra reuso se algum array crescer.
 */
async function insertInChunks(items, chunkSize, insert) {
    for (let i = 0; i < items.length; i += chunkSize) {
        await insert(items.slice(i, i + chunkSize));
    }
}
async function seedPeopleFase1(prisma, tenantId) {
    let index = 0;
    const nextIndex = () => {
        index += 1;
        return index;
    };
    // --- 1) Especificacoes de cada pessoa -----------------------------
    const specs = [];
    const addAtendido = (status) => {
        const birthDate = faker_helpers_1.faker.date.birthdate({ min: 6, max: 15, mode: 'age' });
        const category = status === 'Ativo'
            ? 'atendido-ativo'
            : status === 'Desligado'
                ? 'atendido-desligado'
                : 'atendido-em-espera';
        const row = buildPersonRow({
            tenantId,
            index: nextIndex(),
            personType: 'Atendido',
            status,
            departureReason: status === 'Desligado'
                ? (0, faker_helpers_1.pick)([
                    'Mudanca de endereco',
                    'Concluiu o ciclo de atendimento',
                    'Solicitacao da familia',
                    'Transferencia para outra instituicao',
                ])
                : null,
            birthDate,
            tags: 'Atendido',
            profileSummary: 'Pessoa atendida pelo servico de convivencia.',
        });
        specs.push({ category, row });
    };
    for (let i = 0; i < 120; i += 1)
        addAtendido('Ativo');
    for (let i = 0; i < 30; i += 1)
        addAtendido('Desligado');
    for (let i = 0; i < 50; i += 1)
        addAtendido('Em espera');
    const addFamiliar = () => {
        const birthDate = faker_helpers_1.faker.date.birthdate({ min: 20, max: 70, mode: 'age' });
        const row = buildPersonRow({
            tenantId,
            index: nextIndex(),
            personType: 'Familiar',
            status: 'Ativo',
            birthDate,
            tags: 'Familiar',
            profileSummary: 'Familiar/responsavel de pessoa atendida.',
        });
        specs.push({ category: 'familiar', row });
    };
    for (let i = 0; i < 200; i += 1)
        addFamiliar();
    const addStaff = (category, personType, count, extraTag) => {
        for (let i = 0; i < count; i += 1) {
            const birthDate = faker_helpers_1.faker.date.birthdate({ min: 20, max: 65, mode: 'age' });
            const row = buildPersonRow({
                tenantId,
                index: nextIndex(),
                personType,
                status: 'Ativo',
                birthDate,
                tags: extraTag ? `${personType},${extraTag}` : personType,
                profileSummary: extraTag
                    ? `${extraTag} da equipe tecnica.`
                    : `${personType} da instituicao.`,
            });
            specs.push({ category, row });
        }
    };
    addStaff('funcionario', 'Funcionario', 15);
    addStaff('parceiro', 'Parceiro', 10);
    addStaff('voluntario', 'Voluntario', 10);
    addStaff('oficineiro', 'Oficineiro', 10);
    addStaff('doador', 'Doador', 10);
    addStaff('assistente-social', 'Funcionario', 2, 'Assistente Social');
    addStaff('psicologa', 'Funcionario', 2, 'Psicologa');
    // --- 2) Person -------------------------------------------------------
    await insertInChunks(specs, 500, (chunk) => prisma.person.createMany({ data: chunk.map((spec) => spec.row) }));
    const byCategory = (category) => specs.filter((spec) => spec.category === category);
    const atendidosAtivos = byCategory('atendido-ativo');
    const atendidosDesligados = byCategory('atendido-desligado');
    const atendidosEmEspera = byCategory('atendido-em-espera');
    const familiares = byCategory('familiar');
    const funcionarios = byCategory('funcionario');
    const parceiros = byCategory('parceiro');
    const voluntarios = byCategory('voluntario');
    const oficineiros = byCategory('oficineiro');
    const doadores = byCategory('doador');
    const assistentesSociais = byCategory('assistente-social');
    const psicologas = byCategory('psicologa');
    const allAtendidos = [...atendidosAtivos, ...atendidosDesligados, ...atendidosEmEspera];
    const allAdults = [
        ...familiares,
        ...funcionarios,
        ...parceiros,
        ...voluntarios,
        ...oficineiros,
        ...doadores,
        ...assistentesSociais,
        ...psicologas,
    ];
    const allPeople = [...allAtendidos, ...allAdults];
    const households = [];
    const householdIdByPerson = new Map();
    for (const atendido of allAtendidos) {
        const householdId = (0, faker_helpers_1.newId)();
        households.push({ id: householdId, memberIds: [atendido.row.id] });
        householdIdByPerson.set(atendido.row.id, householdId);
    }
    // Familiares entram no household do atendido vinculado quando moram
    // juntos (decidido junto com o vinculo, abaixo) - os que nao moram
    // junto (ou atendidos sem nenhum familiar sorteado) ganham household
    // proprio, pra toda pessoa ter uma aba Endereco preenchida.
    const standaloneHouseholds = [];
    for (const adult of allAdults) {
        if (!householdIdByPerson.has(adult.row.id))
            standaloneHouseholds.push(adult);
    }
    const RECIPROCAL = {
        Pai: 'Filho(a)',
        Mae: 'Filho(a)',
        'Irmao(a)': 'Irmao(a)',
        'Avo(a)': 'Dependente',
        'Tio(a)': 'Dependente',
        'Primo(a)': 'Primo(a)',
        Responsavel: 'Dependente',
    };
    // "Pai"/"Mae" tem genero implicito no nome do vinculo - sorteado so
    // entre os tipos sem genero (ou o correspondente ao sexo do familiar),
    // senao "Valentina" (nome feminino) podia sair com vinculo "Pai"
    // (achado ao verificar o seed rodando, 2026-11-22).
    const GENDERLESS_TYPES = ['Irmao(a)', 'Avo(a)', 'Tio(a)', 'Primo(a)', 'Responsavel'];
    const relationPlans = [];
    for (const familiar of familiares) {
        const atendido = (0, faker_helpers_1.pick)(allAtendidos);
        const type = (0, faker_helpers_1.chance)(0.35)
            ? familiar.row.sex === 'Masculino'
                ? 'Pai'
                : 'Mae'
            : (0, faker_helpers_1.pick)(GENDERLESS_TYPES);
        const isGuardianType = type === 'Pai' || type === 'Mae' || type === 'Responsavel';
        const livesTogether = isGuardianType ? (0, faker_helpers_1.chance)(0.85) : (0, faker_helpers_1.chance)(0.5);
        relationPlans.push({
            familiar,
            atendido,
            familiarToAtendido: type,
            atendidoToFamiliar: RECIPROCAL[type],
            livesTogether,
            isLegalGuardian: isGuardianType && (0, faker_helpers_1.chance)(0.9),
        });
        if (livesTogether) {
            const householdId = householdIdByPerson.get(atendido.row.id);
            householdIdByPerson.set(familiar.row.id, householdId);
            const household = households.find((h) => h.id === householdId);
            household.memberIds.push(familiar.row.id);
        }
        else {
            const idx = standaloneHouseholds.findIndex((s) => s.row.id === familiar.row.id);
            if (idx >= 0)
                standaloneHouseholds.splice(idx, 1);
            const householdId = (0, faker_helpers_1.newId)();
            households.push({ id: householdId, memberIds: [familiar.row.id] });
            householdIdByPerson.set(familiar.row.id, householdId);
        }
    }
    for (const adult of standaloneHouseholds) {
        const householdId = (0, faker_helpers_1.newId)();
        households.push({ id: householdId, memberIds: [adult.row.id] });
        householdIdByPerson.set(adult.row.id, householdId);
    }
    await insertInChunks(households, 500, (chunk) => prisma.household.createMany({
        data: chunk.map((h) => ({ id: h.id, tenantId })),
    }));
    await insertInChunks(households, 500, (chunk) => prisma.householdProfile.createMany({
        data: chunk.map((h) => {
            const address = (0, faker_helpers_1.randomAddress)();
            return {
                id: (0, faker_helpers_1.newId)(),
                tenantId,
                householdId: h.id,
                type: (0, faker_helpers_1.pick)(['Casa', 'Apartamento', 'Casa de vila']),
                condition: (0, faker_helpers_1.pick)(['Propria', 'Alugada', 'Cedida', 'Ocupacao']),
                ownership: (0, faker_helpers_1.pick)(['Propria', 'Alugada', 'Cedida']),
                areaM2: faker_helpers_1.faker.number.int({ min: 28, max: 140 }),
                rooms: faker_helpers_1.faker.number.int({ min: 1, max: 5 }),
                bathrooms: faker_helpers_1.faker.number.int({ min: 1, max: 2 }),
                cep: address.cep,
                street: address.street,
                number: address.number,
                neighborhood: address.neighborhood,
                city: address.city,
                state: address.state,
                ddd: address.ddd,
                notes: null,
            };
        }),
    }));
    const householdMemberRows = [];
    for (const household of households) {
        household.memberIds.forEach((personId, memberIndex) => {
            householdMemberRows.push({
                id: (0, faker_helpers_1.newId)(),
                tenantId,
                householdId: household.id,
                personId,
                role: memberIndex === 0 ? 'Responsavel' : (0, faker_helpers_1.pick)(['Morador', 'Dependente']),
                isHouseholdHead: memberIndex === 0,
                isLegalGuardian: memberIndex === 0,
                isIncomeContributor: memberIndex === 0 || (0, faker_helpers_1.chance)(0.4),
                isProvider: memberIndex === 0 && (0, faker_helpers_1.chance)(0.6),
                isDependent: memberIndex !== 0 && (0, faker_helpers_1.chance)(0.5),
            });
        });
    }
    await insertInChunks(householdMemberRows, 500, (chunk) => prisma.householdMember.createMany({ data: chunk }));
    const relationRows = [];
    const seenPairs = new Set();
    for (const plan of relationPlans) {
        const forward = `${plan.familiar.row.id}:${plan.atendido.row.id}:${plan.familiarToAtendido}`;
        const backward = `${plan.atendido.row.id}:${plan.familiar.row.id}:${plan.atendidoToFamiliar}`;
        if (seenPairs.has(forward) || seenPairs.has(backward))
            continue;
        seenPairs.add(forward);
        seenPairs.add(backward);
        relationRows.push({
            id: (0, faker_helpers_1.newId)(),
            tenantId,
            personId: plan.familiar.row.id,
            relatedPersonId: plan.atendido.row.id,
            type: plan.familiarToAtendido,
            livesTogether: plan.livesTogether,
            isLegalGuardian: plan.isLegalGuardian,
        });
        relationRows.push({
            id: (0, faker_helpers_1.newId)(),
            tenantId,
            personId: plan.atendido.row.id,
            relatedPersonId: plan.familiar.row.id,
            type: plan.atendidoToFamiliar,
            livesTogether: plan.livesTogether,
            isLegalGuardian: false,
        });
    }
    await insertInChunks(relationRows, 500, (chunk) => prisma.personRelation.createMany({ data: chunk }));
    // --- 5) PersonContact --------------------------------------------------
    const contactRows = [];
    for (const spec of allPeople) {
        contactRows.push({
            id: (0, faker_helpers_1.newId)(),
            tenantId,
            personId: spec.row.id,
            role: 'SELF',
            type: 'EMAIL',
            value: spec.row.email,
            isPrimary: true,
        });
        contactRows.push({
            id: (0, faker_helpers_1.newId)(),
            tenantId,
            personId: spec.row.id,
            role: 'SELF',
            type: 'PHONE',
            value: spec.row.phone,
            isPrimary: true,
            isWhatsapp: (0, faker_helpers_1.chance)(0.8),
        });
    }
    // Contato de emergencia pra parte dos atendidos (telefone de um
    // familiar vinculado, quando existe) - so texto livre, nao referencia
    // outro Person por FK (mesmo campo "value" usado pelo cadastro manual).
    for (const plan of relationPlans) {
        if (!(0, faker_helpers_1.chance)(0.4))
            continue;
        contactRows.push({
            id: (0, faker_helpers_1.newId)(),
            tenantId,
            personId: plan.atendido.row.id,
            role: 'EMERGENCY',
            type: 'PHONE',
            value: plan.familiar.row.phone,
            name: plan.familiar.row.fullName,
            relationship: plan.familiarToAtendido,
            isPrimary: false,
        });
    }
    await insertInChunks(contactRows, 500, (chunk) => prisma.personContact.createMany({ data: chunk, skipDuplicates: true }));
    // --- 6) PersonSensitiveDocument (criptografado) -----------------------
    const masterKey = (0, pii_crypto_for_seed_1.parseMasterKey)(process.env.PII_MASTER_KEY ?? '');
    const tenantKey = (0, pii_crypto_for_seed_1.deriveTenantKey)(masterKey, tenantId);
    const sensitiveDocRows = [];
    for (const spec of allPeople) {
        const cpfDigits = (0, faker_helpers_1.randomCpfDigits)();
        const payload = {
            cpf: cpfDigits,
            rg: (0, faker_helpers_1.randomRg)(),
            nis: (0, faker_helpers_1.randomNisDigits)(),
            cns: (0, faker_helpers_1.randomCnsDigits)(),
        };
        const encrypted = (0, pii_crypto_for_seed_1.encryptJson)(tenantKey, payload);
        sensitiveDocRows.push({
            id: (0, faker_helpers_1.newId)(),
            tenantId,
            personId: spec.row.id,
            schemaVersion: 1,
            dataEnc: Buffer.from(encrypted.dataEnc),
            iv: Buffer.from(encrypted.iv),
            tag: Buffer.from(encrypted.tag),
        });
    }
    await insertInChunks(sensitiveDocRows, 500, (chunk) => prisma.personSensitiveDocument.createMany({ data: chunk }));
    // --- 7) PersonFinancialEntry (so adultos) ------------------------------
    const FINANCIAL_CATEGORY = {
        INCOME: ['Salario', 'Renda extra', 'Pensao', 'Ajuda familiar'],
        EXPENSE: ['Aluguel', 'Alimentacao', 'Agua', 'Luz', 'Transporte', 'Saude'],
        BENEFIT: ['Bolsa familia', 'BPC', 'Auxilio aluguel', 'Cesta basica'],
        // Nao sorteado abaixo (transferencia entre residencias e um cenario
        // de familia, Fase 3+ se precisar) - presente so pra satisfazer o
        // tipo do enum inteiro.
        TRANSFER: ['Transferencia'],
    };
    const financialRows = [];
    for (const adult of allAdults) {
        if (!(0, faker_helpers_1.chance)(0.7))
            continue;
        const entryCount = (0, faker_helpers_1.chance)(0.3) ? 2 : 1;
        for (let i = 0; i < entryCount; i += 1) {
            const entryType = (0, faker_helpers_1.pickWeighted)([
                { value: 'INCOME', weight: 5 },
                { value: 'EXPENSE', weight: 4 },
                { value: 'BENEFIT', weight: 2 },
            ]);
            const householdId = householdIdByPerson.get(adult.row.id) ?? null;
            financialRows.push({
                id: (0, faker_helpers_1.newId)(),
                tenantId,
                personId: adult.row.id,
                householdId,
                entryType,
                category: (0, faker_helpers_1.pick)(FINANCIAL_CATEGORY[entryType]),
                status: (0, faker_helpers_1.pick)(['Ativo', 'Pausado', 'Encerrado']),
                amount: faker_helpers_1.faker.number.float({ min: 80, max: 2800, fractionDigits: 2 }),
                frequency: (0, faker_helpers_1.pickWeighted)([
                    { value: 'MONTHLY', weight: 6 },
                    { value: 'WEEKLY', weight: 1 },
                    { value: 'BIWEEKLY', weight: 1 },
                    { value: 'ONCE', weight: 2 },
                ]),
                includeInHouseholdBudget: (0, faker_helpers_1.chance)(0.8),
            });
        }
    }
    await insertInChunks(financialRows, 500, (chunk) => prisma.personFinancialEntry.createMany({ data: chunk }));
    // --- 8) PersonHealthCondition -------------------------------------------
    const HEALTH_TYPES = [
        'Deficiencia Auditiva',
        'Deficiencia Visual',
        'Deficiencia Motora',
        'Deficiencia Intelectual',
        'Condicao Cronica',
        'Alergia',
        'Transtorno',
    ];
    const HEALTH_SEVERITY = ['Leve', 'Moderada', 'Severa'];
    const peopleWithHealthCondition = new Set();
    const healthRows = [];
    for (const spec of allPeople) {
        if (!(0, faker_helpers_1.chance)(0.25))
            continue;
        peopleWithHealthCondition.add(spec.row.id);
        healthRows.push({
            id: (0, faker_helpers_1.newId)(),
            tenantId,
            personId: spec.row.id,
            type: (0, faker_helpers_1.pick)(HEALTH_TYPES),
            severity: (0, faker_helpers_1.pick)(HEALTH_SEVERITY),
            diagnosisDate: faker_helpers_1.faker.date.past({ years: 8 }),
        });
    }
    await insertInChunks(healthRows, 500, (chunk) => prisma.personHealthCondition.createMany({ data: chunk }));
    // --- 9) PersonMedication (correlacionado com saude) ----------------------
    const MEDICATIONS = [
        { medication: 'Ritalina', reason: 'TDAH' },
        { medication: 'Sertralina', reason: 'Ansiedade' },
        { medication: 'Losartana', reason: 'Hipertensao' },
        { medication: 'Metformina', reason: 'Diabetes' },
        { medication: 'Loratadina', reason: 'Alergia' },
    ];
    const medicationRows = [];
    for (const spec of allPeople) {
        const base = peopleWithHealthCondition.has(spec.row.id) ? 0.5 : 0.08;
        if (!(0, faker_helpers_1.chance)(base))
            continue;
        const med = (0, faker_helpers_1.pick)(MEDICATIONS);
        medicationRows.push({
            id: (0, faker_helpers_1.newId)(),
            tenantId,
            personId: spec.row.id,
            medication: med.medication,
            reason: med.reason,
            dosage: (0, faker_helpers_1.pick)(['5mg', '10mg', '20mg', '500mg']),
            schedule: (0, faker_helpers_1.pick)(['1x ao dia', '2x ao dia', '08h/20h']),
            startDate: faker_helpers_1.faker.date.past({ years: 3 }),
        });
    }
    await insertInChunks(medicationRows, 500, (chunk) => prisma.personMedication.createMany({ data: chunk }));
    // --- 10) PersonEducation --------------------------------------------------
    const SCHOOL_LEVEL_BY_AGE = (birthDate) => {
        const age = Math.floor((Date.now() - birthDate.getTime()) / (1000 * 60 * 60 * 24 * 365.25));
        if (age <= 8)
            return 'Ensino fundamental incompleto';
        if (age <= 11)
            return 'Ensino fundamental incompleto';
        return 'Ensino fundamental incompleto';
    };
    const ADULT_EDUCATION_LEVELS = [
        'Ensino fundamental incompleto',
        'Ensino fundamental completo',
        'Ensino medio incompleto',
        'Ensino medio completo',
        'Ensino superior incompleto',
        'Ensino superior completo',
    ];
    const educationRows = [];
    for (const spec of allPeople) {
        if (!(0, faker_helpers_1.chance)(0.8))
            continue;
        const isAtendidoChild = spec.category.startsWith('atendido');
        const level = isAtendidoChild
            ? SCHOOL_LEVEL_BY_AGE(spec.row.birthDate)
            : (0, faker_helpers_1.pick)(ADULT_EDUCATION_LEVELS);
        educationRows.push({
            id: (0, faker_helpers_1.newId)(),
            tenantId,
            personId: spec.row.id,
            level,
            status: isAtendidoChild ? 'Cursando' : (0, faker_helpers_1.pick)(['Cursando', 'Concluido']),
            institution: isAtendidoChild
                ? (0, faker_helpers_1.pick)(['EMEF Jardim das Flores', 'EMEF Vila Esperanca', 'EMEF Sao Mateus'])
                : null,
            isCurrent: isAtendidoChild ? true : (0, faker_helpers_1.chance)(0.2),
        });
    }
    await insertInChunks(educationRows, 500, (chunk) => prisma.personEducation.createMany({ data: chunk }));
    // --- 11) PersonDetention (raro, so adultos) -------------------------------
    const detentionRows = [];
    for (const adult of allAdults) {
        if (!(0, faker_helpers_1.chance)(0.04))
            continue;
        detentionRows.push({
            id: (0, faker_helpers_1.newId)(),
            tenantId,
            personId: adult.row.id,
            status: (0, faker_helpers_1.pick)(['Em reclusao', 'Medida socioeducativa', 'Liberdade condicional']),
            type: (0, faker_helpers_1.pick)(['Fechado', 'Semiaberto', 'Aberto']),
            unit: (0, faker_helpers_1.pick)(['Unidade Zona Sul', 'Unidade Central', 'Unidade Leste']),
            startDate: faker_helpers_1.faker.date.past({ years: 4 }),
        });
    }
    await insertInChunks(detentionRows, 500, (chunk) => prisma.personDetention.createMany({ data: chunk }));
    // --- 12) PeopleGroup + PeopleGroupParticipation ---------------------------
    const groupIds = {};
    const groupRows = [];
    for (const cycle of CYCLES) {
        const id = (0, faker_helpers_1.newId)();
        groupIds[cycle.key] = id;
        groupRows.push({
            id,
            tenantId,
            name: cycle.name,
            groupType: 'CYCLE',
            purpose: 'PUBLICO',
            category: 'Ciclo',
            description: cycle.description,
            ageMin: cycle.ageMin,
            ageMax: cycle.ageMax,
        });
    }
    for (const segment of SEGMENTS) {
        const id = (0, faker_helpers_1.newId)();
        groupIds[segment.key] = id;
        groupRows.push({
            id,
            tenantId,
            name: segment.name,
            groupType: segment.key === 'familiares' ? 'SEGMENT' : segment.key === 'parceiros' ? 'NETWORK' : segment.key === 'doadores' ? 'SEGMENT' : 'TEAM_POOL',
            purpose: segment.purpose,
            category: segment.key === 'familiares' ? 'Publico' : 'Equipe',
            description: segment.description,
        });
    }
    await prisma.peopleGroup.createMany({ data: groupRows });
    // 120 ativos, 20 por ciclo (6 ciclos) - todos acima do minimo de 15
    // pedido.
    const shuffledAtivos = faker_helpers_1.faker.helpers.shuffle([...atendidosAtivos]);
    const cycleAssignments = {};
    const cycleAssignmentSpecs = {};
    CYCLES.forEach((cycle, cycleIndex) => {
        const slice = shuffledAtivos.slice(cycleIndex * 20, cycleIndex * 20 + 20);
        cycleAssignmentSpecs[cycle.key] = slice;
        cycleAssignments[cycle.key] = slice.map((s) => s.row.id);
    });
    // Janela fixa de simulacao (pedido do usuario: "historico completo de
    // pelo menos 2 anos" + "encontros de 2025 e 2026"). `RUN_NOW` e o
    // relogio real no momento em que o seed roda - igual ao `NOW` usado nas
    // fases seguintes, nao precisa ser "hoje" literal pra fazer sentido.
    const WINDOW_START = new Date(Date.UTC(2025, 0, 1));
    const RUN_NOW = new Date();
    const PRE_WINDOW_START = new Date(Date.UTC(2023, 0, 1));
    const ageAt = (birthDate, atDate) => {
        let age = atDate.getUTCFullYear() - birthDate.getUTCFullYear();
        const monthDiff = atDate.getUTCMonth() - birthDate.getUTCMonth();
        if (monthDiff < 0 || (monthDiff === 0 && atDate.getUTCDate() < birthDate.getUTCDate())) {
            age -= 1;
        }
        return age;
    };
    const cycleBandForAge = (age) => {
        if (age >= 6 && age <= 8)
            return 1;
        if (age >= 9 && age <= 11)
            return 2;
        if (age >= 12 && age <= 14)
            return 3;
        return null;
    };
    const participationRows = [];
    const addParticipation = (groupKey, personId, options) => {
        const peopleGroupId = groupIds[groupKey];
        const isActive = options?.isActive ?? true;
        participationRows.push({
            id: (0, faker_helpers_1.newId)(),
            tenantId,
            peopleGroupId,
            personId,
            activeKey: isActive ? `${peopleGroupId}:${personId}` : null,
            isActive,
            startsAt: options?.startsAt ?? faker_helpers_1.faker.date.between({ from: PRE_WINDOW_START, to: WINDOW_START }),
            endsAt: options?.endsAt,
        });
    };
    // Migracao de Ciclo (pedido do usuario: "historico de grupos, ex. do
    // ciclo 1 pro ciclo 2"). A atribuicao de ciclo acima e aleatoria (nao
    // amarrada a idade real), entao so trata como migracao o caso limpo -
    // idade atual cai exatamente 1 faixa acima da faixa do ciclo original.
    // Nos outros casos (ja nasceu fora da faixa, cresceu mais de 1 faixa,
    // etc.) mantem 1 participacao continua - imprecisao aceitavel pra dado
    // sintetico, o objetivo e ter exemplos reais de migracao, nao 100% de
    // consistencia etaria.
    const cycleMigrations = [];
    const cycleExits = [];
    CYCLES.forEach((cycle) => {
        const cycleNumber = Number(cycle.key[1]);
        const shift = cycle.key[2];
        cycleAssignmentSpecs[cycle.key].forEach((spec) => {
            const personId = spec.row.id;
            const ageNow = ageAt(spec.row.birthDate, RUN_NOW);
            const bandNow = cycleBandForAge(ageNow);
            if (bandNow === cycleNumber + 1 && cycleNumber + 1 <= 3) {
                const migratedAt = faker_helpers_1.faker.date.between({ from: WINDOW_START, to: RUN_NOW });
                addParticipation(cycle.key, personId, { endsAt: migratedAt, isActive: false });
                const nextCycleKey = `c${cycleNumber + 1}${shift}`;
                addParticipation(nextCycleKey, personId, { startsAt: migratedAt, isActive: true });
                cycleMigrations.push({
                    personId,
                    fromCycleKey: cycle.key,
                    toCycleKey: nextCycleKey,
                    migratedAt,
                });
                return;
            }
            if (cycleNumber === 3 && bandNow === null && ageNow > 14) {
                const leftAt = faker_helpers_1.faker.date.between({ from: WINDOW_START, to: RUN_NOW });
                addParticipation(cycle.key, personId, { endsAt: leftAt, isActive: false });
                cycleExits.push({ personId, cycleKey: cycle.key, leftAt });
                return;
            }
            addParticipation(cycle.key, personId);
        });
    });
    familiares.forEach((spec) => addParticipation('familiares', spec.row.id));
    [...funcionarios, ...assistentesSociais, ...psicologas].forEach((spec) => addParticipation('funcionarios', spec.row.id));
    voluntarios.forEach((spec) => addParticipation('voluntarios', spec.row.id));
    oficineiros.forEach((spec) => addParticipation('oficineiros', spec.row.id));
    parceiros.forEach((spec) => addParticipation('parceiros', spec.row.id));
    doadores.forEach((spec) => addParticipation('doadores', spec.row.id));
    await insertInChunks(participationRows, 500, (chunk) => prisma.peopleGroupParticipation.createMany({ data: chunk }));
    // Familiar -> atendido(s) vinculado(s) (so o sentido familiar->atendido,
    // o que a Fase 2 precisa pra sortear um FAMILIAR como AttendancePeople/
    // testemunha de uma Occurrence).
    const familiaresByAtendido = {};
    for (const plan of relationPlans) {
        const atendidoId = plan.atendido.row.id;
        const familiarId = plan.familiar.row.id;
        (familiaresByAtendido[atendidoId] ??= []).push(familiarId);
    }
    // Atendidos que moram no mesmo household (irmaos, por exemplo) - usado
    // pela Fase 2 pra sortear um segundo atendido (ATENDIDO_SECUNDARIO) no
    // mesmo caso.
    const householdSiblingsByAtendido = {};
    const atendidoIdSet = new Set(allAtendidos.map((s) => s.row.id));
    for (const household of households) {
        const atendidosInHousehold = household.memberIds.filter((id) => atendidoIdSet.has(id));
        if (atendidosInHousehold.length < 2)
            continue;
        for (const id of atendidosInHousehold) {
            householdSiblingsByAtendido[id] = atendidosInHousehold.filter((other) => other !== id);
        }
    }
    return {
        groups: groupIds,
        atendidosAtivos: atendidosAtivos.map((s) => s.row.id),
        atendidosDesligados: atendidosDesligados.map((s) => s.row.id),
        atendidosEmEspera: atendidosEmEspera.map((s) => s.row.id),
        familiares: familiares.map((s) => s.row.id),
        funcionarios: funcionarios.map((s) => s.row.id),
        parceiros: parceiros.map((s) => s.row.id),
        voluntarios: voluntarios.map((s) => s.row.id),
        oficineiros: oficineiros.map((s) => s.row.id),
        doadores: doadores.map((s) => s.row.id),
        assistentesSociais: assistentesSociais.map((s) => s.row.id),
        psicologas: psicologas.map((s) => s.row.id),
        cycleAssignments,
        cycleMigrations,
        cycleExits,
        familiaresByAtendido,
        householdSiblingsByAtendido,
    };
}
//# sourceMappingURL=people-fase1.js.map