import { expect, test } from '@playwright/test';
import { VERSIONES_ALTA } from '../src/shared/legal';
import { entrar, llenarAlta, sinDesborde, SUFIJO } from './ayudas';

test('antes de identificarse se puede leer el aviso y no se sustituye una versión desconocida', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText(/Google Firebase gestiona el acceso/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Términos' })).toHaveAttribute('href', '/terminos');
  const nueva = page.waitForEvent('popup');
  await page.getByRole('link', { name: 'Aviso de privacidad' }).click();
  const aviso = await nueva;
  await expect(aviso.getByText(/DeepSeek puede procesar/)).toBeVisible();
  await expect(aviso.getByText('Versión ' + VERSIONES_ALTA.version_privacidad)).toBeVisible();
  await sinDesborde(aviso);
  await aviso.goto('/privacidad?v=inexistente');
  await expect(aviso.getByRole('heading', { name: 'Versión no disponible' })).toBeVisible();
  await expect(aviso.getByText(/DeepSeek puede procesar/)).toHaveCount(0);
  await aviso.getByRole('link', { name: 'Consultar la versión actual' }).click();
  await expect(aviso.getByText('Versión ' + VERSIONES_ALTA.version_privacidad)).toBeVisible();
});

test('alta: consultar ambos documentos conserva el formulario y no sustituye la aceptación', async ({ page }, info) => {
  await entrar(page, 'piloto@ejemplo.test', `e2e_${SUFIJO}_legal_${info.project.name}`);
  const nombre = page.getByLabel('Nombre de la tienda');
  const telefono = page.getByLabel('WhatsApp de la tienda');
  const acepta = page.getByLabel('Acepto los términos del piloto');
  await nombre.fill('Tienda La Plaza');
  await telefono.fill(`300${SUFIJO}`);
  let altas = 0;
  page.on('request', (solicitud) => {
    if (solicitud.method() === 'POST' && new URL(solicitud.url()).pathname === '/api/negocio') altas++;
  });

  for (const [enlace, ruta, titulo, version] of [
    ['Términos', '/terminos', 'Términos del piloto', VERSIONES_ALTA.version_terminos],
    ['Aviso de privacidad', '/privacidad', 'Aviso de privacidad del piloto', VERSIONES_ALTA.version_privacidad],
  ] as const) {
    const nueva = page.waitForEvent('popup');
    await page.getByRole('link', { name: enlace + ' ' + version, exact: true }).click();
    const documento = await nueva;
    await expect(documento).toHaveURL(ruta + '?v=' + version);
    await expect(documento.getByText('Versión ' + version)).toBeVisible();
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

test('el servidor exige la edición mostrada y Ajustes conserva el comprobante del alta', async ({ page, context }, info) => {
  const movil = info.project.name === 'movil-360';
  await context.setExtraHTTPHeaders({ 'CF-Connecting-IP': `198.19.254.${1 + Number(SUFIJO) % 254}` });
  await entrar(page, 'piloto@ejemplo.test', `e2e_${SUFIJO}_version_${info.project.name}`);
  const telefono = (movil ? '366' : '367') + SUFIJO;
  await expect(page.getByLabel('Nombre de la tienda')).toBeVisible();
  // Reproducir una pestaña abierta antes de actualizar los textos, contra el Worker real local.
  await page.route('**/api/negocio', ruta => {
    const datos = ruta.request().postDataJSON();
    expect(datos).toMatchObject({ ...VERSIONES_ALTA, acepta_terminos: true });
    return ruta.continue({ postData: JSON.stringify({ ...datos, version_terminos: 'vieja' }) });
  }, { times: 1 });
  await llenarAlta(page, 'Tienda del piloto', telefono);
  await expect(page.getByRole('alert')).toContainText('No se creó tu tienda');
  await page.getByRole('button', { name: 'Recargar y revisar' }).click();
  await expect(page.getByLabel('Acepto los términos del piloto')).not.toBeChecked();

  const alta = page.waitForResponse(r => r.url().endsWith('/api/negocio') && r.request().method() === 'POST');
  await llenarAlta(page, 'Tienda del piloto', telefono);
  const respuesta = await alta;
  expect(respuesta.status()).toBe(201);
  const { aceptacion } = await respuesta.json();
  expect(aceptacion).toEqual({ ...VERSIONES_ALTA, fecha: expect.any(Number) });
  await page.getByRole('link', { name: 'Ajustes', exact: true }).click();
  await page.reload();
  const recibo = page.getByRole('region', { name: 'Documentos del registro' });
  await expect(recibo.locator('time')).toHaveAttribute('datetime', new Date(aceptacion.fecha).toISOString());
  await expect(recibo.getByRole('link', { name: /Términos/ })).toHaveAttribute('href', '/terminos?v=' + aceptacion.version_terminos);
  await expect(recibo.getByRole('link', { name: /Aviso de privacidad/ })).toHaveAttribute('href', '/privacidad?v=' + aceptacion.version_privacidad);
  await sinDesborde(page);

  // Simular los nulos de una tienda histórica sin asignarle una versión por defecto.
  await page.route('**/api/negocio', async ruta => {
    const respuesta = await ruta.fetch();
    const anterior = { fecha: aceptacion.fecha, version_terminos: null, version_privacidad: null };
    await ruta.fulfill({ response: respuesta, json: { ...(await respuesta.json()), aceptacion: anterior } });
  });
  await page.reload();
  await expect(recibo).toContainText('Sin versiones registradas');
  await expect(recibo.locator('code')).toHaveCount(0);
});
