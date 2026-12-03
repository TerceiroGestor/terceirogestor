import { resolveGroupDrivenAccess } from './group-driven-access';

describe('resolveGroupDrivenAccess', () => {
  it('sem Grupos vinculados - sem acesso', () => {
    expect(resolveGroupDrivenAccess(new Set(['g1']), [])).toBe(false);
  });

  it('1 Grupo vinculado, pessoa ativa nele - tem acesso', () => {
    expect(resolveGroupDrivenAccess(new Set(['g1']), ['g1'])).toBe(true);
  });

  it('1 Grupo vinculado, pessoa nao ativa nele - sem acesso', () => {
    expect(resolveGroupDrivenAccess(new Set(['g2']), ['g1'])).toBe(false);
  });

  it('varios Grupos vinculados, so 1 ativo - ainda tem acesso', () => {
    expect(resolveGroupDrivenAccess(new Set(['g2']), ['g1', 'g2', 'g3'])).toBe(
      true,
    );
  });

  it('varios Grupos vinculados, nenhum ativo - sem acesso', () => {
    expect(
      resolveGroupDrivenAccess(new Set(['g4', 'g5']), ['g1', 'g2', 'g3']),
    ).toBe(false);
  });

  it('pessoa sem nenhum Grupo ativo - sem acesso mesmo com Grupos vinculados', () => {
    expect(resolveGroupDrivenAccess(new Set(), ['g1', 'g2'])).toBe(false);
  });
});
