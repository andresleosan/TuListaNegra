import { expect, test } from '@playwright/test';
import { apiComo, sinDesborde, SUFIJO, tiendaNueva, uidDe } from './ayudas';

test('avisos al registrar datos y antes de compartir cobros o recibos', async ({ page, context }, info) => {
  const movil = info.project.name === 'movil-360';
  await context.setExtraHTTPHeaders({ 'CF-Connecting-IP': `198.19.253.${1 + Number(SUFIJO) % 254}` });
  const clave = `avisos_contacto_${info.project.name}`;
  await tiendaNueva(page, clave, movil ? '338' : '339');
  await page.getByRole('button', { name: 'Crear mi primer deudor' }).click();
  await expect(page.getByText(/Explica al cliente que guardarás sus datos/)).toBeVisible();
  await sinDesborde(page);

  const uid = uidDe(clave);
  const d = await apiComo(page, uid, '/deudores', {
    metodo: 'POST',
    cuerpo: { full_name: 'Cliente de prueba', promised_payment_date: Date.now() - 5 * 86_400_000 },
  });
  await apiComo(page, uid, `/deudores/${d.id}/movimientos`, {
    metodo: 'POST',
    cuerpo: { request_id: uid, type: 'FIADO', amount_cop: 5000 },
  });
  await page.goto(`/deudor/${d.id}`);
  await expect(page.getByText(/Añade primero su WhatsApp en «Editar datos»/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Registrar que autorizó' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Editar datos' }).click();
  await expect(page.getByText(/Anota solo lo necesario para llevar la cuenta/)).toBeVisible();
  await expect(page.getByLabel('WhatsApp (opcional)')).toHaveAccessibleDescription(/no da permiso/);
  await sinDesborde(page);
  await page.getByLabel('WhatsApp (opcional)').fill(`310${SUFIJO}`);
  await page.getByRole('button', { name: 'Guardar datos' }).click();

  await expect(page.getByRole('button', { name: 'Registrar que autorizó' })).toHaveAccessibleDescription(/Conserva la prueba/);
  // Otra pestaña cambia el número. El permiso solo puede aplicarse después de ver la ficha actual.
  const otro = `+57311${SUFIJO}`;
  await apiComo(page, uid, `/deudores/${d.id}`, { metodo: 'PATCH', cuerpo: { whatsapp_phone: otro } });
  await page.getByRole('button', { name: 'Registrar que autorizó' }).click();
  await expect(page.getByText(/El número cambió/)).toBeVisible();
  expect(await apiComo(page, uid, `/deudores/${d.id}`)).toMatchObject({ whatsapp_phone: otro, wa_consent_at: null });
  await page.getByRole('button', { name: 'Recargar ficha' }).click();
  await page.getByRole('button', { name: 'Registrar que autorizó' }).click();
  await expect(page.getByRole('button', { name: 'Quitar autorización' })).toHaveAccessibleDescription(/SALIR/);
  await page.getByRole('button', { name: 'Cobrar a Cliente de prueba' }).click();
  await expect(page.getByRole('button', { name: 'Abrir WhatsApp' })).toHaveAccessibleDescription(/WhatsApp recibe el número.*antes de enviar/);
  await sinDesborde(page);
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await page.getByRole('button', { name: /Ver recibo/ }).click();
  await expect(page.getByRole('button', { name: 'Compartir recibo' })).toHaveAccessibleDescription(/WhatsApp/);
  await sinDesborde(page);

  await page.goto('/morosos');
  await page.getByRole('button', { name: /Cobrar a varios con el bot/ }).click();
  await page.getByRole('button', { name: /Elegir a todos/ }).click();
  await page.getByRole('button', { name: 'Revisar y enviar' }).click();
  await expect(page.getByRole('button', { name: 'Sí, enviar 1 cobro' })).toHaveAccessibleDescription(/WhatsApp.*saldo/);
  await sinDesborde(page);
});
