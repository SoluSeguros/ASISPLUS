/**
 * guardar-en-caso.js
 * El PDF del formulario de Equidad queda guardado en el caso, no solo en el
 * teléfono.
 *
 * Antes el PDF solo se descargaba: si el asistente lo borraba, cambiaba de
 * teléfono o no lo mandaba, la declaración firmada no quedaba en ninguna parte
 * del sistema. Ahora, al tocar «Guardar PDF», se descarga como siempre Y además
 * se sube al caso (bucket documentos-casos, carpeta <numero_caso>/equidad/) y
 * se agrega a «Documentos del caso». Lo ven la administración, los gestores,
 * Seguridad Vial y la empresa del caso en su portal, como cualquier otro
 * documento del caso.
 *
 * Reglas (acordadas el 15/12/2026):
 *  - Se guardan TODAS las versiones que se generen. Cada una es un documento
 *    firmado: reemplazar la anterior borraría una firma.
 *  - Abierto desde un caso, se guarda en ese caso sin preguntar nada. Solo si
 *    la placa del formulario no es la del caso, se pregunta (puede ser un
 *    borrador viejo de otro accidente).
 *  - Abierto desde el menú (sin caso), pregunta «¿De qué caso es?» y sugiere
 *    los casos con esa placa.
 *  - Sin señal, el PDF se guarda en el teléfono y se sube solo cuando vuelva
 *    (la cola de js/offline.js, la misma de las fotos).
 *
 * Esta página es otra página del mismo origen: comparte la sesión de ASIS
 * PLUS (localStorage) y la cola sin señal (IndexedDB), pero no su código. Por
 * eso aquí se crea el cliente de Supabase y no se usa nada más de la app.
 */

/* global SUPABASE_CONFIG, guardarDocCasoResiliente, sincronizarPendientes, _all, showToast, fields */

// Cliente de Supabase con la sesión de ASIS PLUS. Sin señal la librería puede
// no haber cargado: entonces db = null, el PDF se encola igual y lo sube ASIS
// PLUS al volver la señal.
var db = (window.supabase && typeof SUPABASE_CONFIG !== 'undefined')
  ? window.supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey)
  : null;

const EQ_BUCKET = 'documentos-casos';
// El caso elegido a mano mientras la página está abierta. A propósito NO se
// guarda en el teléfono: la próxima vez que se abra el formulario puede ser
// otro accidente del mismo vehículo, y entonces se vuelve a preguntar.
let _eqCasoManual = null;
let _eqUltimo = null;                          // { bytes, nombre }: el último PDF, para reintentar
let _eqGuardando = false;

/* ------------------------------------------------------------------ *
 *  Utilidades
 * ------------------------------------------------------------------ */

