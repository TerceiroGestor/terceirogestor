import { calculateAge } from './age';

describe('calculateAge', () => {
  it('calcula a idade quando o aniversario do ano ja passou', () => {
    expect(calculateAge(new Date(2015, 2, 10), new Date(2026, 5, 1))).toBe(11);
  });

  it('calcula a idade quando o aniversario do ano ainda nao chegou', () => {
    expect(calculateAge(new Date(2015, 8, 10), new Date(2026, 5, 1))).toBe(10);
  });

  it('calcula a idade certa no proprio dia do aniversario', () => {
    expect(calculateAge(new Date(2015, 5, 1), new Date(2026, 5, 1))).toBe(11);
  });

  it('nunca retorna idade negativa (nascimento no futuro)', () => {
    expect(calculateAge(new Date(2030, 0, 1), new Date(2026, 5, 1))).toBe(0);
  });

  it('usa a data atual quando atDate nao e informado', () => {
    const today = new Date();
    const birthDate = new Date(
      today.getFullYear() - 20,
      today.getMonth(),
      today.getDate(),
    );
    expect(calculateAge(birthDate)).toBe(20);
  });
});
