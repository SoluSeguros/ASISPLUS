/**
 * aviso-obligatorio.js
 * Aviso OBLIGATORIO de una actualización, con constancia de lectura.
 *
 * Las novedades (novedades.js) cuentan qué cambió y se cierran con una X.
 * Esto es otra cosa: cuando cambia algo que el asistente DEBE hacer distinto,
 * la empresa necesita constancia de que lo recibió y lo entendió. Por eso:
 *   · la ventana no se puede cerrar sin confirmar;
 *   · hay que marcar, uno por uno, los puntos obligatorios como entendidos;
 *   · la confirmación se guarda en la base (confirmaciones_aviso) con el
 *     nombre, el rol, la fecha y la hora, que pone el servidor;
 *   · sin señal, queda guardada en el teléfono y se sube sola al volver.
 * El administrador ve en Gestión de usuarios quién confirmó y quién falta, y lo
 * descarga a Excel.
 *
 * Para un aviso NUEVO: cambiar `id` (y el texto). Con el mismo id, quien ya
 * confirmó no lo vuelve a ver.
 */

const AVISO_OBLIGATORIO = {
  id: 'danos-terceros-v2.42',
  roles: ['asistente'],
  titulo: 'Actualización obligatoria: daños de los terceros',
  intro: 'Cambió la forma de registrar a los terceros de un siniestro. Lee todo, marca cada punto obligatorio y confirma al final. ' +
    'Tu confirmación queda guardada con tu nombre, la fecha y la hora.',
  cambios: [
    ['💥', 'Cada tercero tiene una sección nueva, <b>«Daños del tercero»</b>, donde se dice si tuvo daños y cuáles.'],
    ['💰', 'Si el tercero tuvo daños, se registra <b>el valor</b>: el de la <b>cotización</b> o, si no hay, un <b>valor estimado</b>.'],
    ['🚦', 'Cada caso debe decir <b>si hubo terceros</b>. Sin eso, el caso <b>no pasa a «Asistido»</b>.'],
    ['⚠️', 'Unos <b>letreros</b> te dicen qué falta: en el caso, debajo de «¿Deseas agregar un tercero?», y en cada tercero.']
  ],
  pasos: [
    'Si en el siniestro <b>no hubo terceros</b>, toca <b>«No hubo terceros»</b>. Queda registrado.',
    'Si <b>hubo terceros</b>, toca <b>«➕ Sí, agregar tercero»</b> y registra a cada uno.',
    'En <b>«Daños del tercero»</b> responde <b>¿Tuvo daños?</b>: «Sí, tuvo daños» o «No tuvo daños».',
    'Si tuvo daños, <b>describe</b> qué se dañó. Si es un vehículo, marca las <b>partes afectadas</b>, la <b>gravedad</b> y si <b>necesitó grúa</b>.',
    'Responde <b>¿Tiene cotización?</b>. Si <b>sí</b>: escribe el <b>valor de la cotización</b>, <b>quién la hizo</b> y tómale una <b>foto</b> en «Evidencia fotográfica». Si <b>no</b>: escribe un <b>valor estimado</b> en pesos (puede ser <b>$ 0</b>).',
    'Si la cotización llega después: <b>«✏️ Editar tercero»</b>, cambia a «Sí, tiene cotización» y pon el valor real.',
    'Si un tercero ya guardado dice <b>«Faltan sus daños»</b> o <b>«Falta el valor de sus daños»</b>: <b>«✏️ Editar tercero»</b> y complétalo.'
  ],
  obligatorios: [
    ['hubo-terceros', 'En <b>cada caso</b> registro a los terceros o toco <b>«No hubo terceros»</b>.'],
    ['tuvo-danos', 'A <b>cada tercero</b> le respondo <b>«¿Tuvo daños?»</b>, aunque la respuesta sea «No tuvo daños».'],
    ['valor', 'Si tuvo daños, son <b>obligatorios</b>: la <b>descripción</b>, si <b>tiene cotización o es estimado</b> y el <b>valor en pesos</b>.'],
    ['sin-esto', 'Sin esto <b>el tercero no se guarda</b> y <b>el caso no queda «Asistido»</b>.']
  ]
};

/** Clave del estado local de la confirmación (por aviso y por usuario). */
function _avisoClave(uid) {
  return `asisplus-aviso-${AVISO_OBLIGATORIO.id}-${uid}`;
}
function _avisoLeerLocal(uid) {
  try { return JSON.parse(localStorage.getItem(_avisoClave(uid)) || 'null'); } catch (_) { return null; }
}
function _avisoGuardarLocal(uid, obj) {
  try { localStorage.setItem(_avisoClave(uid), JSON.stringify(obj)); } catch (_) { /* modo privado */ }
}