function _eqEsc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function _eqNormPlaca(p) {
  return String(p || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/** Un número de caso que sirve como carpeta (nada de barras ni espacios). */
function _eqNumeroValido(n) {
  return /^[A-Za-z0-9][A-Za-z0-9._-]{0,60}$/.test(String(n || ''));
}

function _eqSinSenal() {
  return !navigator.onLine;
}

/**
 * Espera una promesa como máximo `ms`; si tarda más, devuelve `porDefecto`.
 * Las consultas de Supabase no son promesas completas (no traen .catch):
 * Promise.resolve las convierte.
 */
function _eqConTiempo(promesa, ms, porDefecto) {
  return Promise.race([
    Promise.resolve(promesa).catch(() => porDefecto),
    new Promise(r => setTimeout(() => r(porDefecto), ms))
  ]);
}

/** El prellenado que mandó ASIS PLUS (?prefill=), o {}. */
function _eqPrefill() {
  const crudo = new URLSearchParams(location.search).get('prefill');
  if (!crudo) return {};
  try {
    const b64 = crudo.replace(/-/g, '+').replace(/_/g, '/');
    const d = JSON.parse(decodeURIComponent(escape(atob(b64))));
    return (d && typeof d === 'object') ? d : {};
  } catch (_) { return {}; }
}

/** El caso del que se abrió el formulario (?volver=, o el del prellenado). */
function _eqCasoDeLaUrl() {
  const pre = _eqPrefill();
  const numero = new URLSearchParams(location.search).get('volver') || pre.casoOrigen || '';
  return _eqNumeroValido(numero) ? { numero, placa: pre.placa || '' } : null;
}

/**
 * El caso donde se guarda. Si mientras la página está abierta ya se eligió uno
 * a mano (desde el menú, o porque la placa no cuadraba), manda ese.
 */
function _eqCasoElegido() {
  return _eqCasoManual ? Object.assign({}, _eqCasoManual) : _eqCasoDeLaUrl();
}

/**
 * `placaForm`: la placa que tenía el formulario cuando la persona eligió este
 * caso a mano. Mientras siga siendo esa, no se vuelve a preguntar por la placa
 * distinta: ya lo decidió.
 */
function _eqRecordarCaso(caso, placaForm) {
  _eqCasoManual = { numero: caso.numero, placa: caso.placa || '', placaOk: _eqNormPlaca(placaForm) };
}

/** La sesión guardada por ASIS PLUS (sirve sin señal: no consulta la red). */
function _eqSesionLocal() {
  try {
    const ref = new URL(SUPABASE_CONFIG.url).hostname.split('.')[0];
    const s = JSON.parse(localStorage.getItem('sb-' + ref + '-auth-token') || 'null');
    return (s && s.user && s.user.id) ? s : null;
  } catch (_) { return null; }
}

/** Quién generó el PDF: el id y, si se puede averiguar, el nombre. */
async function _eqQuien() {
  const s = _eqSesionLocal();
  const uid = (s && s.user && s.user.id) || '';
  if (!uid) return { uid: '', nombre: '' };
  const clave = 'asisplus-equidad-nombre-' + uid;
  let nombre = '';
  try { nombre = sessionStorage.getItem(clave) || ''; } catch (_) {}
  if (!nombre && db && !_eqSinSenal()) {
    const r = await _eqConTiempo(
      db.from('perfiles').select('nombre').eq('id', uid).maybeSingle(), 5000, null);
    nombre = (r && r.data && r.data.nombre) || '';
    if (nombre) { try { sessionStorage.setItem(clave, nombre); } catch (_) {} }
  }
  return { uid, nombre };
}

/** El texto de un error, sin el punto final (el aviso pone el suyo). */
function _eqMsgError(e) {
  return _eqEsc(String((e && e.message) || e || 'error desconocido').trim().replace(/\.+$/, ''));
}

function _eqHora(d) {
  return d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
}

/* ------------------------------------------------------------------ *
 *  Estilos y avisos en pantalla
 * ------------------------------------------------------------------ */

function _eqEstilos() {
  if (document.getElementById('eqEstilos')) return;
  const st = document.createElement('style');
  st.id = 'eqEstilos';
  st.textContent = `
    .eq-estado{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:8px 12px 0;padding:10px 12px;
      border-radius:12px;font-size:14px;line-height:1.35;background:#eef6f1;border:1px solid #cfe7d9;color:#14532d}
    .eq-estado.pendiente{background:#fff8e6;border-color:#f3dfa6;color:#6b4e00}
    .eq-estado.error{background:#fdeeee;border-color:#f3c4c4;color:#7f1d1d}
    .eq-estado.neutro{background:#f1f4f8;border-color:#dbe1e8;color:#334155}
    .eq-estado-txt{flex:1 1 220px}
    .eq-estado button{flex:0 0 auto}
    .eqc-fondo{position:fixed;inset:0;z-index:3000;background:rgba(15,23,42,.55);display:flex;
      align-items:flex-end;justify-content:center}
    @media (min-width:600px){.eqc-fondo{align-items:center}}
    .eqc-caja{background:#fff;width:100%;max-width:520px;max-height:88vh;display:flex;flex-direction:column;
      border-radius:18px 18px 0 0;padding:18px 16px calc(16px + env(safe-area-inset-bottom));box-shadow:0 -6px 30px rgba(0,0,0,.25)}
    @media (min-width:600px){.eqc-caja{border-radius:18px}}
    .eqc-caja h2{font-size:18px;font-weight:700;margin:0 0 6px;color:#17213b}
    .eqc-sub{font-size:14px;color:#475569;margin:0 0 12px}
    .eqc-lista{overflow:auto;flex:1 1 auto;margin:10px 0;display:flex;flex-direction:column;gap:8px;min-height:60px}
    .eqc-caso{display:block;width:100%;text-align:left;border:1px solid #dbe1e8;border-radius:12px;background:#fff;
      padding:10px 12px;font-size:14px;color:#1f2937}
    .eqc-caso:active,.eqc-caso:hover{border-color:#008f45;background:#f3fbf6}
    .eqc-caso b{font-size:15px;color:#17213b}
    .eqc-caso .eqc-placa{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:6px;background:#17213b;
      color:#fff;font-size:12px;font-weight:700;letter-spacing:.5px}
    .eqc-caso .eqc-placa.igual{background:#008f45}
    .eqc-caso small{display:block;color:#64748b;margin-top:2px}
    .eqc-vacio{font-size:14px;color:#64748b;padding:8px 2px}
    .eqc-acciones{display:flex;flex-direction:column;gap:8px}
  `;
  document.head.appendChild(st);
}

/**
 * La línea que queda fija bajo el encabezado con lo que pasó con el último
 * PDF. El aviso flotante dura dos segundos y medio; esto se queda, para que el
 * asistente pueda mirar después si la declaración ya subió.
 */
function _eqEstado(tipo, texto, accion) {
  _eqEstilos();
  let box = document.getElementById('eqEstadoCaso');
  if (!box) {
    box = document.createElement('div');
    box.id = 'eqEstadoCaso';
    box.setAttribute('role', 'status');
    const ancla = document.querySelector('.top-utility-bar') || document.querySelector('main');
    if (ancla && ancla.parentNode) ancla.parentNode.insertBefore(box, ancla.nextSibling);
    else document.body.prepend(box);
  }
  box.className = 'eq-estado ' + (tipo || '');
  box.innerHTML = `<span class="eq-estado-txt">${texto}</span>`;
  if (accion) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn btn-sm btn-success';
    b.textContent = accion.texto;
    b.addEventListener('click', accion.fn);
    box.appendChild(b);
  }
}

/** Aviso flotante que dura más que el normal (los mensajes aquí son largos). */
function _eqToast(msg) {
  if (typeof showToast !== 'function') return;
  showToast(msg);
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => {
    const t = document.getElementById('toastApp');
    if (t) t.style.display = 'none';
  }, 5000);
}

