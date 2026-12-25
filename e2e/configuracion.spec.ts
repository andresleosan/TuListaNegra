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
  const celular = page.getByLabel('Celular de Nequi');
  const titular = page.getByLabel('Nombre del titular');
  const salida = page.getByLabel('Configuración para Cloudflare');
  // No modificar el portapapeles del equipo de desarrollo.
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (valor: string) => {
      if (valor !== document.querySelector('textarea')?.value) throw new Error('Datos distintos');
    } } });
  });
  const copiar = page.getByRole('button', { name: 'Copiar configuración' });
  const copiado = page.getByText('Copiado. Falta guardarlo en Cloudflare.');
  await expect(page.getByText(/Las tiendas verán tu celular de Nequi.*PIN/)).toBeVisible();
  await expect(page.getByLabel('Banco o billetera')).toHaveCount(0);
  await expect(page.getByLabel('Tipo de cuenta')).toHaveCount(0);
  await titular.fill('Titular ficticio');
  await celular.fill('300000000');
  await expect(celular).toHaveAttribute('aria-invalid', 'true');
  await expect(salida).toHaveCount(0);
  await expect(copiar).toHaveCount(0);
  await celular.fill('+57 300 000-0000');
  await expect(salida).toHaveValue(JSON.stringify([{ banco: 'Nequi', tipo: 'Billetera', numero: '3000000000', titular: 'Titular ficticio' }]));
  await sinDesborde(page);
  await captura(page, 'nequi-' + ancho);
  await copiar.click();
  await expect(copiado).toBeVisible();
  // Una copia demorada no debe confirmar una cuenta que ya cambió.
  await page.evaluate(() => {
    const anterior = navigator.clipboard.writeText;
    navigator.clipboard.writeText = () => new Promise<void>((resolve) => {
      Reflect.set(window, 'terminarCopia', resolve);
      navigator.clipboard.writeText = anterior;
    });
  });
  await copiar.click();
  await celular.fill('3000000001');
  await page.evaluate(() => Reflect.get(window, 'terminarCopia')());
  await expect(copiado).toHaveCount(0);
  await page.getByRole('button', { name: 'Usar otra cuenta' }).click();
  await expect(copiado).toHaveCount(0);
  await expect(salida).toHaveCount(0);
  await expect(page.getByLabel('Titular')).toHaveValue('');
  await page.getByLabel('Banco o billetera').fill('Banco de prueba');
  await page.getByLabel('Tipo de cuenta').fill('Ahorros');
  await page.getByLabel('Titular').fill('Titular ficticio');
  const numero = page.getByLabel('Número de recaudo');
  await numero.fill('12abc');
  await expect(numero).toHaveAttribute('aria-invalid', 'true');
  await expect(salida).toHaveCount(0);
  await numero.fill('000-000000-00');
  await expect(salida).toHaveValue(JSON.stringify([{ banco: 'Banco de prueba', tipo: 'Ahorros', numero: '000-000000-00', titular: 'Titular ficticio' }]));
  await sinDesborde(page);
  await captura(page, 'cuenta-' + ancho);
  await copiar.click();
  await expect(copiado).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar y borrar el borrador' }).click();
  await abrir.click();
  await expect(celular).toHaveValue('');
  await expect(titular).toHaveValue('');
  await page.getByRole('button', { name: 'Usar otra cuenta' }).click();
  await expect(numero).toHaveValue('');
  await page.getByRole('button', { name: 'Usar Nequi personal' }).click();
  await expect(celular).toHaveValue('');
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
