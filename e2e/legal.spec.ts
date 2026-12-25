import { expect, test } from '@playwright/test';
import { entrar, sinDesborde, SUFIJO } from './ayudas';

test('alta: consultar ambos documentos conserva el formulario y no sustituye la aceptación', async ({ page }, info) => {
  await entrar(page, 'piloto@ejemplo.test', `e2e_${SUFIJO}_legal_${info.project.name}`);
  const nombre = page.getByLabel('Nombre de la tienda');
  const telefono = page.getByLabel('WhatsApp de la tienda');
  const acepta = page.getByLabel('Acepto los términos y la política de datos');
  await nombre.fill('Tienda La Plaza');
  await telefono.fill(`300${SUFIJO}`);
  let altas = 0;
  page.on('request', (solicitud) => {
    if (solicitud.method() === 'POST' && new URL(solicitud.url()).pathname === '/api/negocio') altas++;
  });

  for (const [enlace, ruta, titulo] of [
    ['términos', '/terminos', 'Términos y condiciones'],
    ['política de datos', '/privacidad', 'Política de tratamiento de datos'],
  ]) {
    const nueva = page.waitForEvent('popup');
    await page.getByRole('link', { name: enlace, exact: true }).click();
    const documento = await nueva;
    await expect(documento).toHaveURL(ruta);
    await expect(documento.getByRole('heading', { level: 1, name: titulo, exact: true })).toBeVisible();
    await sinDesborde(documento);
    await documento.close();
    await expect(nombre).toHaveValue('Tienda La Plaza');
    await expect(telefono).toHaveValue(`300${SUFIJO}`);
    await expect(acepta).not.toBeChecked();
  }

  await page.getByRole('button', { name: 'Empezar mi prueba de 3 días' }).click();
  await expect(page.getByText('Marca la casilla para aceptar y poder empezar.')).toBeVisible();
  await expect(acepta).toBeFocused();
  expect(altas).toBe(0);
});
