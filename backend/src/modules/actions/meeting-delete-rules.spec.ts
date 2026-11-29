import { meetingHasRecords } from './meeting-delete-rules';

function baseMeeting() {
  return {
    status: 'SCHEDULED',
    notes: null,
    planHtml: null,
    executedHtml: null,
    conclusionHtml: null,
    photoPaths: null,
  };
}

describe('meetingHasRecords', () => {
  it('nao tem registro quando esta agendado, sem presenca e sem nenhum campo preenchido', () => {
    expect(meetingHasRecords(baseMeeting(), 0)).toBe(false);
  });

  it('tem registro quando ha presenca lancada', () => {
    expect(meetingHasRecords(baseMeeting(), 1)).toBe(true);
  });

  it('tem registro quando o status ja e DONE', () => {
    expect(meetingHasRecords({ ...baseMeeting(), status: 'DONE' }, 0)).toBe(
      true,
    );
  });

  it('nao conta Encontro ja CANCELED sem mais nenhum dado como tendo registro', () => {
    expect(meetingHasRecords({ ...baseMeeting(), status: 'CANCELED' }, 0)).toBe(
      false,
    );
  });

  it('tem registro quando ha planejamento preenchido', () => {
    expect(
      meetingHasRecords({ ...baseMeeting(), planHtml: '<p>Plano</p>' }, 0),
    ).toBe(true);
  });

  it('tem registro quando ha relato de execucao preenchido', () => {
    expect(
      meetingHasRecords(
        { ...baseMeeting(), executedHtml: '<p>Executado</p>' },
        0,
      ),
    ).toBe(true);
  });

  it('tem registro quando ha conclusao preenchida', () => {
    expect(
      meetingHasRecords(
        { ...baseMeeting(), conclusionHtml: '<p>Concluido</p>' },
        0,
      ),
    ).toBe(true);
  });

  it('nao conta string em branco (so espacos) como registro', () => {
    expect(
      meetingHasRecords({ ...baseMeeting(), notes: '   ', planHtml: '  ' }, 0),
    ).toBe(false);
  });

  it('tem registro quando ha pelo menos 1 foto', () => {
    expect(
      meetingHasRecords({ ...baseMeeting(), photoPaths: ['foto.jpg'] }, 0),
    ).toBe(true);
  });

  it('nao conta lista de fotos vazia como registro', () => {
    expect(meetingHasRecords({ ...baseMeeting(), photoPaths: [] }, 0)).toBe(
      false,
    );
  });
});
