/**
 * Fase 2 do plano de Oficinas/Percursos (decisao 7, matricula
 * materializada + cascata automatica): uma pessoa continua com acesso
 * a um Projeto/Oficina guiado por Grupo se tiver participacao ativa
 * em QUALQUER um dos Grupos vinculados aquele Projeto/Oficina - nao
 * so no Grupo que acabou de mudar. Sem essa checagem, sair de um
 * Grupo encerraria o acesso mesmo que outro Grupo vinculado ao mesmo
 * Projeto/Oficina ainda cubra a pessoa (bug real encontrado na funcao
 * manual `syncPeopleGroupEnrollments`, corrigido junto nesta fase).
 */
export function resolveGroupDrivenAccess(
  personActiveGroupIds: Set<string>,
  linkedGroupIds: string[],
): boolean {
  return linkedGroupIds.some((groupId) => personActiveGroupIds.has(groupId));
}
