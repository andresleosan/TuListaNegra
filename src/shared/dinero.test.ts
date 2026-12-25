import { expect, test } from 'vitest';
import { aPesos, formatoCOP, MONTO_MAXIMO_COP } from './dinero';

test('el lector de montos respeta los miles, los ceros iniciales y los dígitos que superan el máximo', () => {
  expect(aPesos('')).toBe(0);
  expect(aPesos('0')).toBe(0);
  expect(aPesos('$ 005.000')).toBe(5_000);
  expect(aPesos('000000000000005000')).toBe(5_000);
  expect(aPesos('100.000.000')).toBe(MONTO_MAXIMO_COP);
  expect(aPesos('1.000.000.000')).toBe(1_000_000_000);
  expect(aPesos('1' + '0'.repeat(500))).toBeGreaterThan(MONTO_MAXIMO_COP);
});

test('separa los miles con punto y deja un espacio tras el signo de pesos', () => {
  expect(formatoCOP(49900)).toBe('$ 49.900');
  expect(formatoCOP(0)).toBe('$ 0');
  expect(formatoCOP(999)).toBe('$ 999');
  expect(formatoCOP(1000)).toBe('$ 1.000');
  expect(formatoCOP(1234567)).toBe('$ 1.234.567');
});

test('los negativos llevan el signo menos tipográfico delante del signo de pesos', () => {
  expect(formatoCOP(-5000)).toBe('−$ 5.000');
  expect(formatoCOP(-0)).toBe('$ 0');
});
