import { buildEixoWhere } from './eixos.service';
import { ListEixosQueryDto } from './dto/list-eixos-query.dto';

function buildQuery(
  overrides: Partial<ListEixosQueryDto> = {},
): ListEixosQueryDto {
  return Object.assign(new ListEixosQueryDto(), overrides);
}

describe('buildEixoWhere', () => {
  it('sempre filtra por tenantId, mesmo sem nenhum outro filtro', () => {
    const where = buildEixoWhere({ tenantId: 'tenant-a', query: buildQuery() });

    expect(where.tenantId).toBe('tenant-a');
    expect(where.isActive).toBeUndefined();
    expect(where.OR).toBeUndefined();
  });

  it('filtra por isActive quando informado na query', () => {
    const where = buildEixoWhere({
      tenantId: 'tenant-a',
      query: buildQuery({ isActive: 'true' }),
    });

    expect(where.isActive).toBe(true);
  });

  it('busca livre procura em name e description, nunca vazando pra outro tenant', () => {
    const where = buildEixoWhere({
      tenantId: 'tenant-a',
      query: buildQuery({ q: 'esporte' }),
    });

    expect(where.tenantId).toBe('tenant-a');
    expect(where.OR).toEqual([
      { name: { contains: 'esporte', mode: 'insensitive' } },
      { description: { contains: 'esporte', mode: 'insensitive' } },
    ]);
  });

  it('ignora busca livre em branco', () => {
    const where = buildEixoWhere({
      tenantId: 'tenant-a',
      query: buildQuery({ q: '   ' }),
    });

    expect(where.OR).toBeUndefined();
  });
});
