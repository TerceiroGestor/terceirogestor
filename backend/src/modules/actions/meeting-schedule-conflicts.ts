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
