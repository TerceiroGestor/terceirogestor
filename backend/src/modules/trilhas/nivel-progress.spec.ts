import { computeNivelProgress, type NivelInput } from './nivel-progress';

function nivel(
  partial: Partial<NivelInput> & { id: string; order: number },
): NivelInput {
  return {
    name: `Nivel ${partial.order}`,
    ageMin: null,
    ageMax: null,
    requisitos: [],
    ...partial,
  };
}

describe('computeNivelProgress', () => {
  it('sem niveis - nextNivel e currentNivel nulos', () => {
    const result = computeNivelProgress({
      niveis: [],
      personAge: null,
      averagesByPercursoId: new Map(),
    });
    expect(result.currentNivel).toBeNull();
    expect(result.nextNivel).toBeNull();
    expect(result.niveis).toHaveLength(0);
  });

  it('nivel sem requisito e sem faixa etaria e alcancado direto (vacuamente)', () => {
    const n1 = nivel({ id: 'n1', order: 1 });
    const result = computeNivelProgress({
      niveis: [n1],
      personAge: 10,
      averagesByPercursoId: new Map(),
    });
    expect(result.currentNivel?.id).toBe('n1');
    expect(result.nextNivel).toBeNull();
    expect(result.niveis[0].status).toBe('reached');
  });

  it('requisito nao cumprido trava no nivel certo e tranca os seguintes', () => {
    const n1 = nivel({
      id: 'n1',
      order: 1,
      requisitos: [
        { percursoId: 'p1', percursoName: 'Percurso 1', minAverageScore: 3 },
      ],
    });
    const n2 = nivel({ id: 'n2', order: 2 });
    const result = computeNivelProgress({
      niveis: [n1, n2],
      personAge: 10,
      averagesByPercursoId: new Map([['p1', 2]]),
    });
    expect(result.currentNivel).toBeNull();
    expect(result.nextNivel?.nivel.id).toBe('n1');
    expect(result.niveis[0].status).toBe('current');
    expect(result.niveis[0].requisitos[0]).toMatchObject({
      currentAverage: 2,
      met: false,
    });
    expect(result.niveis[1].status).toBe('locked');
  });

  it('requisito cumprido avanca; o seguinte sem requisito tambem e alcancado', () => {
    const n1 = nivel({
      id: 'n1',
      order: 1,
      requisitos: [
        { percursoId: 'p1', percursoName: 'Percurso 1', minAverageScore: 3 },
      ],
    });
    const n2 = nivel({ id: 'n2', order: 2 });
    const result = computeNivelProgress({
      niveis: [n1, n2],
      personAge: 10,
      averagesByPercursoId: new Map([['p1', 4]]),
    });
    expect(result.currentNivel?.id).toBe('n2');
    expect(result.nextNivel).toBeNull();
    expect(result.niveis[0].status).toBe('reached');
    expect(result.niveis[1].status).toBe('reached');
  });

  it('faixa etaria reprova mesmo com requisito cumprido', () => {
    const n1 = nivel({
      id: 'n1',
      order: 1,
      ageMin: 12,
      ageMax: 17,
      requisitos: [
        { percursoId: 'p1', percursoName: 'Percurso 1', minAverageScore: 3 },
      ],
    });
    const result = computeNivelProgress({
      niveis: [n1],
      personAge: 10,
      averagesByPercursoId: new Map([['p1', 5]]),
    });
    expect(result.currentNivel).toBeNull();
    expect(result.nextNivel?.nivel.id).toBe('n1');
    expect(result.nextNivel?.ageOk).toBe(false);
  });

  it('sem birthDate (personAge nulo) nao bloqueia por faixa etaria', () => {
    const n1 = nivel({ id: 'n1', order: 1, ageMin: 12, ageMax: 17 });
    const result = computeNivelProgress({
      niveis: [n1],
      personAge: null,
      averagesByPercursoId: new Map(),
    });
    expect(result.currentNivel?.id).toBe('n1');
  });

  it('trilha inteira concluida - nextNivel nulo com todos reached', () => {
    const n1 = nivel({ id: 'n1', order: 1 });
    const n2 = nivel({ id: 'n2', order: 2 });
    const n3 = nivel({ id: 'n3', order: 3 });
    const result = computeNivelProgress({
      niveis: [n1, n2, n3],
      personAge: 20,
      averagesByPercursoId: new Map(),
    });
    expect(result.currentNivel?.id).toBe('n3');
    expect(result.nextNivel).toBeNull();
    expect(result.niveis.every((status) => status.status === 'reached')).toBe(
      true,
    );
  });
});