const _eqAccionGuardar = () => ({
  texto: 'Guardar en un caso',
  fn: () => { if (_eqUltimo) guardarPdfEquidadEnCaso(_eqUltimo.bytes, _eqUltimo.nombre, { elegir: true }); }
});

/* ------------------------------------------------------------------ *
 *  Ventanas: elegir el caso, y placa que no cuadra
 * ------------------------------------------------------------------ */

function _eqVentana(html) {
  _eqEstilos();
  const fondo = document.createElement('div');
  fondo.className = 'eqc-fondo';
  fondo.setAttribute('role', 'dialog');
  fondo.setAttribute('aria-modal', 'true');
  fondo.innerHTML = `<div class="eqc-caja">${html}</div>`;
  document.body.appendChild(fondo);
  return fondo;
}

/** La placa del formulario no es la del caso: ¿qué hacemos? */
function _eqPreguntarPlacaDistinta(caso, placaForm) {
  return new Promise(resolve => {
    const v = _eqVentana(`
      <h2>La placa no coincide</h2>
      <p class="eqc-sub">El formulario dice <b>${_eqEsc(placaForm)}</b> y el caso
        <b>${_eqEsc(caso.numero)}</b> es de la placa <b>${_eqEsc(caso.placa)}</b>.
        El PDF ya quedó en el teléfono. ¿Dónde lo guardo?</p>
      <div class="eqc-acciones">
        <button type="button" class="btn btn-success" data-r="guardar">Guardar en el caso ${_eqEsc(caso.numero)}</button>
        <button type="button" class="btn btn-outline-success" data-r="otro">Elegir otro caso</button>
        <button type="button" class="btn btn-outline-secondary" data-r="no">Solo dejarlo en el teléfono</button>
      </div>`);
    v.addEventListener('click', e => {
      const b = e.target.closest('button[data-r]');
      if (!b) return;
      v.remove();
      resolve(b.dataset.r);
    });
  });
}

/** Casos recientes para elegir (una sola consulta por apertura). */
async function _eqCasosRecientes() {
  const r = await _eqConTiempo(
    db.from('registro_asistencias')
      .select('numero_caso, estado, creado_en, datos')
      .neq('estado', 'HISTORICO')
      .not('numero_caso', 'is', null)
      .order('creado_en', { ascending: false })
      .limit(300),
    15000, { data: null, error: { message: 'La consulta tardó demasiado.' } });
  if (r.error) throw new Error(r.error.message || 'No se pudieron traer los casos.');
  return (r.data || []).map(c => {
    const d = c.datos || {};
    return {
      numero: c.numero_caso,
      placa: d['PLACA VEHICULO'] || '',
      empresa: d['EMPRESA'] || '',
      fecha: d['FECHA DEL SINIESTRO'] || '',
      estado: c.estado || ''
    };
  });
}

/**
 * «¿De qué caso es?»: lista los casos con la placa del formulario y deja
 * buscar por placa o número. Devuelve { numero, placa } o null.
 */
