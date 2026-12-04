/**
 * recorrido.js
 * Recorrido guiado por toda la plataforma, para el usuario "Solo consulta".
 *
 * POR QUÉ: ese usuario existe para MOSTRAR la plataforma (gerencia, clientes,
 * auditoría). En vez de dejarlo frente a un panel de tarjetas, el recorrido
 * abre de verdad cada módulo con los datos reales, resalta la parte de la
 * pantalla de la que habla y explica para qué sirve.
 *
 * Cuándo sale: solo al entrar con el rol "consulta", una vez por pestaña (una
 * recarga no lo repite; cerrar sesión y volver a entrar, sí). Se repite cuando
 * se quiera desde la tarjeta "Recorrido guiado" del panel.
 *
 * No escribe nada: solo abre pantallas, igual que si el usuario tocara las
 * tarjetas. Mientras corre, una capa transparente impide tocar el fondo (un
 * clic suelto lo sacaría de su camino); la rueda del ratón y el dedo siguen
 * desplazando la página.
 */

const RECORRIDO_KEY = 'asisplus_recorrido_visto';

// Recorrido en curso (null = ninguno).
let _rc = null;

/* ------------------------------------------------------------------ *
 *  Pantallas: cómo llegar a cada una
 * ------------------------------------------------------------------ */

/** Caso vistoso para enseñar la ficha: cerrado, con fotos, ruta y ubicación. */
function _rcElegirCaso() {
  const filas = (state.bandejaCache || []).filter(c => c && !c._borrador && c.datos);
  if (!filas.length) return null;
  const puntaje = c => {
    const d = c.datos || {};
    let p = 0;
    if (['CERRADO', 'ASISTIDO'].includes(c.estado)) p += 3;
    try { if (typeof rutasFotosCaso === 'function' && rutasFotosCaso(c).length) p += 3; } catch (_) {}
    if (d['RUTA CIERRE']) p += 1;
    if (String(d['COORDENADAS ASISTENCIA'] || '').trim()) p += 1;
    return p;
  };
  let mejor = filas[0];
  filas.slice(0, 150).forEach(c => { if (puntaje(c) > puntaje(mejor)) mejor = c; });
  return mejor;
}

// Cada pantalla recibe la anterior, para no recargar lo que ya está abierto
// (p. ej. pasar de "General" a "Ficha por empresa" sin volver a calcular).
const RC_PANTALLAS = {
  inicio: async () => { ocultarPantallas(); },
  bandeja: async () => { await abrirBandeja(); },
  caso: async () => {
    if (!state.bandejaCache || !state.bandejaCache.length) await abrirBandeja();
    const caso = _rcElegirCaso();
    if (!caso) throw new Error('sin casos');
    await abrirCaso(caso);
  },
  categorias: async () => { await abrirSegvial(); },
  dashboard: async (antes) => {
    if (antes !== 'dashEmpresa') await abrirDashboard();
    cambiarVistaDashboard('general');
  },
  dashEmpresa: async (antes) => {
    if (antes !== 'dashboard') await abrirDashboard();
    cambiarVistaDashboard('empresa');
  },
  registro: async () => { state.asistenciasBDRows = []; await cargarAsistenciasBD(); },
  terceros: async () => { state.tercerosBDRows = []; await cargarTercerosBD(); },
  parque: async () => { state.parqueRows = []; await cargarParqueYMostrar(); },
  reclamaciones: async () => { await abrirReclamaciones(); },
  conectados: async () => { await abrirConectados(); }
};

/* ------------------------------------------------------------------ *
 *  Los pasos
 * ------------------------------------------------------------------ *
 *  pantalla: dónde ocurre el paso (ver RC_PANTALLAS).
 *  objetivo: qué se resalta. Un selector, una lista de selectores (se
 *            resalta el rectángulo que los cubre a todos) o nada (tarjeta
 *            centrada). Si el objetivo no aparece, el paso se salta solo.
 */