/** ¿Este aviso le toca a quien está usando la app? */
function avisoEsParaMi() {
  const rol = (typeof state !== 'undefined' && state.perfil && state.perfil.rol) || '';
  return AVISO_OBLIGATORIO.roles.includes(rol);
}

/**
 * Sube una confirmación guardada en el teléfono. true = ya está en la base
 * (también si ya estaba: la tabla admite una sola por usuario y aviso).
 */
async function _avisoSubir(uid) {
  const local = _avisoLeerLocal(uid);
  if (!local || local.estado === 'subido') return true;
  const { error } = await db.from('confirmaciones_aviso').insert(local.fila);
  if (error && String(error.code) !== '23505') throw error;
  _avisoGuardarLocal(uid, Object.assign({}, local, { estado: 'subido' }));
  return true;
}

/**
 * Al entrar: si el aviso le toca y no lo ha confirmado, lo muestra.
 * Devuelve true si lo mostró (así no se abren las novedades encima).
 */
async function initAvisoObligatorio() {
  if (!avisoEsParaMi()) return false;
  const uid = state.perfil.id;
  const local = _avisoLeerLocal(uid);
  if (local && local.estado === 'subido') return false;
  if (local && local.estado === 'pendiente') {
    // Ya confirmó en este teléfono: solo falta subirlo.
    _avisoSubir(uid).catch(() => { /* sin señal: se reintenta al reconectar */ });
    return false;
  }
  // ¿Ya confirmó en otro teléfono? Si no se puede saber (sin señal), se muestra.
  try {
    const { data, error } = await db.from('confirmaciones_aviso').select('id')
      .eq('aviso', AVISO_OBLIGATORIO.id).eq('usuario', uid).limit(1);
    if (error) throw error;
    if (data && data.length) {
      _avisoGuardarLocal(uid, { estado: 'subido' });
      return false;
    }
  } catch (_) { /* se muestra igual */ }
  if (!state.perfil || state.perfil.id !== uid) return false;   // cambió de cuenta
  abrirAvisoObligatorio();
  return true;
}

/** Arma y muestra la ventana (no se puede cerrar sin confirmar). */
function abrirAvisoObligatorio() {
  const modal = document.getElementById('avisoObligatorioModal');
  const cuerpo = document.getElementById('avisoObligatorioBody');
  if (!modal || !cuerpo) return;
  const A = AVISO_OBLIGATORIO;
  const tit = document.getElementById('avisoObligatorioTitulo');
  if (tit) tit.textContent = A.titulo;
  // Todo el texto es nuestro (no viene de la base): lleva <b> a propósito.
  cuerpo.innerHTML = `
    <p class="aviso-ob-intro">${A.intro}</p>
    <h3 class="aviso-ob-sub">1. ¿Qué cambió?</h3>
    <ul class="nov-lista">
      ${A.cambios.map(([ico, txt]) => `<li class="nov-punto"><span class="nov-icono" aria-hidden="true">${ico}</span><div><p>${txt}</p></div></li>`).join('')}
    </ul>
    <h3 class="aviso-ob-sub">2. ¿Qué debes hacer?</h3>
    <ol class="aviso-ob-pasos">${A.pasos.map(p => `<li>${p}</li>`).join('')}</ol>
    <h3 class="aviso-ob-sub">3. Lo obligatorio <span class="obligatorio-tag">Marca cada punto</span></h3>
    <div class="aviso-ob-checks">
      ${A.obligatorios.map(([id, txt]) => `
        <label class="aviso-ob-check"><input type="checkbox" data-punto="${id}" /> <span>Entendí: ${txt}</span></label>`).join('')}
    </div>
    <p class="aviso-ob-pie">Al confirmar queda constancia con tu <b>nombre</b>, la <b>fecha</b> y la <b>hora</b>.</p>`;
  const btn = document.getElementById('btnAvisoConfirmar');
  const actualizar = () => {
    const checks = [...cuerpo.querySelectorAll('input[data-punto]')];
    const faltan = checks.filter(c => !c.checked).length;
    btn.disabled = faltan > 0;
    btn.textContent = faltan ? `Marca los ${faltan} punto(s) que faltan` : '✅ Leí, entendí y confirmo';
  };
  cuerpo.addEventListener('change', actualizar);
  actualizar();
  modal.classList.add('show');
}

