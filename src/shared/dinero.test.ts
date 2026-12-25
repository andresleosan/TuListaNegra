import { expect, test } from 'vitest';
import { aPesos, editarPesos, formatoCOP, MONTO_MAXIMO_COP } from './dinero';

test('interpreta los ceros de centavos sin multiplicar el monto pegado', () => {
  expect(aPesos('$ 5.000,00')).toBe(5_000);
  expect(aPesos('1000,00')).toBe(1_000);
  expect(editarPesos('$ 5.000,00', '', { inputType: 'insertFromPaste' })).toBe('5.000');
});

test.each(['-500', '−$ 5.000', '+500', '5.000,01', '5,000', '500.50', '1.2.3', '1 2', '12e3', '1.0000'])('rechaza %s sin convertirlo en otro monto', (texto) => {
  expect(aPesos(texto)).toBeNaN();
  expect(editarPesos(texto, '1.000', { inputType: 'insertFromPaste' })).toBe(texto);
});

test('añadir o borrar un dígito vuelve a agrupar los miles sin interpretar el texto pegado como una tecla', () => {
  expect(editarPesos('1.0000', '1.000', { inputType: 'insertText', data: '0' })).toBe('10.000');
  expect(editarPesos('10.00', '10.000', { inputType: 'deleteContentBackward' })).toBe('1.000');
  expect(editarPesos('1.00', '1.000', { inputType: 'deleteContentBackward' })).toBe('100');
  expect(editarPesos('-5', '-', { inputType: 'insertText', data: '5' })).toBe('-5');
  expect(editarPesos('12.34', '', { inputType: 'insertText', data: '12.34' })).toBe('12.34');
});

test('escribir la coma y tres ceros no convierte una cantidad ambigua en otra válida', () => {
  for (const entrada of ['5,000', '5.000,000']) {
    let texto = '';
    for (const data of entrada) texto = editarPesos(texto + data, texto, { inputType: 'insertText', data });
    expect(texto).toBe(entrada);
    expect(aPesos(texto)).toBeNaN();
  }
});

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