const RC_PASOS = [
  {
    pantalla: 'inicio',
    titulo: '👋 Bienvenido a ASIS PLUS',
    texto: 'Este recorrido le muestra, en unos minutos, todo lo que hace la plataforma de gestión de asistencias de SoluAsistencia: desde que se reporta un siniestro hasta que se cierra. Avance con <b>Siguiente</b> o deje que corra solo con <b>▶ Automático</b>. Su usuario es de <b>solo consulta</b>: puede mirarlo todo sin riesgo de cambiar nada.'
  },
  {
    pantalla: 'inicio',
    objetivo: '.tiles',
    titulo: 'El panel principal',
    texto: 'Cada tarjeta es un módulo. Lo que aparece aquí depende del rol de cada persona: el asistente en la vía, el gestor en la oficina, las áreas jurídicas y el administrador ven solo lo que les corresponde.'
  },
  {
    pantalla: 'inicio',
    objetivo: '#headerUser',
    titulo: 'Su sesión',
    texto: 'Arriba se ven su rol, la versión de la aplicación y si hay conexión. ASIS PLUS funciona en el computador y en el celular, se instala como una app y sigue trabajando sin señal: lo que se registra en la vía se sube solo al recuperar internet.'
  },
  {
    pantalla: 'bandeja',
    objetivo: '#casoListaCard > .table-header',
    titulo: '📥 Bandeja de casos',
    texto: 'Aquí llega cada siniestro reportado. El gestor lo registra (primera medida) y lo asigna a un asistente, que va al sitio. Cada caso avanza por estados: <b>Reportado → Asignado → En sitio → Asistido → Cerrado</b>. Se busca por caso, empresa, placa, conductor o cédula.'
  },
  {
    pantalla: 'bandeja',
    objetivo: '#bandejaResumen',
    titulo: 'Resumen por ruta de cierre',
    texto: 'Cuántos casos hay en cada ruta: reclamación a favor, seguridad vial, lesiones, prejudiciales… Al tocar una, la lista se filtra.'
  },
  {
    pantalla: 'bandeja',
    objetivo: '#casoListaBody',
    titulo: 'La lista de casos',
    texto: 'Cada fila muestra el número de caso, la empresa, la placa, el estado y el asistente asignado. Vamos a abrir uno para ver todo lo que se registra.'
  },
  {
    pantalla: 'caso',
    objetivo: ['#detalleTitulo', '#detalleResumen'],
    titulo: '📋 La ficha del caso',
    texto: 'Todo el siniestro en una sola pantalla: empresa, placa, conductor, lugar y hora. A usted le aparece en solo lectura; el asistente la va llenando en el sitio desde su celular.'
  },
  {
    pantalla: 'caso',
    objetivo: ['#detalleChecklist', '#detalleDuracion'],
    titulo: 'Avance y tiempos',
    texto: 'La lista de chequeo dice qué falta para completar el caso, y el reloj mide cuánto tardó cada etapa: desde el reporte hasta la llegada del asistente y el cierre.'
  },
  {
    pantalla: 'caso',
    objetivo: ['#fotosCasoTit', '#fotosGaleria'],
    titulo: '📷 Fotos del sitio',
    texto: 'Las fotos se toman desde la app con fecha, hora y ubicación, y cada una puede llevar su descripción. Quedan guardadas en la nube con el caso.'
  },
  {
    pantalla: 'caso',
    objetivo: '#audioGrid',
    titulo: '🗣️ Versiones del siniestro',
    texto: 'La versión del conductor y la del asistente, escritas o grabadas en audio directamente en el sitio.'
  },
  {
    pantalla: 'caso',
    objetivo: ['#croquisPreview', '#lugarImpactoPreview'],
    titulo: 'Croquis y lugar de impacto',
    texto: 'El asistente dibuja en la app cómo ocurrió el accidente y marca el lugar del impacto según el formato oficial de tránsito (IPAT).'
  },
  {
    pantalla: 'caso',
    objetivo: ['#tercerosCasoTit', '#tercerosCasoCont'],
    titulo: '👥 Terceros involucrados',
    texto: 'Cada tercero con sus datos, lesiones, vehículo, fotos y, si hubo acuerdo, el contrato de conciliación firmado en el sitio.'
  },
  {
    pantalla: 'caso',
    objetivo: '#casoFirmasGrid',
    titulo: '✍️ Firmas',
    texto: 'El conductor y el asistente firman en la pantalla del celular; las firmas quedan pegadas al caso.'
  },
  {
    pantalla: 'caso',
    objetivo: '#casoDetalleCard .cierre-box',
    titulo: '🏁 Cierre y ruta',
    texto: 'Al terminar, el caso se enruta al área responsable (reclamaciones, seguridad vial, jurídica), con los campos y documentos que cada ruta exige.'
  },
  {
    pantalla: 'categorias',
    objetivo: '#segvialBoard',
    titulo: '🗂️ Casos por categoría',
    texto: 'El tablero de seguimiento de las áreas: reclamaciones, lesiones, prejudiciales y casos 2251. Muestra quién es el responsable de cada caso, en qué va y qué documentos tiene.'
  },
  {
    pantalla: 'dashboard',
    objetivo: '#dashboardBody',
    titulo: '📊 Dashboard de métricas',
    texto: 'La siniestralidad en números: casos por mes, por empresa, por gravedad y por estado, con filtros de fechas. Al tocar una métrica se abren los casos que la componen.'
  },
  {
    pantalla: 'dashEmpresa',
    objetivo: '#dashVistaEmpresa',
    titulo: '🏢 Ficha por empresa',
    texto: 'El comportamiento de cada empresa cliente comparado con el periodo anterior. Con <b>Ver su portal completo</b> se ve exactamente lo que esa empresa ve en su propio acceso.'
  },
  {
    pantalla: 'registro',
    objetivo: ['#bdResumen', '#tableTitle'],
    titulo: '📚 Registro de asistencias',
    texto: 'El histórico completo de siniestros, incluidos los del sistema anterior. Se filtra por año, empresa, fechas, estado y gravedad, y se descarga a Excel.'
  },
  {
    pantalla: 'terceros',
    objetivo: '#tableCard',
    titulo: 'Registro de terceros',
    texto: 'Todas las personas, vehículos y bienes que han estado involucrados en un siniestro, para consultar antecedentes.'
  },
  {
    pantalla: 'parque',
    objetivo: '#tableCard',
    titulo: '🚌 Parque automotor',
    texto: 'Los vehículos asegurados de cada empresa. Al crear un caso, la placa se busca aquí y la empresa y los datos del vehículo se llenan solos.'
  },
  {
    pantalla: 'reclamaciones',
    objetivo: '#reclamacionesCard',
    titulo: '📄 Bitácora de reclamaciones',
    texto: 'El seguimiento de cada reclamación ante las aseguradoras: estado, valores, encargado y notas de gestión.'
  },
  {
    pantalla: 'conectados',
    objetivo: '#conectadosCard',
    titulo: '🟢 Usuarios conectados',
    texto: 'Quién está usando la plataforma en este momento y cuándo fue la última actividad de cada usuario.'
  },
  {
    pantalla: 'inicio',
    objetivo: '#btnMenuContratos',
    titulo: '⚖️ Contratos legales',
    texto: 'Desistimiento, a favor, en contra y mutuo acuerdo, con firma electrónica y el PDF final. Se abre desde esta tarjeta, en su propia pantalla.'
  },
  {
    pantalla: 'inicio',
    objetivo: ['#btnVerCruce', '#btnVerAPL'],
    titulo: 'Más análisis',
    texto: 'El cruce entre asistencias y terceros para encontrar datos incompletos, y los registros de APL.'
  },
  {
    pantalla: 'inicio',
    objetivo: '#btnMenuRecorrido',
    titulo: '✅ Eso es todo',
    texto: 'Ya conoce ASIS PLUS. Explore con libertad: nada de lo que toque cambia la información. Puede repetir este recorrido cuando quiera desde esta tarjeta.'
  }
];

