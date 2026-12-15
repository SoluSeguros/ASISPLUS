/**
 * sw.js — Service Worker
 * Cachea la "carcasa" de la aplicación para que cargue rápido y funcione como
 * app instalada (PWA). El nombre de la caché incluye la versión (version.js):
 * al subir la versión se crea una caché nueva, se borran las viejas y se avisa
 * al usuario para que actualice. Las llamadas a Supabase/CDN NO se cachean.
 */
importScripts('./js/version.js');

const CACHE = 'casos-cache-' + APP_VERSION;

const ASSETS = [
  './asisplus.html',
  './manifest.json',
  './css/styles.css?v=' + APP_VERSION,
  './js/version.js?v=' + APP_VERSION,
  './js/config.js?v=' + APP_VERSION,
  './js/utils.js?v=' + APP_VERSION,
  './js/state.js?v=' + APP_VERSION,
  './js/buscar.js?v=' + APP_VERSION,
  './js/dom.js?v=' + APP_VERSION,
  './js/supabase.js?v=' + APP_VERSION,
  './js/auth.js?v=' + APP_VERSION,
  './js/relationship.js?v=' + APP_VERSION,
  './js/excel.js?v=' + APP_VERSION,
  './js/parque.js?v=' + APP_VERSION,
  './js/vistas-bd.js?v=' + APP_VERSION,
  './js/apl.js?v=' + APP_VERSION,
  './js/casos.js?v=' + APP_VERSION,
  './js/audio.js?v=' + APP_VERSION,
  './js/camara.js?v=' + APP_VERSION,
  './js/fotos.js?v=' + APP_VERSION,
  './js/croquis.js?v=' + APP_VERSION,
  './js/lugarimpacto.js?v=' + APP_VERSION,
  './js/instalarapp.js?v=' + APP_VERSION,
  './js/usuarios.js?v=' + APP_VERSION,
  './js/empresa.js?v=' + APP_VERSION,
  './js/equidad.js?v=' + APP_VERSION,
  './js/vehiculos-empresa.js?v=' + APP_VERSION,
  './js/mapa-empresa.js?v=' + APP_VERSION,
  './js/servicios.js?v=' + APP_VERSION,
  './js/infracciones.js?v=' + APP_VERSION,
  './js/reclamaciones.js?v=' + APP_VERSION,
  './js/detalle.js?v=' + APP_VERSION,
  './js/terceros.js?v=' + APP_VERSION,
  './js/cierre.js?v=' + APP_VERSION,
  './js/ui.js?v=' + APP_VERSION,
  './js/segvial.js?v=' + APP_VERSION,
  './js/ficha-empresa.js?v=' + APP_VERSION,
  './js/dashboard.js?v=' + APP_VERSION,
  './js/novedades.js?v=' + APP_VERSION,
  './js/aviso-obligatorio.js?v=' + APP_VERSION,
  './js/recorrido.js?v=' + APP_VERSION,
  './js/main.js?v=' + APP_VERSION,
  './js/conexion.js?v=' + APP_VERSION,
  './js/offline.js?v=' + APP_VERSION,
  './js/pwa.js?v=' + APP_VERSION,
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png',
  './icons/soluasistencia.png',
  './icons/soluasistencia-trans.png',
  // Módulo de contratos legales (integrado, mismo origen y misma sesión).
  './contratos/casos.html',
  './contratos/formularios2.html',
  // Formulario de Equidad (integrado bajo /equidad/). La plantilla pesa 180 KB
  // y sin ella el formulario no sirve: el asistente la necesita en la vía,
  // justo donde no hay señal.
  './equidad/index.html',
  './equidad/plantilla.pdf',
  // Guarda el PDF en el caso; sin señal lo deja en la cola de offline.js.
  './equidad/guardar-en-caso.js?v=' + APP_VERSION
];

// Librerías de terceros que el formulario de Equidad necesita para armar el
// PDF. Son las únicas externas que se guardan, y a propósito: sin ellas, sin
// señal, el asistente llena el formulario y no puede generar nada. Van con la
// versión clavada en la URL, así que no cambian solas.
//
// OJO: van en una pasada aparte de ASSETS. cache.addAll() falla ENTERO si una
// sola URL falla, y un CDN lento dejaría la app sin precachear.
const EXTERNOS_EQUIDAD = [
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.worker.min.js',
  'https://unpkg.com/pdf-lib@1.17.1/dist/pdf-lib.min.js',
  'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css',
  'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js',
  // Para guardar el PDF en el caso. Sin ella, abierto sin señal, el PDF igual
  // queda en la cola y lo sube ASIS PLUS después; con ella lo sube la misma
  // página en cuanto vuelve la señal.
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'
];

// Instalación: precachear la carcasa (sin activar todavía).
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(ASSETS).catch(() => {});
    // Cada una por su lado y sin cortar la instalación si alguna falla.
    await Promise.all(EXTERNOS_EQUIDAD.map(url =>
      cache.add(new Request(url, { mode: 'cors' })).catch(() => {})));
  })());
});

// Activación: borrar cachés de versiones anteriores.
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const claves = await caches.keys();
    await Promise.all(claves.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

// La página pide activar la nueva versión.
self.addEventListener('message', event => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

// Estrategia: RED PRIMERO para recursos propios (siempre lo más nuevo estando
// en línea) y caché como respaldo sin conexión. Supabase y CDN van directo.
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) {
    // Las librerías del formulario de Equidad se guardan al instalar, pero
    // hasta ahora nunca se servían desde aquí: sin señal dependían de la caché
    // del navegador. Primero la red, como siempre; la copia guardada solo
    // cuando no hay red. Cualquier otra URL externa sigue yendo directo.
    if (EXTERNOS_EQUIDAD.includes(req.url)) {
      event.respondWith(
        fetch(req).catch(() => caches.match(req, { ignoreVary: true })
          .then(m => m || Response.error()))
      );
    }
    return;
  }

  // 'no-store' evita que el fetch pase por la caché HTTP del navegador: así, al
  // publicar una versión nueva, SIEMPRE se descargan los archivos frescos del
  // servidor (antes el navegador podía servir un .js viejo aunque cambiara la
  // versión). Sin conexión se responde desde la caché del propio SW.
  event.respondWith(
    fetch(req, { cache: 'no-store' })
      .then(res => {
        // Solo se guarda lo que llegó BIEN: cachear un 404/500 de un despliegue
        // a medias dejaría ese error servido sin conexión hasta cambiar de versión.
        if (res.ok) {
          const copia = res.clone(); // clonar YA, antes de que el navegador consuma el body
          caches.open(CACHE).then(c => c.put(req, copia)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then(m => {
        if (m) return m;
        // Respaldo a la carcasa SOLO para navegaciones. Devolver el HTML ante un
        // .js o .css no cacheado no arregla nada: el navegador lo rechaza por
        // MIME y el fallo real (el archivo que falta) queda oculto.
        if (req.mode === 'navigate') return caches.match('./asisplus.html');
        return Response.error();
      }))
  );
});
