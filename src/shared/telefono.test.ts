import { expect, test } from 'vitest';
import { errorTelefono, formatoTelefono, normalizarTelefono, normalizarTelefonoCO, PAISES, partirTelefono } from './telefono';

test.each([
  ['3001234567', '+573001234567'],
  ['300 123 4567', '+573001234567'],
  ['+57 300 123 4567', '+573001234567'],
  ['+573001234567', '+573001234567'],
  ['57 300 123 4567', '+573001234567'],
  ['(300) 123-4567', '+573001234567'],
  ['300.123.4567', '+573001234567'],
  ['  321 555 0199 ', '+573215550199'],
])('acepta «%s» y lo deja en E.164', (entrada, esperado) => {
  expect(normalizarTelefonoCO(entrada)).toBe(esperado);
});

test.each([
  ['', 'vacío'],
  ['300123456', 'le falta un dígito'],
  ['30012345678', 'le sobra un dígito'],
  ['6012345678', 'fijo de Bogotá, no celular'],
  ['2001234567', 'no empieza por 3'],
  ['+1 300 123 4567', 'otro país'],
  ['+58 300 123 4567', 'otro país'],
  ['++573001234567', 'dos signos +'],
  ['57+3001234567', 'el + en mal sitio'],
  ['300 123 456a', 'con letras'],
  ['３００１２３４５６７', 'dígitos de ancho completo'],
])('rechaza «%s» (%s)', (entrada) => {
  expect(normalizarTelefonoCO(entrada)).toBeNull();
});

test.each([
  ['ES', '612 345 678', '+34612345678'],
  ['ES', '+34 612 345 678', '+34612345678'],
  ['ES', '34612345678', '+34612345678'],
  ['US', '(305) 123-4567', '+13051234567'],
  ['US', '1 305 123 4567', '+13051234567'],
  ['VE', '0414 123 4567', '+584141234567'],
  ['VE', '+58 (0)414 123 4567', '+584141234567'],
  ['EC', '099 123 4567', '+593991234567'],
  ['EC', '593 99 123 4567', '+593991234567'],
  ['PA', '6123 4567', '+50761234567'],
  ['BR', '011 91234 5678', '+5511912345678'],
  ['MX', '55 1234 5678', '+525512345678'],
  ['CO', '57 300 123 4567', '+573001234567'],
  ['AR', '11 1234 5678', '+5491112345678'],
  ['AR', '011 1234 5678', '+5491112345678'],
  ['AR', '+54 9 11 1234 5678', '+5491112345678'],
  ['AR', '+54 11 1234 5678', '+5491112345678'],
  ['AR', '54 9 11 1234 5678', '+5491112345678'],
  ['AR', '351 123 4567', '+5493511234567'],
])('%s: acepta «%s» y lo deja en E.164', (iso, entrada, esperado) => {
  expect(normalizarTelefono(iso, entrada)).toBe(esperado);
});

test.each([
  ['ES', '612 345 67', 'le falta un dígito'],
  ['ES', '+57 612 345 678', 'prefijo de otro país'],
  ['ES', '612 345 678 9', 'le sobra un dígito'],
  ['US', '305 123 456', 'le falta un dígito'],
  ['CO', '612 345 678', 'número español con país Colombia'],
  ['PA', '+34 6123 4567', 'prefijo de otro país'],
  ['AR', '11 1234 567', 'le falta un dígito'],
  ['AR', '11 15 1234 5678', 'con el 15 de celular: se escribe sin él'],
  ['XX', '612 345 678', 'país que no existe'],
  ['ES', '612 345 67a', 'con letras'],
])('%s: rechaza «%s» (%s)', (iso, entrada) => {
  expect(normalizarTelefono(iso, entrada)).toBeNull();
});

test('todo número que sale de la lista cumple el E.164 que exige el servidor', () => {
  for (const p of PAISES) {
    const nacional = (p.empieza ?? '6').padEnd(p.largo[0], '5');
    const e164 = normalizarTelefono(p.iso, nacional);
    expect(e164, p.iso).toMatch(/^\+[1-9]\d{7,14}$/);
    expect(partirTelefono(e164!)?.pais.iso, p.iso).toBe(p.iso);
  }
});

test('formato y errores por país', () => {
  expect(formatoTelefono('+573001234567')).toBe('+57 300 123 4567');
  expect(formatoTelefono('+34612345678')).toBe('+34 612345678');
  expect(formatoTelefono('+5491112345678')).toBe('+54 9 1112345678');
  expect(partirTelefono('+5491112345678')?.nacional).toBe('1112345678');
  expect(formatoTelefono('+999123')).toBe('+999123');
  expect(errorTelefono('CO')).toBe('Debe ser un celular de Colombia: 10 dígitos que empiezan por 3. Ejemplo: 300 123 4567.');
  expect(errorTelefono('ES')).toBe('Escribe el celular como se marca en España, sin el +34. Ejemplo: 612 345 678.');
});