/* ------------------------------------------------------------------ *
 *  Resaltado y tarjeta
 * ------------------------------------------------------------------ */

/** ¿Se ve el elemento? (display:none, .hidden o tamaño cero → no). */
function _rcVisible(el) {
  if (!el || !el.getClientRects().length) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

/** Elementos visibles que resalta un paso (puede ser ninguno). */
function _rcElementos(paso) {
  if (!paso.objetivo) return [];
  const sels = Array.isArray(paso.objetivo) ? paso.objetivo : [paso.objetivo];
  const out = [];
  sels.forEach(s => {
    // Una coma = alternativas: se usa la primera que se vea.
    const el = s.split(',').map(x => document.querySelector(x.trim())).find(_rcVisible);
    if (el) out.push(el);
  });
  return out;
}

/** Rectángulo que cubre todos los elementos, recortado a la ventana. */
function _rcRect(elems) {
  let t = Infinity, l = Infinity, b = -Infinity, r = -Infinity;
  elems.forEach(el => {
    const x = el.getBoundingClientRect();
    t = Math.min(t, x.top); l = Math.min(l, x.left);
    b = Math.max(b, x.bottom); r = Math.max(r, x.right);
  });
  const pad = 8, vw = window.innerWidth, vh = window.innerHeight;
  t = Math.max(t - pad, 4); l = Math.max(l - pad, 4);
  b = Math.min(b + pad, vh - 4); r = Math.min(r + pad, vw - 4);
  return { top: t, left: l, width: Math.max(0, r - l), height: Math.max(0, b - t), bottom: b, right: r };
}

/** Alto del encabezado fijo (para que el objetivo no quede debajo). */
function _rcAltoHeader() {
  const h = document.querySelector('.appbar');
  return h ? h.getBoundingClientRect().height : 0;
}

/** Lleva el objetivo a la vista, dejando sitio debajo para la tarjeta. */
function _rcDesplazar(elems) {
  if (!elems.length) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  let top = Infinity;
  elems.forEach(el => { top = Math.min(top, el.getBoundingClientRect().top); });
  const destino = window.scrollY + top - _rcAltoHeader() - 16;
  window.scrollTo({ top: Math.max(0, destino), behavior: 'smooth' });
}

/** Crea la capa, el hueco de luz y la tarjeta. */
function _rcMontarUI() {
  const bloqueo = document.createElement('div');
  bloqueo.className = 'rc-bloqueo';
  const hueco = document.createElement('div');
  hueco.className = 'rc-hueco rc-sin-objetivo';
  const card = document.createElement('div');
  card.className = 'rc-card';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-live', 'polite');
  card.innerHTML = `
    <div class="rc-cab">
      <span class="rc-paso"></span>
      <button type="button" class="rc-x" aria-label="Salir del recorrido" title="Salir del recorrido">✕</button>
    </div>
    <h3 class="rc-tit"></h3>
    <p class="rc-txt"></p>
    <div class="rc-barra"><div class="rc-barra-in"></div></div>
    <div class="rc-pie">
      <button type="button" class="secondary rc-atras">← Atrás</button>
      <button type="button" class="secondary rc-auto">▶ Automático</button>
      <button type="button" class="rc-sig">Siguiente →</button>
    </div>`;
  document.body.append(bloqueo, hueco, card);

  card.querySelector('.rc-x').addEventListener('click', () => detenerRecorrido(false));
  card.querySelector('.rc-atras').addEventListener('click', () => _rcIr(_rc.i - 1, -1));
  card.querySelector('.rc-sig').addEventListener('click', _rcSiguiente);
  card.querySelector('.rc-auto').addEventListener('click', () => _rcAlternarAuto());
  return { bloqueo, hueco, card };
}

/** Coloca el hueco sobre el objetivo y la tarjeta donde quepa. */
function _rcPosicionar() {
  if (!_rc) return;
  const { hueco, card } = _rc.ui;
  const vw = window.innerWidth, vh = window.innerHeight;
  const elems = _rc.elems.filter(_rcVisible);
  const cw = card.offsetWidth, ch = card.offsetHeight;
  const margen = 12;

  if (!elems.length) {
    hueco.classList.add('rc-sin-objetivo');
    Object.assign(hueco.style, { top: vh / 2 + 'px', left: vw / 2 + 'px', width: '0px', height: '0px' });
    card.style.top = Math.max(margen, (vh - ch) / 2) + 'px';
    card.style.left = Math.max(margen, (vw - cw) / 2) + 'px';
    return;
  }

  hueco.classList.remove('rc-sin-objetivo');
  const r = _rcRect(elems);
  Object.assign(hueco.style, {
    top: r.top + 'px', left: r.left + 'px', width: r.width + 'px', height: r.height + 'px'
  });

  // Debajo del objetivo si cabe; si no, encima; si tampoco (el objetivo ocupa
  // la pantalla), abajo, y en pantallas anchas en la esquina derecha, donde
  // tapa menos que en el centro.
  let top, left = r.left + r.width / 2 - cw / 2;
  if (r.bottom + margen + ch <= vh - margen) top = r.bottom + margen;
  else if (r.top - margen - ch >= _rcAltoHeader()) top = r.top - margen - ch;
  else {
    top = vh - ch - margen;
    if (vw >= 900) left = vw - cw - 24;
  }
  left = Math.min(Math.max(margen, left), vw - cw - margen);
  card.style.top = Math.max(margen, top) + 'px';
  card.style.left = left + 'px';
}

/** Sigue al objetivo mientras se desplaza la página o cambia el diseño. */
function _rcBucle() {
  if (!_rc) return;
  _rcPosicionar();
  _rc.raf = requestAnimationFrame(_rcBucle);
}

/** Pinta el texto del paso en la tarjeta. */
function _rcPintar(paso) {
  const { card } = _rc.ui;
  card.querySelector('.rc-paso').textContent = `Paso ${_rc.i + 1} de ${RC_PASOS.length}`;
  card.querySelector('.rc-tit').textContent = paso.titulo;
  // El texto lleva <b> a propósito: lo escribimos nosotros, no viene de la base.
  card.querySelector('.rc-txt').innerHTML = paso.texto;
  card.querySelector('.rc-atras').disabled = _rc.i === 0;
  const ultimo = _rc.i === RC_PASOS.length - 1;
  card.querySelector('.rc-sig').textContent = ultimo ? 'Terminar ✓' : 'Siguiente →';
  card.classList.remove('rc-cargando');
}

/** Estado "abriendo el módulo" mientras se carga la pantalla del paso. */
function _rcCargando(paso) {
  const { card } = _rc.ui;
  card.classList.add('rc-cargando');
  card.querySelector('.rc-paso').textContent = `Paso ${_rc.i + 1} de ${RC_PASOS.length}`;
  card.querySelector('.rc-tit').textContent = paso.titulo;
  card.querySelector('.rc-txt').textContent = 'Abriendo el módulo…';
  _rc.elems = [];
}

/** Espera hasta que aparezca algún objetivo del paso (o se acabe el tiempo). */
async function _rcEsperarObjetivo(paso, token, ms) {
  const fin = Date.now() + ms;
  while (Date.now() < fin) {
    if (!_rc || _rc.token !== token) return [];
    const elems = _rcElementos(paso);
    if (elems.length) return elems;
    await new Promise(r => setTimeout(r, 150));
  }
  return _rcElementos(paso);
}

/**
 * Va al paso i. `dir` (+1 / -1) indica hacia dónde saltar si el paso no se
 * puede mostrar (su módulo no cargó o su objetivo no está para este rol).
 */
async function _rcIr(i, dir) {
  if (!_rc) return;
  if (i < 0) return;
  if (i >= RC_PASOS.length) { detenerRecorrido(true); return; }
  const token = ++_rc.token;
  _rc.i = i;
  const paso = RC_PASOS[i];
  _rcPararTemporizador();

  if (paso.pantalla !== _rc.pantalla) {
    _rcCargando(paso);
    const antes = _rc.pantalla;
    _rc.pantalla = paso.pantalla; // aunque falle: ya no estamos en la anterior
    try {
      await RC_PANTALLAS[paso.pantalla](antes);
    } catch (e) {
      if (!_rc || _rc.token !== token) return;
      _rcIr(i + dir, dir);
      return;
    }
    if (!_rc || _rc.token !== token) return;
  }

  let elems = [];
  if (paso.objetivo) {
    elems = await _rcEsperarObjetivo(paso, token, 6000);
    if (!_rc || _rc.token !== token) return;
    if (!elems.length) { _rcIr(i + dir, dir); return; }
  }
  _rc.elems = elems;
  _rcPintar(paso);
  _rcDesplazar(elems);
  if (_rc.auto) _rcProgramarAuto(paso);
}

/** Siguiente paso (o terminar en el último). Si va en automático, sigue así. */
function _rcSiguiente() {
  if (!_rc) return;
  _rcIr(_rc.i + 1, +1);
}

/* ------------------------------------------------------------------ *
 *  Modo automático
 * ------------------------------------------------------------------ */

function _rcPararTemporizador() {
  if (!_rc) return;
  if (_rc.timer) { clearTimeout(_rc.timer); _rc.timer = null; }
  const barra = _rc.ui.card.querySelector('.rc-barra-in');
  barra.style.transition = 'none';
  barra.style.width = '0%';
}

/** Tiempo de lectura del paso: más texto, más tiempo (entre 7 y 16 s). */
function _rcDuracion(paso) {
  const letras = String(paso.texto || '').replace(/<[^>]+>/g, '').length;
  return Math.min(16000, Math.max(7000, 3500 + letras * 45));
}

function _rcProgramarAuto(paso) {
  _rcPararTemporizador();
  const ms = _rcDuracion(paso);
  const barra = _rc.ui.card.querySelector('.rc-barra-in');
  // Doble rAF: el ancho 0% tiene que pintarse antes de animar hasta 100%.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (!_rc || !_rc.auto) return;
    barra.style.transition = `width ${ms}ms linear`;
    barra.style.width = '100%';
  }));
  _rc.timer = setTimeout(_rcSiguiente, ms);
}

