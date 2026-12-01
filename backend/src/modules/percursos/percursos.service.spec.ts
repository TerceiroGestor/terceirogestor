import { buildPercursoWhere } from './percursos.service';
import { ListPercursosQueryDto } from './dto/list-percursos-query.dto';

function buildQuery(
  overrides: Partial<ListPercursosQueryDto> = {},
): ListPercursosQueryDto {
  return Object.assign(new ListPercursosQueryDto(), overrides);
}

describe('buildPercursoWhere', () => {
  it('sempre filtra por tenantId, mesmo sem nenhum outro filtro', () => {
    const where = buildPercursoWhere({
      tenantId: 'tenant-a',
      query: buildQuery(),
    });

    expect(where.tenantId).toBe('tenant-a');
    expect(where.eixoId).toBeUndefined();
    expect(where.isActive).toBeUndefined();
    expect(where.OR).toBeUndefined();
  });

  it('filtra por eixoId quando informado na query', () => {
    const where = buildPercursoWhere({
      tenantId: 'tenant-a',
      query: buildQuery({ eixoId: 'eixo-1' }),
    });

    expect(where.eixoId).toBe('eixo-1');
  });

  it('filtra por isActive quando informado na query', () => {
    const where = buildPercursoWhere({
      tenantId: 'tenant-a',
      query: buildQuery({ isActive: 'true' }),
    });

    expect(where.isActive).toBe(true);
  });

  it('busca livre procura em name e description, nunca vazando pra outro tenant', () => {
    const where = buildPercursoWhere({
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
    const where = buildPercursoWhere({
      tenantId: 'tenant-a',
      query: buildQuery({ q: '   ' }),
    });

    expect(where.OR).toBeUndefined();
  });
});
