const { createPrismaClientFromEnv } = require('./prisma-runtime');

// Fase 2 do plano de Oficinas/Percursos (decisao 7 - matricula
// materializada + cascata automatica). Backfill de dados que ficaram
// obsoletos ANTES desta fase existir: ate agora, sair/entrar de um
// Grupo nunca reconciliava `ProjectEnrollment` (nivel Projeto) nem
// `ProjectActionPeopleParticipation` (nivel Oficina) automaticamente -
// so o botao manual "Matricular/revisar membros" cobria o nivel
// Projeto, e so pra 1 Grupo por vez. Depois deste script, a cascata
// automatica em `people-groups.service.ts` mantem tudo sincronizado -
// este script so corrige o que ja tinha dessincronizado antes dela
// existir. Roda 1x manualmente (`npm run reconcile:group-enrollments`),
// nao e automatico.
//
// Acesso por QUALQUER Grupo vinculado (nao so 1) - mesmo raciocinio de
// `resolveGroupDrivenAccess` (people-groups/group-driven-access.ts) -
// ja garantido pela query (`peopleGroupId: { in: linkedGroupIds }`),
// sem precisar reimplementar a interseccao aqui.

async function reconcileProjectLevel(prisma) {
  const links = await prisma.projectPeopleGroup.findMany({
    where: { participationKind: 'PARTICIPANT' },
    select: { tenantId: true, projectId: true, peopleGroupId: true },
  });
  if (!links.length) return { created: 0, ended: 0 };

  const groupsByProject = new Map();
  for (const link of links) {
    const key = `${link.tenantId}:${link.projectId}`;
    if (!groupsByProject.has(key)) {
      groupsByProject.set(key, {
        tenantId: link.tenantId,
        projectId: link.projectId,
        groupIds: new Set(),
      });
    }
    groupsByProject.get(key).groupIds.add(link.peopleGroupId);
  }

  let created = 0;
  let ended = 0;

  for (const { tenantId, projectId, groupIds } of groupsByProject.values()) {
    const linkedGroupIds = Array.from(groupIds);

    const activeParticipations = await prisma.peopleGroupParticipation.findMany(
      {
        where: {
          tenantId,
          peopleGroupId: { in: linkedGroupIds },
          isActive: true,
          deletedAt: null,
        },
        select: { personId: true },
      },
    );
    const personIdsWithAccess = new Set(
      activeParticipations.map((row) => row.personId),
    );

    const activeEnrollments = await prisma.projectEnrollment.findMany({
      where: {
        tenantId,
        projectId,
        participationKind: 'PARTICIPANT',
        status: 'ACTIVE',
        deletedAt: null,
      },
      select: { id: true, personId: true },
    });
    const enrollmentByPersonId = new Map(
      activeEnrollments.map((row) => [row.personId, row.id]),
    );

    const candidatePersonIds = new Set([
      ...personIdsWithAccess,
      ...enrollmentByPersonId.keys(),
    ]);

    for (const personId of candidatePersonIds) {
      const hasAccess = personIdsWithAccess.has(personId);
      const existingEnrollmentId = enrollmentByPersonId.get(personId);

      if (hasAccess && !existingEnrollmentId) {
        await prisma.projectEnrollment.create({
          data: {
            tenantId,
            projectId,
            personId,
            status: 'ACTIVE',
            participationKind: 'PARTICIPANT',
            role: 'PUBLICO_ATENDIDO',
            startsAt: new Date(),
          },
        });
        created += 1;
      } else if (!hasAccess && existingEnrollmentId) {
        await prisma.projectEnrollment.update({
          where: { id: existingEnrollmentId },
          data: { status: 'ENDED', endsAt: new Date() },
        });
        ended += 1;
      }
    }
  }

  return { created, ended };
}

async function reconcileActivityLevel(prisma) {
  const links = await prisma.activityPeopleGroup.findMany({
    where: { participationKind: 'PARTICIPANT' },
    select: { tenantId: true, actionId: true, peopleGroupId: true },
  });
  if (!links.length) return { created: 0, ended: 0 };

  const groupsByActivity = new Map();
  for (const link of links) {
    const key = `${link.tenantId}:${link.actionId}`;
    if (!groupsByActivity.has(key)) {
      groupsByActivity.set(key, {
        tenantId: link.tenantId,
        actionId: link.actionId,
        groupIds: new Set(),
      });
    }
    groupsByActivity.get(key).groupIds.add(link.peopleGroupId);
  }

  let created = 0;
  let ended = 0;

  for (const { tenantId, actionId, groupIds } of groupsByActivity.values()) {
    const linkedGroupIds = Array.from(groupIds);

    const activeParticipations = await prisma.peopleGroupParticipation.findMany(
      {
        where: {
          tenantId,
          peopleGroupId: { in: linkedGroupIds },
          isActive: true,
          deletedAt: null,
        },
        select: { personId: true },
      },
    );
    const personIdsWithAccess = new Set(
      activeParticipations.map((row) => row.personId),
    );

    const activeParticipationRows =
      await prisma.projectActionPeopleParticipation.findMany({
        where: {
          tenantId,
          actionId,
          participationKind: 'PARTICIPANT',
          isActive: true,
          deletedAt: null,
        },
        select: { id: true, personId: true },
      });
    const participationByPersonId = new Map(
      activeParticipationRows.map((row) => [row.personId, row.id]),
    );

    const candidatePersonIds = new Set([
      ...personIdsWithAccess,
      ...participationByPersonId.keys(),
    ]);

    const activity = await prisma.activity.findFirst({
      where: { id: actionId, tenantId },
      select: { projectId: true },
    });
    if (!activity) continue;

    for (const personId of candidatePersonIds) {
      const hasAccess = personIdsWithAccess.has(personId);
      const existingParticipationId = participationByPersonId.get(personId);

      if (hasAccess && !existingParticipationId) {
        const enrollment = await prisma.projectEnrollment.findFirst({
          where: {
            tenantId,
            projectId: activity.projectId,
            personId,
            participationKind: 'PARTICIPANT',
            status: 'ACTIVE',
            deletedAt: null,
          },
          select: { id: true },
        });

        await prisma.projectActionPeopleParticipation.create({
          data: {
            tenantId,
            actionId,
            personId,
            enrollmentId: enrollment ? enrollment.id : null,
            participationKind: 'PARTICIPANT',
            role: 'PARTICIPANTE',
            activeKey: `${actionId}:${personId}:PARTICIPANT:PARTICIPANTE`,
            isActive: true,
            startsAt: new Date(),
          },
        });
        created += 1;
      } else if (!hasAccess && existingParticipationId) {
        await prisma.projectActionPeopleParticipation.update({
          where: { id: existingParticipationId },
          data: {
            isActive: false,
            activeKey: null,
            endsAt: new Date(),
            deletedAt: new Date(),
          },
        });
        ended += 1;
      }
    }
  }

  return { created, ended };
}

async function main() {
  const prisma = createPrismaClientFromEnv();

  try {
    const projectResult = await reconcileProjectLevel(prisma);
    const activityResult = await reconcileActivityLevel(prisma);

    // eslint-disable-next-line no-console
    console.log(
      `[reconcile-group-enrollments] Done. project: created=${projectResult.created} ended=${projectResult.ended}; activity: created=${activityResult.created} ended=${activityResult.ended}`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('[reconcile-group-enrollments] Failed:', err);
  process.exitCode = 1;
});