function _eqElegirCaso(placaForm) {
  return new Promise(resolve => {
    const v = _eqVentana(`
      <h2>¿De qué caso es esta declaración?</h2>
      <p class="eqc-sub">El PDF ya quedó en el teléfono. Elige el caso para guardarlo también en ASIS PLUS.</p>
      <input type="search" class="form-control" id="eqcBuscar" autocomplete="off"
        placeholder="Placa o número de caso" value="${_eqEsc(placaForm)}">
      <div class="eqc-lista" id="eqcLista"><div class="eqc-vacio">Buscando casos…</div></div>
      <div class="eqc-acciones">
        <button type="button" class="btn btn-outline-secondary" id="eqcNo">Solo dejarlo en el teléfono</button>
      </div>`);
    const lista = v.querySelector('#eqcLista');
    const buscar = v.querySelector('#eqcBuscar');
    const placaN = _eqNormPlaca(placaForm);
    let casos = [];

    const cerrar = valor => { v.remove(); resolve(valor); };
    v.querySelector('#eqcNo').addEventListener('click', () => cerrar(null));

    const pintar = () => {
      const q = _eqNormPlaca(buscar.value);
      let filas = casos;
      if (q) {
        filas = casos.filter(c => _eqNormPlaca(c.placa).includes(q) || _eqNormPlaca(c.numero).includes(q));
        // Primero la placa exacta; luego lo demás, del más reciente al más viejo.
        filas = filas.filter(c => _eqNormPlaca(c.placa) === q).concat(filas.filter(c => _eqNormPlaca(c.placa) !== q));
      }
      filas = filas.slice(0, 20);
      if (!filas.length) {
        lista.innerHTML = `<div class="eqc-vacio">${q
          ? 'No hay casos recientes con «' + _eqEsc(buscar.value) + '». Prueba con el número del caso.'
          : 'No hay casos para mostrar.'}</div>`;
        return;
      }
      lista.innerHTML = filas.map((c, i) => `
        <button type="button" class="eqc-caso" data-i="${casos.indexOf(c)}">
          <b>${_eqEsc(c.numero)}</b>${c.placa
            ? `<span class="eqc-placa${placaN && _eqNormPlaca(c.placa) === placaN ? ' igual' : ''}">${_eqEsc(c.placa)}</span>` : ''}
          <small>${_eqEsc([c.empresa, c.fecha ? 'siniestro ' + c.fecha : '', c.estado].filter(Boolean).join(' · '))}</small>
        </button>`).join('');
    };

    lista.addEventListener('click', e => {
      const b = e.target.closest('.eqc-caso');
      if (!b) return;
      const c = casos[Number(b.dataset.i)];
      if (c) cerrar({ numero: c.numero, placa: c.placa });
    });
    buscar.addEventListener('input', pintar);

    _eqCasosRecientes()
      .then(r => { casos = r; pintar(); })
      .catch(e => {
        lista.innerHTML = `<div class="eqc-vacio">No se pudieron traer los casos: ${_eqMsgError(e)}.</div>`;
      });
  });
}

/* ------------------------------------------------------------------ *
 *  Guardar
 * ------------------------------------------------------------------ */

/**
 * Lo llama savePdf() después de descargar el PDF. Nunca bloquea la descarga:
 * pase lo que pase aquí, el PDF ya quedó en el teléfono.
 *
 * `opciones.elegir`: abrir la lista de casos aunque haya uno (botón «Guardar
 * en un caso» después de haber elegido «Solo dejarlo en el teléfono»).
 */
