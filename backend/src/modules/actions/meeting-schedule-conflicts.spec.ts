import {
  matchBulkScheduleConflicts,
  timeRangesOverlap,
  type FacilitadorConflictCandidate,
  type PersonWarningCandidate,
  type ScheduleConflictCandidate,
} from './meeting-schedule-conflicts';

function at(hour: number, minute = 0) {
  return new Date(2026, 11, 1, hour, minute, 0, 0);
}

function atDay(day: number, hour: number, minute = 0) {
  return new Date(2026, 11, day, hour, minute, 0, 0);
}

describe('timeRangesOverlap', () => {
  it('conflita quando os intervalos se cruzam parcialmente', () => {
    expect(timeRangesOverlap(at(9), at(10), at(9, 30), at(11))).toBe(true);
  });

  it('conflita quando um intervalo contem o outro inteiro', () => {
    expect(timeRangesOverlap(at(9), at(12), at(10), at(11))).toBe(true);
  });

  it('nao conflita quando um termina exatamente quando o outro comeca', () => {
    expect(timeRangesOverlap(at(9), at(10), at(10), at(11))).toBe(false);
  });

  it('nao conflita quando os intervalos nao se tocam', () => {
    expect(timeRangesOverlap(at(9), at(10), at(14), at(15))).toBe(false);
  });

  it('endTime nulo e tratado como instante - conflita so se cair dentro do outro intervalo', () => {
    expect(timeRangesOverlap(at(9, 30), null, at(9), at(10))).toBe(true);
  });

  it('endTime nulo nao conflita com um intervalo que ja terminou', () => {
    expect(timeRangesOverlap(at(11), null, at(9), at(10))).toBe(false);
  });

  it('dois instantes (ambos sem endTime) nunca conflitam entre si - intervalo de duracao zero, sem dado pra provar sobreposicao', () => {
    expect(timeRangesOverlap(at(9), null, at(9), null)).toBe(false);
    expect(timeRangesOverlap(at(9), null, at(9, 1), null)).toBe(false);
  });
});

describe('matchBulkScheduleConflicts', () => {
  const dateKeys = new Set(['2026-12-01', '2026-12-08']);
  const proposedByDate = new Map([
    ['2026-12-01', { startTime: atDay(1, 9), endTime: atDay(1, 10) }],
    ['2026-12-08', { startTime: atDay(8, 9), endTime: atDay(8, 10) }],
  ]);

  it('sem candidatos, nenhuma data bloqueada ou com aviso', () => {
    const result = matchBulkScheduleConflicts({
      dateKeys,
      proposedByDate,
      salaCandidates: [],
      facilitadorCandidates: [],
      personCandidates: [],
    });
    expect(result.blockedDates.size).toBe(0);
    expect(result.warningsByDate.size).toBe(0);
  });

  it('bloqueia so a data com conflito de sala, nao as outras datas geradas', () => {
    const salaCandidates: ScheduleConflictCandidate[] = [
      {
        dateKey: '2026-12-01',
        startTime: atDay(1, 9, 30),
        endTime: atDay(1, 10, 30),
        title: 'Outro Encontro',
      },
    ];
    const result = matchBulkScheduleConflicts({
      dateKeys,
      proposedByDate,
      salaCandidates,
      facilitadorCandidates: [],
      personCandidates: [],
    });
    expect(result.blockedDates.get('2026-12-01')).toContain(
      'Sala ja reservada',
    );
    expect(result.blockedDates.has('2026-12-08')).toBe(false);
  });

  it('bloqueia a data com conflito de facilitador', () => {
    const facilitadorCandidates: FacilitadorConflictCandidate[] = [
      {
        dateKey: '2026-12-08',
        startTime: atDay(8, 9, 30),
        endTime: atDay(8, 10, 30),
        title: 'Outro Encontro',
        fullName: 'Fulano',
      },
    ];
    const result = matchBulkScheduleConflicts({
      dateKeys,
      proposedByDate,
      salaCandidates: [],
      facilitadorCandidates,
      personCandidates: [],
    });
    expect(result.blockedDates.get('2026-12-08')).toContain('Fulano');
  });

  it('gera aviso (nao bloqueio) pra conflito de pessoa entre projetos', () => {
    const personCandidates: PersonWarningCandidate[] = [
      {
        dateKey: '2026-12-01',
        startTime: atDay(1, 9, 30),
        endTime: atDay(1, 10, 30),
        title: 'Outro Encontro',
        personId: 'p1',
        fullName: 'Fulana',
      },
    ];
    const result = matchBulkScheduleConflicts({
      dateKeys,
      proposedByDate,
      salaCandidates: [],
      facilitadorCandidates: [],
      personCandidates,
    });
    expect(result.blockedDates.size).toBe(0);
    expect(result.warningsByDate.get('2026-12-01')).toEqual([
      expect.stringContaining('Fulana'),
    ]);
  });

  it('nao duplica aviso da mesma pessoa na mesma data (2 participacoes diferentes)', () => {
    const personCandidates: PersonWarningCandidate[] = [
      {
        dateKey: '2026-12-01',
        startTime: atDay(1, 9, 30),
        endTime: atDay(1, 10, 30),
        title: 'Encontro A',
        personId: 'p1',
        fullName: 'Fulana',
      },
      {
        dateKey: '2026-12-01',
        startTime: atDay(1, 9, 30),
        endTime: atDay(1, 10, 30),
        title: 'Encontro A',
        personId: 'p1',
        fullName: 'Fulana',
      },
    ];
    const result = matchBulkScheduleConflicts({
      dateKeys,
      proposedByDate,
      salaCandidates: [],
      facilitadorCandidates: [],
      personCandidates,
    });
    expect(result.warningsByDate.get('2026-12-01')).toHaveLength(1);
  });

  it('ignora candidato cujo dateKey nao esta no conjunto de datas geradas', () => {
    const salaCandidates: ScheduleConflictCandidate[] = [
      {
        dateKey: '2026-12-15',
        startTime: atDay(15, 9),
        endTime: atDay(15, 10),
        title: 'Fora do periodo gerado',
      },
    ];
    const result = matchBulkScheduleConflicts({
      dateKeys,
      proposedByDate,
      salaCandidates,
      facilitadorCandidates: [],
      personCandidates: [],
    });
    expect(result.blockedDates.size).toBe(0);
  });

  it('nao sobrescreve o primeiro motivo de bloqueio da mesma data', () => {
    const salaCandidates: ScheduleConflictCandidate[] = [
      {
        dateKey: '2026-12-01',
        startTime: atDay(1, 9, 30),
        endTime: atDay(1, 10, 30),
        title: 'Conflito de sala',
      },
    ];
    const facilitadorCandidates: FacilitadorConflictCandidate[] = [
      {
        dateKey: '2026-12-01',
        startTime: atDay(1, 9, 30),
        endTime: atDay(1, 10, 30),
        title: 'Conflito de facilitador',
        fullName: 'Fulano',
      },
    ];
    const result = matchBulkScheduleConflicts({
      dateKeys,
      proposedByDate,
      salaCandidates,
      facilitadorCandidates,
      personCandidates: [],
    });
    expect(result.blockedDates.get('2026-12-01')).toContain(
      'Sala ja reservada',
    );
  });
});
