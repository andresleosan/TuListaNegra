// SUS-01: ver pases y cuentas, rechazos de la captura (en el navegador y en el servidor), subir una captura válida,
// ver el pago en revisión y el rechazo de un segundo pago pendiente.
import { expect, type Page, test } from '@playwright/test';
import { formatoCOP } from '../src/shared/dinero';
import { apiComo, captura, entrar, esperarMostrador, llenarAlta, sinDesborde, SUFIJO, tiendaNueva, uidDe } from './ayudas';

/** Una tienda por proyecto, compartida con ajustes.spec.ts: la crea el primero que llega. Prefijo 315 (móvil) o 316 (escritorio). */
async function abrirTienda(pagina: Page, movil: boolean) {
  const clave = `sus_${movil ? 360 : 1280}`;
  await entrar(pagina, 'piloto@ejemplo.test', uidDe(clave));
  const alta = pagina.getByRole('heading', { name: 'Crea tu tienda' });
  const mostrador = pagina.getByRole('heading', { name: 'Mostrador', level: 1 });
  await expect(alta.or(mostrador)).toBeVisible();
  if (await alta.isVisible()) {
    await llenarAlta(pagina, 'Tienda La Esquina de Rubi', `${movil ? 315 : 316}${SUFIJO}`);
    await esperarMostrador(pagina); // espera el minuto si otros recorridos agotaron el límite de altas
  }
  await expect(mostrador).toBeVisible();
  return clave;
}

// PNG mínimo de 1×1 (firma + IHDR + IDAT + IEND).
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

/** Como si otro celular enviara el pago justo antes de que esta pantalla intentara subir otro. */
async function ocultarPendiente(pagina: Page) {
  let subio = false;
  await pagina.route('**/api/suscripcion/pagos', (ruta) => {
    subio = true;
    return ruta.fallback();
  });
  await pagina.route('**/api/suscripcion', async (ruta) => {
    const respuesta = await ruta.fetch();
    const cuerpo = await respuesta.json();
    if (!subio) cuerpo.pago_pendiente = null;
    await ruta.fulfill({ response: respuesta, json: cuerpo });
  });
}

test('Nequi muestra el monto del pase y permite copiar solo el celular, incluso a mano', async ({ page }, info) => {
  const clave = await abrirTienda(page, info.project.name === 'movil-360');
  const { pases } = await apiComo(page, uidDe(clave), '/suscripcion');
  const cuenta = { banco: 'Nequi', tipo: 'Billetera', numero: '3000000000', titular: 'Titular de prueba' };
  await page.route('**/api/suscripcion', (ruta) =>
    ruta.fulfill({ json: { pases, cuentas: [cuenta], pago_pendiente: null, ultimo_revisado: null } }),
  );
  // La primera copia funciona y la segunda simula un navegador sin permiso. Nunca toca el portapapeles real.
  const copias: string[] = [];
  await page.exposeFunction('copiarDePrueba', (texto: string) => {
    if (copias.length) throw new Error('Sin permiso');
    copias.push(texto);
  });
  await page.getByRole('navigation', { name: 'Secciones' }).getByRole('link', { name: 'Suscripción' }).click();
  const destino = page.getByRole('region', { name: /Dónde pagar/ });
  await expect(destino.getByText(cuenta.numero, { exact: true })).toBeVisible();
  await expect(destino.getByText(cuenta.titular, { exact: true })).toBeVisible();
  await expect(destino).toContainText('No vuelvas a pagar');
  for (const [dias, precio] of [[7, 14_900], [15, 27_900], [30, 49_900]] as const) {
    await page.getByRole('radio', { name: new RegExp(`Pase de ${dias} días`) }).check();
    await expect(destino).toContainText(formatoCOP(precio));
  }
  await captura(page, 'nequi-tienda-' + page.viewportSize()!.width);
  const copiar = destino.getByRole('button', { name: 'Copiar celular de Nequi' });
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: Reflect.get(window, 'copiarDePrueba') } });
  });
  await copiar.click();
  await expect(destino.getByRole('status')).toHaveText('Celular copiado.');
  expect(copias).toEqual([cuenta.numero]);
  await copiar.click();
  await expect(destino.getByRole('status')).toContainText('cópialo manualmente');
  expect(await page.evaluate(() => window.getSelection()?.toString())).toBe(cuenta.numero);
  await expect(page.getByText('Elige la foto o la captura de pantalla del pago.')).toHaveCount(0);
  await sinDesborde(page);
});

