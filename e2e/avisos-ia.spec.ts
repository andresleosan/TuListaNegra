import { expect, test } from '@playwright/test';
import { apiComo, sinDesborde, SUFIJO, tiendaNueva, uidDe } from './ayudas';

test('la tienda ve qué recibe DeepSeek antes de enviar una frase, una foto o una captura', async ({ page, context }, info) => {
  await context.setExtraHTTPHeaders({ 'CF-Connecting-IP': `198.19.252.${1 + Number(SUFIJO) % 254}` });
  const clave = `avisos_ia_${info.project.name}`;
  await tiendaNueva(page, clave, info.project.name === 'movil-360' ? '364' : '365');
  await apiComo(page, uidDe(clave), '/deudores', { metodo: 'POST', cuerpo: { full_name: 'Cliente de prueba' } });
  await page.reload();

  // Escribir o elegir un archivo no debe iniciar una consulta ni una subida.
  const envios: string[] = [];
  await page.route(/\/api\/(ia\/orden|cuadernos\/fotos|suscripcion\/pagos)$/, ruta => {
    envios.push(ruta.request().url());
    return ruta.abort();
  });
  const imagen = { name: 'ejemplo.png', mimeType: 'image/png', buffer: Buffer.from('imagen ficticia') };
  const frase = page.getByLabel('Dile a Sarin');
  await expect(frase).toHaveAccessibleDescription(/DeepSeek.*nombres y montos/);
  await expect(page.getByText(/Para anotar sin IA/)).toBeVisible();
  await frase.fill('Fíale cinco mil a Cliente');
  await sinDesborde(page);

  await page.getByRole('link', { name: 'Pasar mi cuaderno' }).click();
  const foto = page.getByLabel('Foto de una página del cuaderno');
  await expect(foto).toHaveAccessibleDescription(/Recorta la foto/);
  await expect(page.getByRole('button', { name: 'Subir foto' })).toHaveAccessibleDescription(/imagen completa a DeepSeek.*aunque falle.*sin subir fotos/);
  await foto.setInputFiles(imagen);
  await sinDesborde(page);
  await page.getByRole('link', { name: 'mostrador', exact: true }).click();
  await expect(frase).toBeVisible();

  await page.route('**/api/suscripcion', async ruta => {
    const respuesta = await ruta.fetch();
    await ruta.fulfill({ response: respuesta, json: { ...(await respuesta.json()), cuentas: ['Banco de prueba'] } });
  });
  await page.getByRole('navigation', { name: 'Secciones' }).getByRole('link', { name: 'Suscripción' }).click();
  await expect(page.getByRole('button', { name: 'Enviar captura' })).toHaveAccessibleDescription(/DeepSeek.*imagen completa.*aunque falle/);
  const captura = page.getByLabel('Foto o captura del pago');
  await expect(captura).toHaveAccessibleDescription(/Oculta saldos/);
  await captura.setInputFiles(imagen);
  await sinDesborde(page);
  expect(envios).toEqual([]);
});
