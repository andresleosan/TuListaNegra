import { expect, test } from '@playwright/test';
import { entrar, esperarMostrador, llenarAlta, sinDesborde, SUFIJO } from './ayudas';

test('dos pestañas de la misma cuenta solo pueden abrir una tienda', async ({ page, context }, info) => {
  const movil = info.project.name === 'movil-360';
  const uid = `e2e_${SUFIJO}_doble_${info.project.name}`;
  // Dos altas por tamaño. Usar otra IP de pruebas para no consumir el cupo de alta.spec.ts.
  const ip = info.project.use.extraHTTPHeaders!['CF-Connecting-IP']!.replace('198.18.', '198.19.');
  await context.setExtraHTTPHeaders({ 'CF-Connecting-IP': ip });
  const otra = await context.newPage();
  for (const ventana of [page, otra]) {
    await entrar(ventana, 'piloto@ejemplo.test', uid);
    await expect(ventana.getByRole('heading', { name: 'Crea tu tienda' })).toBeVisible();
  }
  await llenarAlta(page, 'Tienda original', (movil ? '357' : '358') + SUFIJO);
  await esperarMostrador(page);
  const respuesta = otra.waitForResponse(r => r.url().endsWith('/api/negocio') && r.request().method() === 'POST');
  await llenarAlta(otra, 'Tienda duplicada', (movil ? '359' : '361') + SUFIJO);
  expect((await respuesta).status()).toBe(409);
  await expect(otra.getByRole('heading', { name: 'Ya tienes tu tienda' })).toBeVisible();
  await sinDesborde(otra);
  await otra.getByRole('button', { name: 'Abrir mi tienda' }).click();
  await expect(otra.getByRole('heading', { name: 'Mostrador' })).toBeVisible();
});