test('pases, cuentas, rechazos de la captura, pago en revisión y segundo pago rechazado', async ({ page }, info) => {
  const ancho = page.viewportSize()!.width;
  const movil = info.project.name === 'movil-360';
  const errores: string[] = [];
  // Esperados: los rechazos de la subida (400 y 409) y el 404 `sin_negocio` de /api/negocio si esta spec crea la tienda.
  const esperado = (url: string) => url.includes('/api/suscripcion/pagos') || url.endsWith('/api/negocio');
  page.on('console', (m) => m.type() === 'error' && !esperado(m.location().url) && errores.push(`${m.text()} · ${m.location().url}`));
  page.on('pageerror', (e) => errores.push(String(e)));

  const clave = await abrirTienda(page, movil);
  const servidor = await apiComo(page, uidDe(clave), '/suscripcion');
  await page.getByRole('navigation', { name: 'Secciones' }).getByRole('link', { name: 'Suscripción' }).click();
  await expect(page.getByRole('heading', { name: 'Suscripción', level: 1 })).toBeVisible();
  await expect(page.getByText('En prueba', { exact: true })).toBeVisible();

  // Precios y días salen del servidor.
  for (const pase of servidor.pases) {
    const opcion = page.getByRole('radio', { name: new RegExp(pase.nombre) });
    await expect(opcion).toBeVisible();
    await expect(page.locator('label', { has: opcion })).toContainText(formatoCOP(pase.precio_cop));
    await expect(page.locator('label', { has: opcion })).toContainText(`${pase.dias} días`);
  }
  // El Worker de Playwright entrega el destino ficticio y valida las subidas con la misma configuración.
  await expect(page.getByText('Banco de prueba')).toBeVisible();
  await expect(page.getByText('000-000000-00')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copiar celular de Nequi' })).toHaveCount(0);

  // Sin pase elegido: lo dice y no envía.
  const enviar = page.getByRole('button', { name: 'Enviar captura' });
  const campo = page.getByLabel('Foto o captura del pago');
  await campo.setInputFiles({ name: 'pago.png', mimeType: 'image/png', buffer: PNG });
  await enviar.click();
  await expect(page.getByText('Elige uno de los pases.')).toBeVisible();

  const [pase] = servidor.pases.slice(-1);
  await page.getByRole('radio', { name: new RegExp(pase.nombre) }).check();
  await expect(page.getByText('Elige uno de los pases.')).toHaveCount(0);
  await expect(page.getByText(`Transfiere exactamente ${formatoCOP(pase.precio_cop)}`)).toBeVisible();
  await sinDesborde(page);
  await captura(page, `suscripcion-${ancho}`);

  // Rechazos en el navegador, antes de subir.
  await campo.setInputFiles({ name: 'notas.txt', mimeType: 'text/plain', buffer: Buffer.from('no soy una foto') });
  await expect(page.getByText('Ese archivo no es una foto. Sube la captura en JPG, PNG o WebP.')).toBeVisible();
  await campo.setInputFiles({ name: 'grande.png', mimeType: 'image/png', buffer: Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024)]) });
  await expect(page.getByText(/La foto pesa 2,0 MB y el máximo es 2 MB/)).toBeVisible();
  await sinDesborde(page);
  if (movil) await captura(page, 'suscripcion-error-360');

  // Un texto con nombre de imagen pasa el navegador, pero el servidor mira los bytes: 400 traducido junto al campo.
  await campo.setInputFiles({ name: 'falsa.png', mimeType: 'image/png', buffer: Buffer.from('tampoco soy una foto') });
  await enviar.click();
  await expect(page.getByText('No pudimos leer esa imagen. Sube una captura en JPG, PNG o WebP.')).toBeVisible();
  await expect(campo).toBeFocused();

  // Captura válida → pago en revisión.
  await campo.setInputFiles({ name: 'pago.png', mimeType: 'image/png', buffer: PNG });
  await enviar.click();
  await expect(page.getByText('Lo estamos revisando')).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Lo estamos revisando' })).toContainText(formatoCOP(pase.precio_cop));
  await expect(campo).toHaveCount(0);
  expect((await apiComo(page, uidDe(clave), '/suscripcion')).pago_pendiente).toMatchObject({ plan: pase.id, amount_cop: pase.precio_cop });
  await sinDesborde(page);
  if (movil) await captura(page, 'suscripcion-pendiente-360');

  // Segundo pago con la pantalla desactualizada (como desde otro celular): el servidor responde 409 y se explica.
  await ocultarPendiente(page);
  await page.reload();
  await page.getByRole('radio', { name: new RegExp(servidor.pases[0].nombre) }).check();
  await campo.setInputFiles({ name: 'otro.png', mimeType: 'image/png', buffer: PNG });
  await enviar.click();
  await expect(page.getByText('solo puede haber un pago en revisión a la vez')).toBeVisible();
  await expect(page.getByText('Lo estamos revisando')).toBeVisible();
  // Sigue el primero: el segundo no se guardó.
  expect((await apiComo(page, uidDe(clave), '/suscripcion')).pago_pendiente).toMatchObject({ plan: pase.id });
  await sinDesborde(page);

  expect(errores).toEqual([]);
});

