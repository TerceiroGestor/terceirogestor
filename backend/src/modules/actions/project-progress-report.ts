/**
 * Fase 17 do plano de Oficinas/Percursos (Acompanhamento): nucleo
 * puro, sem Prisma, reaproveitado pelos relatorios de andamento (J7-01)
 * e avanco por Percurso (J7-04). `null` sempre que o denominador for
 * zero/nao houver nota - nunca 0 (decisao da jornada J7-04: "sem
 * avaliacoes" deve aparecer como tal).
 */

export function computeCompletionPercent(
  done: number,
  canceled: number,
  total: number,
): number | null {
  const validTotal = total - canceled;
  if (validTotal <= 0) return null;
  return Math.round((done / validTotal) * 100);
}

export function computeAverageScore(scores: number[]): number | null {
  if (scores.length === 0) return null;
  return scores.reduce((sum, score) => sum + score, 0) / scores.length;
}
