// SUS-01 y SUS-02: reglas puras del pago por captura.
import { describe, expect, test } from 'vitest';
import type { EstadoNegocio } from '../shared/acceso';
import { cuentasDePago, elegibleDesbloqueo, tipoDeImagen } from './pagos';

const bytes = (...b: number[]) => new Uint8Array(b);
const ascii = (s: string) => [...s].map((ch) => ch.charCodeAt(0));

describe('elegibleDesbloqueo', () => {
  test.each<[EstadoNegocio, 'PAID' | 'REJECTED' | null, boolean]>([
    // Solo un vencido cuyo último pago revisado no fue rechazado.
    ['EXPIRED_READONLY', null, true],
    ['EXPIRED_READONLY', 'PAID', true],
    ['EXPIRED_READONLY', 'REJECTED', false],
    // Quien ya puede operar no recibe nada.
    ['TRIAL', null, false],
    ['TRIAL', 'PAID', false],
    ['ACTIVE', null, false],
    ['ACTIVE', 'PAID', false],
    ['ACTIVE', 'REJECTED', false],
    ['GRACE_UNLOCK_24H', null, false],
    ['GRACE_UNLOCK_24H', 'PAID', false],
    // El guardián ya impide que un suspendido llegue; la regla lo niega igual.
    ['SUSPENDED_BY_ADMIN', null, false],
    ['SUSPENDED_BY_ADMIN', 'PAID', false],
  ])('%s con último revisado %s → %s', (estado, ultimo, esperado) => {
    expect(elegibleDesbloqueo(estado, ultimo)).toBe(esperado);
  });
});

describe('tipoDeImagen: por firma de bytes', () => {
  test.each<[string, Uint8Array, string | null]>([
    ['JPEG', bytes(0xff, 0xd8, 0xff, 0xe0, 0, 0), 'image/jpeg'],
    ['PNG', bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0), 'image/png'],
    ['WebP', bytes(...ascii('RIFF'), 1, 2, 3, 4, ...ascii('WEBP')), 'image/webp'],
    ['RIFF que no es WebP (WAV)', bytes(...ascii('RIFF'), 1, 2, 3, 4, ...ascii('WAVE')), null],
    ['PNG con la firma cortada', bytes(0x89, 0x50, 0x4e, 0x47), null],
    ['JPEG con la firma cortada', bytes(0xff, 0xd8), null],
    ['GIF', bytes(...ascii('GIF89a')), null],
    ['PDF', bytes(...ascii('%PDF-1.7')), null],
    ['SVG', bytes(...ascii('<svg xmlns="http://www.w3.org/2000/svg"/>')), null],
    ['texto', bytes(...ascii('hola, esto no es una imagen')), null],
    ['vacío', bytes(), null],
  ])('%s', (_nombre, contenido, esperado) => {
    expect(tipoDeImagen(contenido)?.contentType ?? null).toBe(esperado);
  });

  test('la extensión sale del tipo detectado', () => {
    expect(tipoDeImagen(bytes(0xff, 0xd8, 0xff))).toEqual({ ext: 'jpg', contentType: 'image/jpeg' });
    expect(tipoDeImagen(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toEqual({ ext: 'png', contentType: 'image/png' });
    expect(tipoDeImagen(bytes(...ascii('RIFF'), 0, 0, 0, 0, ...ascii('WEBP')))).toEqual({ ext: 'webp', contentType: 'image/webp' });
  });
});

describe('cuentasDePago', () => {
  const cuenta = { banco: 'Banco de prueba', tipo: 'Ahorros', numero: '001 234-567', titular: 'Titular ficticio' };
  const nequi = { ...cuenta, banco: 'Nequi', tipo: 'Billetera', numero: '3000000000' };

  test.each(['3000000000', '300 000-0000', '+573000000000', ' +57 300-000-0000 '])(
    'Nequi conserva solo los diez dígitos nacionales de %s sin modificar otras cuentas',
    (numero) => {
      expect(cuentasDePago(JSON.stringify([cuenta, { ...nequi, numero }]))).toEqual([cuenta, nequi]);
    },
  );

  test.each([
    '300000000', '30000000000', '6000000000', '573000000000', '+58 3000000000',
    '+57 300000000', '+57  3000000000', '300--000-0000', '300a0000000', '3000000000-',
  ])('un celular Nequi inválido (%s) desactiva toda la lista', (numero) => {
    expect(cuentasDePago(JSON.stringify([cuenta, { ...nequi, banco: ' nEqui ', numero }]))).toEqual([]);
  });

  test.each<[string, string | undefined, unknown]>([
    ['sin variable', undefined, []],
    ['vacía', '', []],
    ['JSON inválido', '{no es json', []],
    ['JSON que no es una lista', '{"banco":"X"}', []],
    ['recorta los bordes y respeta los separadores y ceros iniciales', JSON.stringify([{ ...cuenta, banco: ' Banco de prueba ' }]), [cuenta]],
    ['varios destinos', JSON.stringify([cuenta, { ...cuenta, numero: '0001234' }]), [cuenta, { ...cuenta, numero: '0001234' }]],
    ['sin titular', JSON.stringify([{ ...cuenta, titular: undefined }]), []],
    ['tipo vacío', JSON.stringify([{ ...cuenta, tipo: '  ' }]), []],
    ['número como entero', JSON.stringify([{ ...cuenta, numero: 1234567 }]), []],
    ['número sin dígitos', JSON.stringify([{ ...cuenta, numero: '----' }]), []],
    ['número con letras', JSON.stringify([{ ...cuenta, numero: '001a23' }]), []],
    ['texto libre', JSON.stringify(['Banco de prueba']), []],
    ['un dato extra invalida toda la lista', JSON.stringify([cuenta, { ...cuenta, privado: 'no publicar' }]), []],
    ['un dato inválido entre cuentas correctas', JSON.stringify([cuenta, null, cuenta]), []],
  ])('%s', (_nombre, json, esperado) => {
    expect(cuentasDePago(json)).toEqual(esperado);
  });
});
