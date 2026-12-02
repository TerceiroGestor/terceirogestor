/**
 * Fase 10 do plano de Oficinas/Percursos (Sala + conflitos): comparacao
 * de intervalo de horario na camada de servico (3.3), sem constraint de
 * banco. Usada tanto pro bloqueio de Sala/facilitador quanto pro aviso
 * de pessoa entre projetos (actions.service.ts).
 *
 * `endTime` nulo (Encontro sem horario de termino definido) e tratado
 * como um intervalo de duracao zero (ponto no tempo) - so conflita se
 * cair dentro do intervalo *com duracao* do outro Encontro. Dois
 * Encontros sem `endTime` nunca conflitam entre si, nem no mesmo
 * horario exato: sem duracao registrada dos dois lados, nao ha como
 * provar sobreposicao real - escolha conservadora (nunca "contamina" o
 * resto do dia), nao uma brecha na decisao 10 (que trata do que *e*
 * detectado como conflito, nao do limite do que podemos detectar).
 */
export function timeRangesOverlap(
  aStart: Date,
  aEnd: Date | null,
  bStart: Date,
  bEnd: Date | null,
): boolean {
  const aEndResolved = aEnd ?? aStart;
  const bEndResolved = bEnd ?? bStart;
  return aStart < bEndResolved && bStart < aEndResolved;
}

/// Mensagens de conflito compartilhadas entre checkMeetingScheduleConflicts
/// (Fase 10, singular) e checkBulkMeetingScheduleConflicts (Fase 11,
/// em lote) - mesma copy nos dois fluxos, sem duplicar o template.
export function buildSalaConflictMessage(meetingTitle: string): string {
  return `Sala ja reservada para "${meetingTitle}" nesse horario.`;
}

export function buildFacilitadorConflictMessage(
  fullName: string,
  meetingTitle: string,
): string {
  return `${fullName} ja e facilitador(a) de "${meetingTitle}" nesse horario.`;
}

export function buildPersonWarningMessage(
  fullName: string,
  meetingTitle: string,
): string {
  return `${fullName} tambem esta em "${meetingTitle}" (outro projeto) nesse horario.`;
}

export type ScheduleConflictCandidate = {
  /** toDateOnlyString(scheduledDate) - calculado pelo chamador. */
  dateKey: string;
  startTime: Date;
  endTime: Date | null;
  title: string;
};

export type FacilitadorConflictCandidate = ScheduleConflictCandidate & {
  fullName: string;
};

export type PersonWarningCandidate = ScheduleConflictCandidate & {
  personId: string;
  fullName: string;
};

/**
 * Fase 11 (sub-entrega 1): nucleo puro de checkBulkMeetingScheduleConflicts
 * (actions.service.ts) - so compara/casa candidatos ja buscados, sem
 * tocar Prisma, pra poder ser testado sem mock de banco. `dateKeys`/
 * `proposedByDate` vem das datas REALMENTE geradas (pos excludedDates) -
 * um candidato cujo `dateKey` nao esteja em `dateKeys` e ignorado (pode
 * existir um Encontro no intervalo de calendario num dia da semana que
 * nem foi selecionado). Quando ha mais de 1 motivo de bloqueio pra
 * mesma data (sala e facilitador, por exemplo), so o primeiro
 * encontrado (ordem: sala, depois facilitador) fica registrado.
 */
export function matchBulkScheduleConflicts(params: {
  dateKeys: Set<string>;
  proposedByDate: Map<string, { startTime: Date; endTime: Date | null }>;
  salaCandidates: ScheduleConflictCandidate[];
  facilitadorCandidates: FacilitadorConflictCandidate[];
  personCandidates: PersonWarningCandidate[];
}): {
  blockedDates: Map<string, string>;
  warningsByDate: Map<string, string[]>;
} {
  const blockedDates = new Map<string, string>();
  const warningsByDate = new Map<string, string[]>();

  for (const candidate of params.salaCandidates) {
    if (
      !params.dateKeys.has(candidate.dateKey) ||
      blockedDates.has(candidate.dateKey)
    ) {
      continue;
    }
    const proposed = params.proposedByDate.get(candidate.dateKey);
    if (
      proposed &&
      timeRangesOverlap(
        proposed.startTime,
        proposed.endTime,
        candidate.startTime,
        candidate.endTime,
      )
    ) {
      blockedDates.set(
        candidate.dateKey,
        buildSalaConflictMessage(candidate.title),
      );
    }
  }

  for (const candidate of params.facilitadorCandidates) {
    if (
      !params.dateKeys.has(candidate.dateKey) ||
      blockedDates.has(candidate.dateKey)
    ) {
      continue;
    }
    const proposed = params.proposedByDate.get(candidate.dateKey);
    if (
      proposed &&
      timeRangesOverlap(
        proposed.startTime,
        proposed.endTime,
        candidate.startTime,
        candidate.endTime,
      )
    ) {
      blockedDates.set(
        candidate.dateKey,
        buildFacilitadorConflictMessage(candidate.fullName, candidate.title),
      );
    }
  }

  const warnedByDate = new Map<string, Set<string>>();
  for (const candidate of params.personCandidates) {
    if (!params.dateKeys.has(candidate.dateKey)) continue;
    const proposed = params.proposedByDate.get(candidate.dateKey);
    if (
      !proposed ||
      !timeRangesOverlap(
        proposed.startTime,
        proposed.endTime,
        candidate.startTime,
        candidate.endTime,
      )
    ) {
      continue;
    }
    const warnedForDate =
      warnedByDate.get(candidate.dateKey) ?? new Set<string>();
    if (warnedForDate.has(candidate.personId)) continue;
    warnedForDate.add(candidate.personId);
    warnedByDate.set(candidate.dateKey, warnedForDate);
    const list = warningsByDate.get(candidate.dateKey) ?? [];
    list.push(buildPersonWarningMessage(candidate.fullName, candidate.title));
    warningsByDate.set(candidate.dateKey, list);
  }

  return { blockedDates, warningsByDate };
}
