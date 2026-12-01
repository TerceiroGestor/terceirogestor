import { buildSalaWhere } from './salas.service';
import { ListSalasQueryDto } from './dto/list-salas-query.dto';

function buildQuery(
  overrides: Partial<ListSalasQueryDto> = {},
): ListSalasQueryDto {
  return Object.assign(new ListSalasQueryDto(), overrides);
}

describe('buildSalaWhere', () => {
  it('sempre filtra por tenantId, mesmo sem nenhum outro filtro', () => {
    const where = buildSalaWhere({
      tenantId: 'tenant-a',
      query: buildQuery(),
    });

    expect(where.tenantId).toBe('tenant-a');
    expect(where.isActive).toBeUndefined();
    expect(where.name).toBeUndefined();
  });

  it('filtra por isActive quando informado na query', () => {
    const where = buildSalaWhere({
      tenantId: 'tenant-a',
      query: buildQuery({ isActive: 'true' }),
    });

    expect(where.isActive).toBe(true);
  });

  it('busca livre procura em name, nunca vazando pra outro tenant', () => {
    const where = buildSalaWhere({
      tenantId: 'tenant-a',
      query: buildQuery({ q: 'auditorio' }),
    });

    expect(where.tenantId).toBe('tenant-a');
    expect(where.name).toEqual({ contains: 'auditorio', mode: 'insensitive' });
  });

  it('ignora busca livre em branco', () => {
    const where = buildSalaWhere({
      tenantId: 'tenant-a',
      query: buildQuery({ q: '   ' }),
    });

    expect(where.name).toBeUndefined();
  });
});