/** Guarda la confirmación (primero en el teléfono, luego en la base). */
async function confirmarAvisoObligatorio() {
  const cuerpo = document.getElementById('avisoObligatorioBody');
  const btn = document.getElementById('btnAvisoConfirmar');
  const checks = cuerpo ? [...cuerpo.querySelectorAll('input[data-punto]')] : [];
  if (!checks.length || checks.some(c => !c.checked) || !state.perfil) return;
  const uid = state.perfil.id;
  const fila = {
    aviso: AVISO_OBLIGATORIO.id,
    usuario: uid,
    confirmado_local: new Date().toISOString(),
    version_app: typeof APP_VERSION !== 'undefined' ? APP_VERSION : '',
    puntos: checks.map(c => c.dataset.punto),
    dispositivo: String(navigator.userAgent || '').slice(0, 200)
  };
  // Primero en el teléfono: pase lo que pase con la señal, la confirmación existe.
  _avisoGuardarLocal(uid, { estado: 'pendiente', fila });
  if (btn) { btn.disabled = true; btn.textContent = 'Guardando…'; }
  let subido = false;
  try { subido = await _avisoSubir(uid); } catch (_) { subido = false; }
  const modal = document.getElementById('avisoObligatorioModal');
  if (modal) modal.classList.remove('show');
  // Lo que traían las novedades de esta versión ya quedó explicado aquí.
  if (typeof marcarNovedadesVistas === 'function') marcarNovedadesVistas();
  showStatus(subido
    ? '✅ Confirmación guardada. Gracias: ya quedó constancia de que recibiste la actualización.'
    : '📥 Confirmación guardada en este teléfono. Se enviará sola cuando haya señal.',
    subido ? 'ok' : 'info');
}

/** Engancha los botones y el reintento al recuperar la señal (una sola vez). */
function initAvisoObligatorioUI() {
  const btn = document.getElementById('btnAvisoConfirmar');
  if (btn) btn.addEventListener('click', confirmarAvisoObligatorio);
  const refrescar = document.getElementById('btnConstanciaRefrescar');
  if (refrescar) refrescar.addEventListener('click', cargarConstanciaAviso);
  const excel = document.getElementById('btnConstanciaExcel');
  if (excel) excel.addEventListener('click', descargarConstanciaAviso);
  window.addEventListener('online', () => {
    if (typeof state !== 'undefined' && state.perfil) _avisoSubir(state.perfil.id).catch(() => {});
  });
}

document.addEventListener('DOMContentLoaded', initAvisoObligatorioUI);

/* ------------------------------------------------------------------ *
 *  Constancia para el administrador (Gestión de usuarios)
 * ------------------------------------------------------------------ */

let _constanciaFilas = [];