test('dos sesiones: la tienda ve la revisión del pase y los cambios de acceso de la consola al volver', async ({ page, browser, baseURL }, info) => {
  const ancho = page.viewportSize()!.width;
  const tienda = `Tienda del pase ${SUFIJO} ${ancho}`;
  const clave = `pase_${ancho}`;
  await tiendaNueva(page, clave, ancho === 360 ? '383' : '384', tienda);
  const antes = await apiComo(page, uidDe(clave), '/negocio');
  const abrir = (nombre: string) => page.getByRole('navigation', { name: 'Secciones' }).getByRole('link', { name: nombre }).click();
  await abrir('Suscripción');
  const enviar = async (nombre: string) => {
    await page.getByRole('radio', { name: /Pase de 7 días/ }).check();
    await page.getByLabel('Foto o captura del pago').setInputFiles({ name: nombre, mimeType: 'image/png', buffer: PNG });
    await page.getByRole('button', { name: 'Enviar captura' }).click();
    await expect(page.getByText('Lo estamos revisando')).toBeVisible();
  };
  // Si se desmonta el formulario, un archivo que ya no se ve nunca se debe enviar.
  await page.getByRole('radio', { name: /Pase de 7 días/ }).check();
  const capturaPago = page.getByLabel('Foto o captura del pago');
  await capturaPago.setInputFiles({ name: 'anterior.png', mimeType: 'image/png', buffer: PNG });
  await page.route('**/api/suscripcion', (r) => r.fulfill({ status: 503, json: { error: 'temporal' } }), { times: 1 });
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.getByText('No pudimos cargar los pases')).toBeVisible();
  await page.getByRole('button', { name: 'Volver a intentar' }).click();
  await expect(capturaPago).toHaveValue('');
  await page.getByRole('button', { name: 'Enviar captura' }).click();
  await expect(page.getByText('Elige la foto o la captura de pantalla del pago.')).toBeVisible();
  // Se retiró la configuración de cobro mientras la pantalla seguía abierta.
  await page.route('**/api/suscripcion/pagos', (r) => r.fulfill({ status: 503, json: { error: 'pagos_no_configurados' } }), { times: 1 });
  await capturaPago.setInputFiles({ name: 'anterior.png', mimeType: 'image/png', buffer: PNG });
  await page.getByRole('button', { name: 'Enviar captura' }).click();
  await expect(page.getByText('Todavía no hay cuentas para pagar')).toBeVisible();
  await expect(page.getByText(/No repitas el pago/)).toBeVisible();
  await expect(page.getByText('Banco de prueba')).toHaveCount(0);
  await expect(capturaPago).toHaveCount(0);
  await sinDesborde(page);
  await page.reload();
  await expect(capturaPago).toHaveValue('');
  expect((await apiComo(page, uidDe(clave), '/suscripcion')).pago_pendiente).toBeNull();
  await enviar('pago.png');
  const admin = await browser.newPage({ baseURL, viewport: page.viewportSize(), locale: 'es-CO', timezoneId: 'America/Bogota' });
  try {
    await entrar(admin, 'admin@ejemplo.test', uidDe(`revisa_${ancho}`));
    await expect(admin.getByRole('heading', { name: 'Crea tu tienda' })).toBeVisible();
    await admin.goto('/superadmin/pagos');
    const fila = admin.getByRole('listitem').filter({ hasText: tienda });
    await fila.getByRole('button', { name: 'Rechazar' }).click();
    await fila.getByLabel('Motivo del rechazo').fill('Revisa la referencia del pago');
    await fila.getByRole('button', { name: 'Sí, rechazar' }).click();
    await expect(fila).toHaveCount(0);
    await page.getByRole('button', { name: 'Consultar estado del pago' }).click();
    await expect(page.getByText(/Revisa la referencia del pago/)).toBeVisible();
    await page.getByRole('radio', { name: /Pase de 7 días/ }).check();
    await page.getByRole('button', { name: 'Enviar captura' }).click();
    await expect(page.getByText('Elige la foto o la captura de pantalla del pago.')).toBeVisible();
    await enviar('corregido.png');
    await admin.reload();
    await fila.getByRole('button', { name: 'Aprobar' }).click();
    await fila.getByRole('button', { name: 'Sí, aprobar' }).click();
    await expect(fila).toHaveCount(0);
    expect((await apiComo(page, uidDe(clave), '/negocio')).vence_en).toBe(antes.vence_en + 7 * 86_400_000);
    await abrir('Mostrador');
    await abrir('Suscripción');
    await expect(page.getByText('Activo', { exact: true })).toBeVisible();
    await expect(page.getByText('Lo estamos revisando')).toHaveCount(0);
    await expect(page.getByRole('banner')).toContainText('Te quedan 10 días');
    await sinDesborde(page);
    await admin.getByRole('link', { name: 'Negocios', exact: true }).click();
    await admin.getByLabel('Buscar negocio').fill(tienda);
    await admin.getByRole('button', { name: 'Buscar', exact: true }).click();
    await expect(admin.getByText(`1 negocio con «${tienda}»`)).toBeVisible();
    const accion = async (nombre: string, resultado: string) => {
      await fila.getByRole('button', { name: nombre, exact: true }).click();
      await fila.getByLabel('Motivo').fill('Control de acceso del piloto');
      await fila.getByRole('button', { name: `Sí, ${nombre.toLowerCase()}` }).click();
      await expect(fila).toContainText(resultado);
    };
    await accion('Suspender', 'quedó suspendida');
    await abrir('Mostrador');
    await expect(page.getByText('Tu tienda está suspendida')).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Secciones' })).toHaveCount(0);
    await accion('Reactivar', 'quedó reactivada');
    // Chrome sin ventana no garantiza cambios de foco entre dos contextos aislados.
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect(page.getByRole('heading', { name: 'Mostrador', level: 1 })).toBeVisible();
    await sinDesborde(page);
  } finally {
    await admin.close();
  }
});
