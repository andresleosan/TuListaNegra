import { expect, test } from '@playwright/test';
import { captura, entrar, sinDesborde, uidDe } from './ayudas';

test('prueba desde Meta y preparación del webhook con el bot apagado', async ({ page }) => {
  const ancho = page.viewportSize()!.width;
  await entrar(page, 'admin@ejemplo.test', uidDe('meta-' + ancho));
  await expect(page.getByRole('heading', { name: 'Crea tu tienda' })).toBeVisible();
  let listo = false;
  await page.route('**/api/superadmin/puente', async (r) => {
    const res = await r.fetch();
    const d = await res.json();
    await r.fulfill({ response: res, json: { ...d, salud: 'sin_configurar',
      configuracion: { ...d.configuracion, simulador: false, envio_real: false },
      meta: { ...d.meta, token_verificacion: listo, alta_disponible: listo } } });
  });
  await page.goto('/superadmin/puente');
  const prueba = page.getByRole('region', { name: 'Prueba con el número de Meta' });
  await expect(prueba.getByRole('link', { name: 'Abrir Meta' })).toHaveAttribute('href', 'https://developers.facebook.com/apps/');
  await expect(prueba).toContainText('tu propio WhatsApp');
  await expect(page.getByRole('button', { name: 'Enviar prueba a mi WhatsApp' })).toHaveCount(0);
  await sinDesborde(page);
  await captura(page, 'meta-inicio-' + ancho);
  const crear = page.getByRole('button', { name: 'Crear token de verificación' });
  const campo = page.getByLabel('Token de verificación local');
  const copiar = page.getByRole('button', { name: 'Copiar token' });
  // Sin escribir en el portapapeles. Simula falta de permiso en la segunda copia del token.
  await page.evaluate(() => {
    let intentos = 0;
    let urlCopiada = false;
    // Valores ficticios incluso si una comprobación falla durante la copia manual.
    Object.defineProperty(crypto, 'getRandomValues', { value: (bytes: Uint8Array) => bytes.fill(0xa1) });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (valor: string) => {
      if (valor === location.origin + '/api/whatsapp/webhook') {
        if (urlCopiada) throw new Error('Sin permiso');
        urlCopiada = true;
        return;
      }
      if (++intentos === 2 || valor !== 'a1'.repeat(32) || valor !== document.querySelector<HTMLInputElement>('input[readonly]')?.value) {
        throw new Error('Copia denegada');
      }
    } } });
  });
  await page.getByRole('button', { name: 'Copiar URL' }).click();
  await expect(page.getByText('URL copiada.')).toBeVisible();
  let solicitudes = 0;
  page.on('request', () => { solicitudes++; });
  await crear.click();
  await expect(campo).toHaveAttribute('type', 'password');
  await expect(crear).toHaveCount(0);
  await copiar.click();
  await expect(page.getByText('Token copiado.')).toBeVisible();
  await expect(page.getByText('URL copiada.')).toHaveCount(0);
  await copiar.click();
  await expect(page.getByRole('button', { name: 'Mostrar para copiar' })).toBeVisible();
  await expect(campo).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Mostrar para copiar' }).click();
  await expect(campo).toHaveAttribute('type', 'text');
  await sinDesborde(page);
  await copiar.click();
  await expect(page.getByText('Token copiado.')).toBeVisible();
  await expect(campo).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Copiar URL' }).click();
  await expect(page.getByText('Copia la URL manualmente.')).toBeVisible();
  await expect(page.getByText('Token copiado.')).toHaveCount(0);
  expect(await page.evaluate(() => window.getSelection()?.toString() === location.origin + '/api/whatsapp/webhook')).toBe(true);
  await page.getByRole('button', { name: 'Borrar de pantalla' }).click();
  await expect(campo).toHaveCount(0);
  await crear.click();
  expect(solicitudes).toBe(0);
  await page.reload();
  await expect(crear).toBeVisible();
  await expect(campo).toHaveCount(0);
  listo = true;
  await page.getByRole('button', { name: 'Actualizar' }).click();
  await expect(page.getByText(/La URL está preparada para la verificación/)).toBeVisible();
  await expect(page.getByText(/En Meta abre Configuración/)).toBeVisible();
  await expect(crear).toHaveCount(0);
  await expect(page.getByText('Recepción apagada')).toBeVisible();
});