function _rcAlternarAuto() {
  if (!_rc) return;
  if (_rc.auto) { _rcPararAuto(); return; }
  _rc.auto = true;
  const { card } = _rc.ui;
  card.classList.add('rc-en-auto');
  card.querySelector('.rc-auto').textContent = '⏸ Pausar';
  if (!card.classList.contains('rc-cargando')) _rcProgramarAuto(RC_PASOS[_rc.i]);
}

/** Apaga el modo automático. */
function _rcPararAuto() {
  if (!_rc) return;
  _rc.auto = false;
  _rcPararTemporizador();
  const { card } = _rc.ui;
  card.classList.remove('rc-en-auto');
  card.querySelector('.rc-auto').textContent = '▶ Automático';
}

/* ------------------------------------------------------------------ *
 *  Inicio y fin
 * ------------------------------------------------------------------ */

function _rcTeclas(ev) {
  if (!_rc) return;
  if (ev.key === 'Escape') { ev.preventDefault(); detenerRecorrido(false); }
  else if (ev.key === 'ArrowRight') { ev.preventDefault(); _rcSiguiente(); }
  else if (ev.key === 'ArrowLeft') { ev.preventDefault(); _rcIr(_rc.i - 1, -1); }
}

/** Arranca el recorrido desde el primer paso. */
function iniciarRecorrido() {
  if (_rc) return;
  if (!(state.perfil && state.perfil.rol)) return;
  _rc = { i: 0, token: 0, pantalla: null, auto: false, timer: null, raf: null, elems: [], ui: _rcMontarUI() };
  document.body.classList.add('rc-activo');
  document.addEventListener('keydown', _rcTeclas, true);
  window.addEventListener('resize', _rcPosicionar);
  _rcBucle();
  _rcIr(0, +1);
}

