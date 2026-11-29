import { buildPendenciaWhere } from './pendencias.service';
import { ListPendenciasQueryDto } from './dto/list-pendencias-query.dto';

function buildQuery(
  overrides: Partial<ListPendenciasQueryDto> = {},
): ListPendenciasQueryDto {
  return Object.assign(new ListPendenciasQueryDto(), overrides);
}

describe('buildPendenciaWhere', () => {
  it('sempre filtra por tenantId, mesmo sem nenhum outro filtro', () => {
    const where = buildPendenciaWhere({
      tenantId: 'tenant-a',
      query: buildQuery(),
    });

    expect(where.tenantId).toBe('tenant-a');
    expect(where.status).toBeUndefined();
    expect(where.tipo).toBeUndefined();
    expect(where.assignedToUserId).toBeUndefined();
  });

  it('filtra por status, tipo e responsavel quando informados', () => {
    const where = buildPendenciaWhere({
      tenantId: 'tenant-a',
      query: buildQuery({
        status: 'ABERTA',
        tipo: 'OCORRENCIA_REQUER_ATENCAO_SOCIAL',
        assignedToUserId: 'user-1',
      }),
    });

    expect(where.status).toBe('ABERTA');
    expect(where.tipo).toBe('OCORRENCIA_REQUER_ATENCAO_SOCIAL');
    expect(where.assignedToUserId).toBe('user-1');
  });

  it('busca livre procura em title e description', () => {
    const where = buildPendenciaWhere({
      tenantId: 'tenant-a',
      query: buildQuery({ q: 'faixa etaria' }),
    });

    expect(where.OR).toEqual([
      { title: { contains: 'faixa etaria', mode: 'insensitive' } },
      { description: { contains: 'faixa etaria', mode: 'insensitive' } },
    ]);
  });

  it('ignora busca livre em branco', () => {
    const where = buildPendenciaWhere({
      tenantId: 'tenant-a',
      query: buildQuery({ q: '   ' }),
    });

    expect(where.OR).toBeUndefined();
  });
});
