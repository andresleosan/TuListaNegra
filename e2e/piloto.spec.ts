import { expect, test } from '@playwright/test';
import { llenarAlta, sinDesborde, SUFIJO } from './ayudas';

test('piloto sin verificar: puede volver al formulario sin perder los datos ni reenviar el alta', async ({ context, page }, info) => {
  const n = Number(SUFIJO);
  const red = info.project.name === 'movil-360' ? 250 : 251;
  await context.setExtraHTTPHeaders({ 'CF-Connecting-IP': `198.19.${red}.${1 + n % 254}` });
  await page.goto('/');
  await page.getByLabel('Correo de la cuenta').fill('piloto@ejemplo.test');
  await page.getByLabel('UID (opcional)').fill(`e2e_${SUFIJO}_piloto_${red}`);
  await page.getByLabel('Correo y contraseña').check();
  await page.getByLabel('Correo verificado').uncheck();
  await page.getByRole('button', { name: 'Entrar con esta cuenta' }).click();

  const telefono = `310${SUFIJO}`;
  let altas = 0;
  page.on('request', r => {
    if (r.method() === 'POST' && new URL(r.url()).pathname === '/api/negocio') altas++;
  });
  await llenarAlta(page, 'Tienda El Rosal', telefono);
  const cierre = page.getByText('TuListaNegra todavía no está abierta al público');
  await expect(cierre).toBeVisible();
  await expect(page.getByText(/no está en la lista/)).toHaveCount(0);
  await expect(page.getByText(/enlace de verificación/)).toBeVisible();
  await sinDesborde(page);
  await page.getByRole('button', { name: 'Volver al formulario' }).click();
  await expect(page.getByLabel('Nombre de la tienda')).toHaveValue('Tienda El Rosal');
  await expect(page.getByLabel('WhatsApp de la tienda')).toHaveValue(telefono);
  await expect(page.getByLabel('Acepto los términos y la política de datos')).toBeChecked();
  expect(altas).toBe(1);

  // El correo sigue sin verificar. Reintentar no debe saltarse el control del servidor.
  await page.getByRole('button', { name: 'Empezar mi prueba de 3 días' }).click();
  await expect(cierre).toBeVisible();
  expect(altas).toBe(2);
});
