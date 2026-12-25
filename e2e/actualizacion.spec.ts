import { expect, test } from '@playwright/test';
import { sinDesborde, uidDe } from './ayudas';

// Pages devuelve el HTML de la SPA cuando ya no existe el módulo de una pestaña antigua.
const moduloRetirado = { status: 200, contentType: 'text/html', body: '<!doctype html><title>TuListaNegra</title>' };

test('un módulo retirado al entrar a la consola permite recargar sin perder sesión ni ruta', async ({ page }, info) => {
  await page.route(/\/pantallas\/consola\/Consola\.tsx(?:\?|$)/, (r) => r.fulfill(moduloRetirado), { times: 1 });
  await page.goto('/superadmin/puente');
  await page.getByLabel('Correo de la cuenta').fill('admin@ejemplo.test');
  await page.getByLabel('UID (opcional)').fill(uidDe(`modulo-${info.project.name}`));
  await page.getByRole('button', { name: 'Entrar con esta cuenta' }).click();
  await expect(page.getByRole('alert')).toContainText('No pudimos cargar la consola');
  await expect(page.getByRole('button', { name: 'Salir' })).toBeVisible();
  await sinDesborde(page);
  await page.getByRole('button', { name: 'Recargar página' }).click();
  await expect(page.getByRole('heading', { name: 'Puente de WhatsApp' })).toBeVisible();
  await expect(page).toHaveURL(/\/superadmin\/puente$/);
  await sinDesborde(page);
});

test('un módulo de ingreso retirado ofrece recargar la aplicación', async ({ page }) => {
  await page.route(/\/sesion\/simulador\.ts(?:\?|$)/, (r) => r.fulfill(moduloRetirado), { times: 1 });
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('No pudimos cargar el ingreso');
  await sinDesborde(page);
  await page.getByRole('button', { name: 'Recargar página' }).click();
  await expect(page.getByLabel('Correo de la cuenta')).toBeVisible();
});
