// @ts-expect-error Vitest corre en Node y tsconfig.web.json no incluye los tipos de Node.
import { readFileSync } from 'node:fs';
// @ts-expect-error Como en check:release, ejecutamos el archivo que se publica sin transformarlo.
import { runInNewContext } from 'node:vm';
import { expect, test, vi } from 'vitest';

const codigo = readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8');
const origin = 'https://tln.test';
const modulo = origin + '/assets/Consola-anterior.js';
const pedido = { method: 'GET', destination: 'script', url: modulo };
const respuesta = (tipo: string, status = 200) =>
  Object.defineProperty(new Response(tipo, { status, headers: { 'Content-Type': tipo } }), 'type', { value: 'basic' });

function iniciar() {
  const eventos = new Map<string, (evento: object) => void>();
  const self = {
    addEventListener: eventos.set.bind(eventos),
    skipWaiting: vi.fn(),
    clients: { claim: vi.fn() },
  };
  const cache = { match: vi.fn(), put: vi.fn(), add: vi.fn(async () => {}) };
  const caches = { open: vi.fn(async () => cache), keys: async () => ['otra-app'], delete: vi.fn() };
  const fetch = vi.fn();
  runInNewContext(codigo, { self, location: { origin }, caches, fetch, URL, Response });

  async function emitir(tipo: string, datos = {}) {
    const tareas: Promise<unknown>[] = [];
    let salida: Promise<Response> | undefined;
    eventos.get(tipo)!({
      ...datos,
      waitUntil: (tarea: Promise<unknown>) => tareas.push(tarea),
      respondWith: (resultado: Promise<Response>) => (salida = resultado),
    });
    const res = await salida;
    await Promise.all(tareas);
    return res;
  }
  return { cache, caches, fetch, emitir };
}

test.each([200, 404])('pestaña anterior: la SPA con estado %i no reemplaza el módulo guardado', async (estado) => {
  const { cache, fetch, emitir } = iniciar();
  const js = respuesta('text/javascript');
  cache.match.mockResolvedValue(js);
  fetch.mockResolvedValue(respuesta('text/html; charset=utf-8', estado));
  expect(await emitir('fetch', { request: pedido })).toBe(js);
  expect(cache.put).not.toHaveBeenCalled();
});

test('la primera carga solo guarda recursos válidos del mismo origen y excluye la API', async () => {
  const { cache, fetch, emitir } = iniciar();
  fetch.mockResolvedValueOnce(respuesta('text/html')).mockResolvedValueOnce(respuesta('text/css'));
  const css = origin + '/assets/index.css';
  await emitir('message', { data: [modulo, css, origin + '/api/sesion', origin + '/__dev/token', 'https://otro.test/'] });
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(cache.add).not.toHaveBeenCalled();
  expect(cache.put).toHaveBeenCalledExactlyOnceWith(css, expect.any(Response));
});

test('al actualizar se conserva el esqueleto de la pestaña abierta y las cachés ajenas', async () => {
  const { cache, caches, fetch, emitir } = iniciar();
  cache.match.mockResolvedValue(respuesta('text/html'));
  await emitir('install');
  await emitir('activate');
  expect(caches.open).toHaveBeenCalledWith('tln-esqueleto-v1');
  expect(cache.add).not.toHaveBeenCalled();
  expect(caches.delete).not.toHaveBeenCalled();
  fetch.mockRejectedValue(new Error('sin red'));
  const inicio = await emitir('fetch', { request: { ...pedido, destination: 'document', mode: 'navigate' } });
  expect(await inicio?.text()).toBe('text/html');
  // Si la versión anterior guardó HTML como JS por error, tampoco se entrega sin red.
  expect((await emitir('fetch', { request: pedido }))?.type).toBe('error');
});

test('abrir el manifiesto no sustituye el inicio y al actualizar se repara una copia inválida', async () => {
  const { cache, fetch, emitir } = iniciar();
  const manifiesto = respuesta('application/manifest+json');
  fetch.mockResolvedValue(manifiesto);
  const request = { ...pedido, destination: 'document', mode: 'navigate', url: origin + '/manifest.webmanifest' };
  expect(await emitir('fetch', { request })).toBe(manifiesto);
  expect(cache.put).not.toHaveBeenCalled();
  cache.match.mockResolvedValue(manifiesto);
  await emitir('install');
  expect(cache.add).toHaveBeenCalledExactlyOnceWith('/');
});

test('una navegación y un módulo vigentes renuevan la copia sin conexión', async () => {
  const { cache, fetch, emitir } = iniciar();
  cache.match.mockResolvedValue(undefined);
  await emitir('install');
  expect(cache.add).toHaveBeenCalledExactlyOnceWith('/');
  fetch.mockResolvedValueOnce(respuesta('text/html')).mockResolvedValueOnce(respuesta('text/javascript'));
  await emitir('fetch', { request: { ...pedido, destination: 'document', mode: 'navigate' } });
  await emitir('fetch', { request: pedido });
  expect(cache.put).toHaveBeenCalledWith('/', expect.any(Response));
  expect(cache.put).toHaveBeenCalledWith(pedido, expect.any(Response));
});
