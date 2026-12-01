import { timeRangesOverlap } from './meeting-schedule-conflicts';

function at(hour: number, minute = 0) {
  return new Date(2026, 11, 1, hour, minute, 0, 0);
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
