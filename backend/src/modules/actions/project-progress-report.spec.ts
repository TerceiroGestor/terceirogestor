import {
  computeAverageScore,
  computeCompletionPercent,
} from './project-progress-report';

describe('computeCompletionPercent', () => {
  it('sem Encontros - null', () => {
    expect(computeCompletionPercent(0, 0, 0)).toBeNull();
  });

  it('tudo cancelado - denominador zero, null', () => {
    expect(computeCompletionPercent(0, 5, 5)).toBeNull();
  });

  it('tudo realizado - 100%', () => {
    expect(computeCompletionPercent(5, 0, 5)).toBe(100);
  });

  it('parcial com arredondamento', () => {
    expect(computeCompletionPercent(1, 0, 3)).toBe(33);
  });

  it('cancelados saem do denominador', () => {
    // 2 feitos de 4 validos (1 cancelado nao conta) = 50%, nao 2/5=40%
    expect(computeCompletionPercent(2, 1, 5)).toBe(50);
  });
});

describe('computeAverageScore', () => {
  it('lista vazia - null (sem avaliacoes, nunca zero)', () => {
    expect(computeAverageScore([])).toBeNull();
  });

  it('media simples', () => {
    expect(computeAverageScore([3, 4, 5])).toBe(4);
  });

  it('1 nota so', () => {
    expect(computeAverageScore([2])).toBe(2);
  });
});
