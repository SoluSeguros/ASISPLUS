/**
 * supabase.js
 * Crea el cliente de Supabase que usa toda la aplicación. La lectura de cada
 * tabla vive en sus módulos (parque.js, vistas-bd.js).
 */
const db = window.supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey);

/* ------------------------------------------------------------------ *
 *  Rol "consulta": ve todo, como el administrador, y no modifica nada.
 *
 *  Quien manda es la base de datos (RLS, migración 20261204_rol_consulta):
 *  rechaza cualquier inserción, cambio o borrado de este rol. Esto es la
 *  segunda capa: ninguna escritura sale del navegador, y la persona ve un
 *  aviso claro en vez de un error técnico. La pantalla, además, oculta los
 *  botones de acción (css: body[data-rol="consulta"]).
 * ------------------------------------------------------------------ */
const MSG_SOLO_CONSULTA = 'Este usuario es de solo consulta: puede ver la información, pero no modificarla.';

function esSoloConsulta() {
  return !!(typeof state !== 'undefined' && state.perfil && state.perfil.rol === 'consulta');
}

let _avisoConsultaEn = 0;
function avisarSoloConsulta() {
  if (Date.now() - _avisoConsultaEn < 2500) return;
  _avisoConsultaEn = Date.now();
  if (typeof showStatus === 'function') showStatus('👁️ ' + MSG_SOLO_CONSULTA, 'info');
}

// Lo que recibe el código que intentó escribir: el mismo { data, error } de
// Supabase, sin tocar la red. El mensaje no habla de "red" ni de "fetch" a
// propósito: así el modo sin señal no lo confunde con una caída y no lo
// guarda como pendiente de subir.
function _errorSoloConsulta() {
  return { message: MSG_SOLO_CONSULTA, code: 'SOLO_CONSULTA', details: '', hint: '' };
}
function _consultaBloqueada() {
  avisarSoloConsulta();
  const res = { data: null, error: _errorSoloConsulta(), count: null, status: 403, statusText: 'Solo consulta' };
  // Acepta cualquier encadenado (.eq().select().single()…) y al final resuelve
  // con el error.
  const cadena = new Proxy(function () {}, {
    get(_, prop) {
      if (prop === 'then') return (ok, mal) => Promise.resolve(res).then(ok, mal);
      if (prop === 'catch' || prop === 'finally') return f => Promise.resolve(res)[prop](f);
      return () => cadena;
    }
  });
  return cadena;
}

// El latido de presencia ("en línea") sí se permite: solo toca last_seen de
// su propio perfil, y la base ya limita esa columna (20260903).
function _esSoloLatido(tabla, metodo, valores) {
  return tabla === 'perfiles' && metodo === 'update' && valores &&
    Object.keys(valores).every(k => k === 'last_seen');
}

(function protegerSoloConsulta() {
  const fromOriginal = db.from.bind(db);
  db.from = function (tabla) {
    const qb = fromOriginal(tabla);
    if (!esSoloConsulta()) return qb;
    ['insert', 'update', 'upsert', 'delete'].forEach(metodo => {
      const original = qb[metodo].bind(qb);
      qb[metodo] = function (valores, ...resto) {
        if (_esSoloLatido(tabla, metodo, valores)) return original(valores, ...resto);
        return _consultaBloqueada();
      };
    });
    return qb;
  };

  const rpcOriginal = db.rpc.bind(db);
  db.rpc = function (...args) {
    return esSoloConsulta() ? _consultaBloqueada() : rpcOriginal(...args);
  };

  // Archivos: subir, reemplazar, mover o borrar tampoco sale.
  function envolverStorage(storage) {
    if (!storage || storage._soloConsulta) return storage;
    const bucketOriginal = storage.from.bind(storage);
    storage.from = function (bucket) {
      const api = bucketOriginal(bucket);
      if (!esSoloConsulta()) return api;
      ['upload', 'update', 'remove', 'move', 'copy', 'uploadToSignedUrl', 'createSignedUploadUrl'].forEach(m => {
        if (typeof api[m] === 'function') {
          api[m] = () => { avisarSoloConsulta(); return Promise.resolve({ data: null, error: _errorSoloConsulta() }); };
        }
      });
      return api;
    };
    storage._soloConsulta = true;
    return storage;
  }
  // Según la versión de supabase-js, db.storage es un getter que crea un
  // cliente nuevo en cada lectura, o un objeto fijo.
  const desc = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(db), 'storage');
  if (desc && desc.get) {
    Object.defineProperty(db, 'storage', {
      configurable: true,
      get() { return envolverStorage(desc.get.call(db)); }
    });
  } else {
    envolverStorage(db.storage);
  }
})();