async function guardarPdfEquidadEnCaso(bytes, nombreArchivo, opciones) {
  if (_eqGuardando || !bytes) return;
  _eqGuardando = true;
  _eqUltimo = { bytes, nombre: nombreArchivo };
  const op = opciones || {};
  // Con campos que no se pudieron escribir, ese aviso manda: no se tapa.
  const toast = msg => { if (!op.noTapar) _eqToast(msg); };
  try {
    if (!_eqSesionLocal()) {
      _eqEstado('neutro', '📱 El PDF quedó en el teléfono. Para guardarlo también en el caso, entra a ASIS PLUS con tu usuario y vuelve a generarlo.');
      return;
    }

    const placaForm = String((typeof fields !== 'undefined' && fields && fields.placa) || '').trim();
    let caso = op.elegir ? null : _eqCasoElegido();

    // Placa distinta a la del caso: puede ser un borrador de otro accidente.
    if (caso && caso.placa && placaForm && _eqNormPlaca(caso.placa) !== _eqNormPlaca(placaForm)
        && caso.placaOk !== _eqNormPlaca(placaForm)) {
      const r = await _eqPreguntarPlacaDistinta(caso, placaForm);
      if (r === 'no') {
        _eqEstado('neutro', '📱 El PDF quedó solo en el teléfono.', _eqAccionGuardar());
        return;
      }
      if (r === 'otro') caso = null;
      else _eqRecordarCaso(caso, placaForm);
    }

    if (!caso) {
      if (!db || _eqSinSenal()) {
        _eqEstado('neutro', '📱 El PDF quedó en el teléfono. Sin señal no se puede buscar el caso: cuando vuelva, toca «Guardar en un caso».', _eqAccionGuardar());
        return;
      }
      caso = await _eqElegirCaso(placaForm);
      if (!caso) {
        _eqEstado('neutro', '📱 El PDF quedó solo en el teléfono.', _eqAccionGuardar());
        return;
      }
      _eqRecordarCaso(caso, placaForm);
    }

    const ahora = new Date();
    const quien = await _eqQuien();
    const placaRuta = _eqNormPlaca(placaForm) || 'SIN_PLACA';
    const doc = {
      // La hora al principio: única (cada versión queda aparte) y es la fecha
      // que muestra la ficha («subido el …»).
      ruta: `${caso.numero}/equidad/${ahora.getTime()}_EQUIDAD_${placaRuta}.pdf`,
      nombre: nombreArchivo,
      tipo: 'EQUIDAD',
      generado_en: ahora.toISOString(),
      por: quien.nombre || '',
      por_id: quien.uid || ''
    };
    const blob = new Blob([bytes], { type: 'application/pdf' });

    _eqEstado('pendiente', `⏳ Guardando la declaración en el caso <b>${_eqEsc(caso.numero)}</b>…`);
    let r;
    try {
      r = await guardarDocCasoResiliente(caso.numero, blob, doc, EQ_BUCKET);
    } catch (e) {
      _eqEstado('error', `⚠️ No se pudo guardar en el caso <b>${_eqEsc(caso.numero)}</b>: ${_eqMsgError(e)}. El PDF sí quedó en el teléfono.`,
        { texto: 'Reintentar', fn: () => guardarPdfEquidadEnCaso(bytes, nombreArchivo) });
      toast('No se pudo guardar en el caso. El PDF sí quedó en el teléfono.');
      return;
    }

    if (r && r.encolado) {
      _eqEstado('pendiente', `⏳ Sin señal: la declaración quedó guardada en el teléfono y se sube sola al caso <b>${_eqEsc(caso.numero)}</b> cuando vuelva la señal.`);
      toast('Sin señal: se sube sola al caso ' + caso.numero + ' cuando vuelva la señal.');
      _eqVigilarPendiente(doc.ruta, caso.numero, ahora);
    } else {
      _eqEstado('', `✅ Declaración guardada en el caso <b>${_eqEsc(caso.numero)}</b> · ${_eqHora(ahora)}`);
      toast('PDF descargado y guardado en el caso ' + caso.numero + '.');
    }
  } catch (e) {
    // Cualquier otra cosa que falle: que se vea, y que se pueda reintentar.
    console.error('[ASIS PLUS] Guardar el PDF en el caso:', e);
    _eqEstado('error', `⚠️ No se pudo guardar en el caso: ${_eqMsgError(e)}. El PDF sí quedó en el teléfono.`,
      { texto: 'Reintentar', fn: () => guardarPdfEquidadEnCaso(bytes, nombreArchivo) });
  } finally {
    _eqGuardando = false;
  }
}

/**
 * Si el PDF quedó en la cola, al volver la señal se sube (la cola de
 * offline.js se vacía sola con el evento «online»). Aquí solo se espera a que
 * eso pase para cambiar el aviso a «guardada».
 */
function _eqVigilarPendiente(ruta, numero, cuando) {
  const revisar = async () => {
    if (_eqSinSenal() || typeof _all !== 'function') return;
    try {
      if (typeof sincronizarPendientes === 'function') await sincronizarPendientes();
      const ops = await _all('ops');
      if (!ops.some(o => o.tipo === 'subir-doc' && o.ruta === ruta)) {
        window.removeEventListener('online', alVolver);
        clearInterval(cada);
        _eqEstado('', `✅ Declaración guardada en el caso <b>${_eqEsc(numero)}</b> · generada a las ${_eqHora(cuando)}`);
        _eqToast('Ya volvió la señal: la declaración quedó guardada en el caso ' + numero + '.');
      }
    } catch (_) { /* se reintenta en la próxima */ }
  };
  const alVolver = () => setTimeout(revisar, 1500);
  window.addEventListener('online', alVolver);
  const cada = setInterval(revisar, 30000);
}
