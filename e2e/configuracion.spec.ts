import { expect, test } from '@playwright/test';
import { captura, entrar, sinDesborde, uidDe } from './ayudas';

test('el administrador prepara el recaudo en memoria y comprueba qué falta en WhatsApp', async ({ page }) => {
  const ancho = page.viewportSize()!.width;
  const escritos: string[] = [];
  await entrar(page, 'admin@ejemplo.test', uidDe('preparar-' + ancho));
  await expect(page.getByRole('heading', { name: 'Crea tu tienda' })).toBeVisible();
  page.on('request', (r) => {
    if (r.url().includes('/api/') && r.method() !== 'GET') escritos.push(r.method());
  });
  let estado = 'sin_configurar';
  await page.route('**/api/superadmin/pagos', (r) => r.fulfill({ json: { pagos: [], recaudo: estado } }));
  await page.goto('/superadmin/pagos');
  await expect(page.getByText('Falta la cuenta de recaudo')).toBeVisible();
  const abrir = page.getByRole('button', { name: 'Preparar cuenta de recaudo' });
  await abrir.click();
  await page.getByLabel('Banco o billetera').fill('Banco de prueba');
  await page.getByLabel('Tipo de cuenta').fill('Ahorros');
  await page.getByLabel('Titular').fill('Titular ficticio');
  const numero = page.getByLabel('Número de recaudo');
  await numero.fill('12abc');
  await expect(numero).toHaveAttribute('aria-invalid', 'true');
  const salida = page.getByLabel('Configuración para Cloudflare');
  await expect(salida).toHaveCount(0);
  await numero.fill('000-000000-00');
  await expect(salida).toHaveValue(JSON.stringify([{ banco: 'Banco de prueba', tipo: 'Ahorros', numero: '000-000000-00', titular: 'Titular ficticio' }]));
  await sinDesborde(page);
  await captura(page, 'cuenta-' + ancho);
  // No modificar el portapapeles del equipo de desarrollo.
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (valor: string) => {
      if (valor !== document.querySelector('textarea')?.value) throw new Error('Datos distintos');
    } } });
  });
  await page.getByRole('button', { name: 'Copiar configuración' }).click();
  await expect(page.getByText('Copiado. Falta guardarlo en Cloudflare.')).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar y borrar el borrador' }).click();
  await abrir.click();
  await expect(numero).toHaveValue('');
  estado = 'revisar';
  await page.reload();
  await expect(page.getByText('Revisa los datos de recaudo')).toBeVisible();
  await page.unroute('**/api/superadmin/pagos');
  await page.reload();
  await expect(page.getByText(/Recaudo configurado/)).toBeVisible();
  await page.route('**/api/superadmin/puente', async (r) => {
    const res = await r.fetch();
    const d = await res.json();
    await r.fulfill({ response: res, json: { ...d, salud: 'sin_configurar', configuracion: { ...d.configuracion, simulador: false },
      meta: { ...d.meta, token_verificacion: true, alta_disponible: true } } });
  });
  await page.getByRole('link', { name: 'Puente' }).click();
  const conexion = page.getByRole('region', { name: 'Conexión con Meta' });
  await expect(conexion).toContainText('La URL está preparada para la verificación');
  await expect(conexion).toContainText(new URL(page.url()).origin + '/api/whatsapp/webhook');
  await expect(conexion.getByText('Presente')).toHaveCount(1);
  await expect(conexion.getByText('Revisar')).toHaveCount(4);
  await expect(page.getByText('Recepción apagada')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Enviar prueba a mi WhatsApp' })).toHaveCount(0);
  await sinDesborde(page);
  await captura(page, 'preparar-meta-' + ancho);
  expect(escritos).toEqual([]);
});