/** Fecha y hora legibles de un timestamptz ("14/12/2026 3:45 p. m."). */
function _fechaHoraConstancia(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

/** Carga quién confirmó y quién falta, y lo pinta. */
async function cargarConstanciaAviso() {
  const cont = document.getElementById('constanciaAvisoLista');
  const resumen = document.getElementById('constanciaAvisoResumen');
  if (!cont) return;
  const A = AVISO_OBLIGATORIO;
  const tit = document.getElementById('constanciaAvisoTitulo');
  if (tit) tit.textContent = A.titulo;
  cont.innerHTML = '<div class="tercero-estado">Cargando…</div>';
  try {
    const [perf, conf] = await Promise.all([
      db.from('perfiles').select('id, nombre, rol').in('rol', A.roles),
      db.from('confirmaciones_aviso').select('usuario, nombre, rol, confirmado_en, confirmado_local, version_app').eq('aviso', A.id)
    ]);
    if (perf.error) throw perf.error;
    if (conf.error) {
      const sinTabla = /confirmaciones_aviso|schema cache|does not exist|PGRST205|42P01/i.test(`${conf.error.code} ${conf.error.message}`);
      if (sinTabla) {
        cont.innerHTML = '<div class="aviso-obligatorio">⚠️ Falta crear en Supabase la tabla de constancias: corre la migración <b>20261214_confirmaciones_aviso.sql</b> en el SQL Editor. Mientras tanto, las confirmaciones quedan guardadas en los teléfonos y se suben solas después.</div>';
        if (resumen) resumen.textContent = '';
        _constanciaFilas = [];
        return;
      }
      throw conf.error;
    }
    const porUsuario = {};
    (conf.data || []).forEach(c => { porUsuario[c.usuario] = c; });
    const filas = (perf.data || []).map(p => {
      const c = porUsuario[p.id];
      return { nombre: String(p.nombre || '').trim() || '(sin nombre)', rol: p.rol, confirmado: !!c,
        confirmado_en: c ? c.confirmado_en : '', confirmado_local: c ? c.confirmado_local : '', version: c ? c.version_app : '' };
    });
    // Quien confirmó y ya no tiene ese rol (o fue eliminado) también cuenta como constancia.
    (conf.data || []).forEach(c => {
      if (!(perf.data || []).some(p => p.id === c.usuario)) {
        filas.push({ nombre: (c.nombre || '(usuario eliminado)') + ' · ya no es ' + A.roles.join('/'), rol: c.rol, confirmado: true,
          confirmado_en: c.confirmado_en, confirmado_local: c.confirmado_local, version: c.version_app });
      }
    });
    _constanciaFilas = filas;
    const total = (perf.data || []).length;
    const confirmadosActivos = (perf.data || []).filter(p => porUsuario[p.id]).length;
    if (resumen) {
      resumen.innerHTML = `<b>${confirmadosActivos} de ${total}</b> asistentes confirmaron` +
        (total - confirmadosActivos ? ` · <span class="constancia-falta">faltan ${total - confirmadosActivos}</span>` : ' · <span class="constancia-ok">todos confirmaron ✅</span>');
    }
    // En pantalla, primero los que faltan (es lo que hay que perseguir).
    const orden = filas.slice().sort((a, b) => (a.confirmado - b.confirmado) || a.nombre.localeCompare(b.nombre));
    cont.innerHTML = orden.length ? orden.map(f => `
      <div class="constancia-fila ${f.confirmado ? 'ok' : 'pend'}">
        <span class="constancia-ico">${f.confirmado ? '✅' : '⏳'}</span>
        <span class="constancia-nom">${escBandeja(f.nombre)}</span>
        <span class="constancia-est">${f.confirmado ? 'Confirmó el ' + escBandeja(_fechaHoraConstancia(f.confirmado_en)) : 'Pendiente'}</span>
      </div>`).join('') : '<div class="tercero-estado">No hay usuarios con ese rol.</div>';
  } catch (error) {
    cont.innerHTML = `<div class="tercero-estado">No se pudo cargar la constancia: ${escBandeja((error && error.message) || String(error))}</div>`;
  }
}

/** Descarga la constancia a Excel (de la confirmación más vieja a la más nueva; pendientes al final). */
function descargarConstanciaAviso() {
  if (!_constanciaFilas.length) { showStatus('Primero carga la constancia (no hay datos).', 'error'); return; }
  const filas = ordenarViejoANuevo(_constanciaFilas, f => f.confirmado_en || '');
  const hoja = filas.map(f => ({
    'NOMBRE': f.nombre,
    'ROL': typeof nombreRol === 'function' ? nombreRol(f.rol) : f.rol,
    'ESTADO': f.confirmado ? 'CONFIRMÓ' : 'PENDIENTE',
    'CONFIRMÓ (HORA DEL SERVIDOR)': _fechaHoraConstancia(f.confirmado_en),
    'TOCÓ CONFIRMAR EN EL TELÉFONO': _fechaHoraConstancia(f.confirmado_local),
    'VERSIÓN DE LA APP': f.version || ''
  }));
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(hoja);
  ws['!cols'] = Object.keys(hoja[0]).map(k => ({ wch: Math.max(k.length + 2, 18) }));
  XLSX.utils.book_append_sheet(wb, ws, 'CONSTANCIA');
  const info = XLSX.utils.aoa_to_sheet([
    ['AVISO', AVISO_OBLIGATORIO.titulo],
    ['CÓDIGO DEL AVISO', AVISO_OBLIGATORIO.id],
    ['GENERADO', formatDate(new Date())],
    ['CONFIRMARON', filas.filter(f => f.confirmado).length],
    ['PENDIENTES', filas.filter(f => !f.confirmado).length],
    [],
    ['PUNTOS OBLIGATORIOS QUE CADA UNO MARCÓ COMO ENTENDIDOS'],
    ...AVISO_OBLIGATORIO.obligatorios.map(([, txt]) => ['', 'Entendí: ' + txt.replace(/<[^>]+>/g, '')])
  ]);
  info['!cols'] = [{ wch: 22 }, { wch: 110 }];
  XLSX.utils.book_append_sheet(wb, info, 'AVISO');
  XLSX.writeFile(wb, `CONSTANCIA_${AVISO_OBLIGATORIO.id.replace(/[^A-Za-z0-9]+/g, '_').toUpperCase()}_${new Date().toISOString().slice(0, 10)}.xlsx`);
  showStatus('Constancia descargada.', 'ok');
}
