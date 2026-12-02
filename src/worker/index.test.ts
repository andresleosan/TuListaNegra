import { env } from 'cloudflare:workers';
import { expect, test } from 'vitest';
import { app } from './index';

test('GET /api/health responde ok', async () => {
  const res = await app.request('/api/health', {}, env);
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ ok: true, servicio: 'tulistanegra' });
});

test('una ruta de API desconocida no revela nada sin sesión', async () => {
  const res = await app.request('/api/no-existe', {}, env);
  expect(res.status).toBe(401);
});

// AI_READY lo encendió el dueño el 2026-12-02 para probar a Sarin en producción; los demás siguen apagados.
test('los interruptores del dueño: solo la IA está encendida', () => {
  expect([env.SIGNUP_READY, env.AI_READY, env.WHATSAPP_SEND_READY, env.SEMAFORO_READY]).toEqual(['0', '1', '0', '0']);
});
