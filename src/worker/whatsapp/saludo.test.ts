import { afterEach, expect, test, vi } from 'vitest';
import { api } from '../test/sesion';
import { entornoWa } from '../test/whatsapp';

const admin = { email: 'admin@ejemplo.test', uid: 'uid_admin' };
const ruta = '/api/superadmin/puente';
const datos = {
  SUPERADMIN_EMAILS: admin.email, TEST_WHATSAPP_SIMULADO: undefined, WHATSAPP_SEND_READY: '0',
  WHATSAPP_VERIFY_TOKEN: 'clave-de-alta', WHATSAPP_APP_SECRET: 'secreto-de-ensayo',
  WHATSAPP_ACCESS_TOKEN: 'acceso-de-ensayo', WHATSAPP_PHONE_NUMBER_ID: '1234567890',
  WHATSAPP_PRIVATE_GREETING: '1234567890:+573109990011',
};
const probar = (extra = {}, usuario = admin) => api(ruta + '/saludo', usuario, {
  method: 'POST', body: JSON.stringify({ to: '+573109990022', template: 'otra' }),
}, entornoWa({ ...datos, ...extra }));
afterEach(() => { vi.unstubAllGlobals(); });

test('una respuesta ambigua consume el intento', async () => {
  const red = vi.fn(async () => new Response('', { status: 503 }));
  vi.stubGlobal('fetch', red);
  expect(await (await probar()).json()).toMatchObject({ resultado: 'sin_confirmar' });
  expect((await probar()).status).toBe(409);
  expect(red).toHaveBeenCalledTimes(1);
});

test('el saludo exige superadministrador y permiso privado de la misma línea, sin bot ni simulador', async () => {
  const red = vi.fn();
  vi.stubGlobal('fetch', red);
  expect((await probar({}, { uid: 'otro', email: 'otro@ejemplo.test' })).status).toBe(403);
  for (const extra of [
    { WHATSAPP_PRIVATE_GREETING: undefined }, { WHATSAPP_PRIVATE_GREETING: '1234567890:+573109990011,otro' },
    { WHATSAPP_PHONE_NUMBER_ID: '987654321' }, { WHATSAPP_SEND_READY: '1' },
    { TEST_WHATSAPP_SIMULADO: '1' }, { WHATSAPP_ACCESS_TOKEN: '' },
  ]) expect((await probar(extra)).status).toBe(409);
  expect(red).not.toHaveBeenCalled();
});

test('solo envía hello_world al destino del secreto y una única vez incluso con dos solicitudes', async () => {
  const red = vi.fn(async (_url: string, _op: RequestInit) => Response.json({ messages: [{ id: 'wamid.saludo' }] }));
  vi.stubGlobal('fetch', red);
  const leer = async () => JSON.parse(await (await api(ruta, admin, {}, entornoWa(datos))).text());
  const antes = await leer();
  expect(antes.configuracion.saludo_privado).toBe(true);
  expect(JSON.stringify(antes)).not.toContain('3109990011');
  const llamadas = await Promise.all([probar(), probar()]);
  expect(llamadas.map(r => r.status).sort()).toEqual([200, 409]);
  expect(red).toHaveBeenCalledTimes(1);
  expect(JSON.parse(String(red.mock.calls[0]![1].body))).toMatchObject({
    to: '573109990011', type: 'template', template: { name: 'hello_world', language: { code: 'en_US' } },
  });
  expect((await leer()).configuracion.saludo_privado).toBeFalsy();
  expect((await probar()).status).toBe(409);
  expect(red).toHaveBeenCalledTimes(1);
});
