// Service worker de TuListaNegra (MOS-05): guarda el esqueleto de la app (HTML, JS, CSS, fuentes, iconos) para abrirla
// sin red. Red primero; si falta la conexión o un módulo de una versión anterior, busca su copia local.
// NUNCA guarda /api/* ni /__dev/*: datos privados y sesión van siempre a la red (lo vigila scripts/check-release.mjs).
const CACHE = 'tln-esqueleto-v1'; // mismo formato: mantener los archivos de las pestañas abiertas al actualizar
const ESQUELETO = '/'; // la SPA es el mismo HTML en cualquier ruta
const DESTINOS = new Set(['document', 'script', 'style', 'font', 'image', 'manifest']);

const seGuarda = (url) => url.origin === location.origin && !/^\/(api|__dev)(\/|$)/.test(url.pathname);

// Pages puede contestar 200 con la página de inicio al pedir un archivo que ya no existe.
const esHtml = (respuesta) => /^(text\/html|application\/xhtml\+xml)\b/i.test(respuesta.headers.get('Content-Type') ?? '');
const sirve = (clave, respuesta) => respuesta.ok && respuesta.type === 'basic' && (clave === ESQUELETO ? esHtml(respuesta) : !esHtml(respuesta));

async function copiaLocal(clave, alternativa = Response.error()) {
  const cache = await caches.open(CACHE);
  // El navegador pide los módulos con Origin, pero la primera carga los guardó sin esa cabecera.
  const guardada = await cache.match(clave, { ignoreVary: true });
  return guardada && sirve(clave, guardada) ? guardada : alternativa;
}

self.addEventListener('install', (evento) => {
  // El HTML nuevo necesita sus propios archivos. Actualizarlos juntos en la siguiente navegación con red.
  evento.waitUntil(
    caches.open(CACHE).then(async (cache) => {
      const inicio = await cache.match(ESQUELETO, { ignoreVary: true });
      if (!inicio || !sirve(ESQUELETO, inicio)) await cache.add(ESQUELETO);
      await self.skipWaiting();
    }),
  );
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(self.clients.claim());
});

async function guardarRecurso(cache, url) {
  const respuesta = await fetch(url);
  if (sirve(url, respuesta)) await cache.put(url, respuesta);
}

// En la primera carga la página se pidió antes de que existiera este worker: la página manda lo que ya cargó.
self.addEventListener('message', (evento) => {
  if (!Array.isArray(evento.data)) return;
  const urls = evento.data.filter((u) => typeof u === 'string' && seGuarda(new URL(u)));
  evento.waitUntil(caches.open(CACHE).then((cache) => Promise.allSettled(urls.map((url) => guardarRecurso(cache, url)))));
});

self.addEventListener('fetch', (evento) => {
  const pedido = evento.request;
  // Lo demás (fetch() de la app, otros orígenes, envíos) no se toca: va a la red como si no hubiera worker.
  if (pedido.method !== 'GET' || !DESTINOS.has(pedido.destination) || !seGuarda(new URL(pedido.url))) return;
  const clave = pedido.mode === 'navigate' ? ESQUELETO : pedido;
  evento.respondWith(
    fetch(pedido).then(
      (respuesta) => {
        if (sirve(clave, respuesta)) {
          const copia = respuesta.clone();
          evento.waitUntil(caches.open(CACHE).then((cache) => cache.put(clave, copia)));
        } else if (clave !== ESQUELETO && (respuesta.ok || respuesta.status === 404 || respuesta.status === 410)) {
          return copiaLocal(clave, respuesta);
        }
        return respuesta;
      },
      () => copiaLocal(clave),
    ),
  );
});
