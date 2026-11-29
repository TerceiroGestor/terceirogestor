/**
 * Fase 12 do plano de Oficinas/Percursos (cancelar em vez de excluir): um
 * Encontro com registro - presenca, planejamento, relato de
 * execucao/conclusao ou foto - nao pode mais ser apagado de verdade
 * (RT-04/D-06 das jornadas). So segue pra exclusao real quando nao ha
 * absolutamente nenhum registro.
 */
export type MeetingRecordCheckInput = {
  status: string;
  notes?: string | null;
  planHtml?: string | null;
  executedHtml?: string | null;
  conclusionHtml?: string | null;
  photoPaths?: unknown;
};

export function meetingHasRecords(
  meeting: MeetingRecordCheckInput,
  attendanceCount: number,
): boolean {
  return (
    attendanceCount > 0 ||
    meeting.status === 'DONE' ||
    Boolean(meeting.notes?.trim()) ||
    Boolean(meeting.planHtml?.trim()) ||
    Boolean(meeting.executedHtml?.trim()) ||
    Boolean(meeting.conclusionHtml?.trim()) ||
    (Array.isArray(meeting.photoPaths) && meeting.photoPaths.length > 0)
  );
}