/**
 * Cierra el recorrido. `completo`: llegó al final (vuelve al panel); si lo
 * cerró a mitad, se queda en la pantalla donde estaba, por si quiere mirarla.
 */
function detenerRecorrido(completo) {
  if (!_rc) return;
  _rcPararTemporizador();
  if (_rc.raf) cancelAnimationFrame(_rc.raf);
  const { bloqueo, hueco, card } = _rc.ui;
  [bloqueo, hueco, card].forEach(el => el.remove());
  document.removeEventListener('keydown', _rcTeclas, true);
  window.removeEventListener('resize', _rcPosicionar);
  document.body.classList.remove('rc-activo');
  _rc.token++;
  _rc = null;
  if (completo) {
    ocultarPantallas();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

/** ¿Hay un aviso abierto (novedades, instalar app…) que deba cerrarse antes? */
function _rcHayModal() {
  return !!document.querySelector('.modal-overlay.show, .loader-modal.show');
}

/**
 * Lo llama aplicarRol() al entrar: muestra la tarjeta del recorrido al rol
 * "consulta" y, la primera vez en esta pestaña, lo arranca solo.
 */
function prepararRecorrido(rol) {
  const tile = document.getElementById('btnMenuRecorrido');
  const esConsulta = rol === 'consulta';
  if (tile) tile.classList.toggle('hidden', !esConsulta);
  if (!esConsulta) { detenerRecorrido(false); return; }

  const id = (state.perfil && state.perfil.id) || '1';
  let visto = '';
  try { visto = sessionStorage.getItem(RECORRIDO_KEY) || ''; } catch (_) {}
  if (visto === id) return;
  try { sessionStorage.setItem(RECORRIDO_KEY, id); } catch (_) {}

  // Espera a que la app termine de acomodarse y a que no haya otro aviso
  // encima (como mucho ~20 s; después arranca igual).
  let intentos = 0;
  const esperar = () => {
    if (!(state.perfil && state.perfil.rol === 'consulta')) return; // cerró sesión
    if (_rcHayModal() && intentos++ < 40) { setTimeout(esperar, 500); return; }
    iniciarRecorrido();
  };
  setTimeout(esperar, 1200);
}

/** Al cerrar sesión: que el próximo ingreso vuelva a mostrar el recorrido. */
function olvidarRecorrido() {
  detenerRecorrido(false);
  try { sessionStorage.removeItem(RECORRIDO_KEY); } catch (_) {}
}

(function initRecorrido() {
  const tile = document.getElementById('btnMenuRecorrido');
  if (tile) tile.addEventListener('click', iniciarRecorrido);
})();
