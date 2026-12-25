import { createElement } from 'react';
import { renderToReadableStream } from 'react-dom/server';
import { expect, test, vi } from 'vitest';
import { Consola } from './CargaInicial';

vi.mock('./consola/Consola', () => {
  throw new TypeError('Failed to fetch dynamically imported module');
});

test('si el módulo de la consola ya no está disponible se puede recargar o salir', async () => {
  const html = await renderToReadableStream(createElement(Consola, { alSalir: vi.fn() }));
  const pagina = await new Response(html).text();
  expect(pagina).toContain('role="alert"');
  expect(pagina).toContain('No pudimos cargar la consola');
  expect(pagina).toContain('Recargar página');
  expect(pagina).toContain('Salir');
});
