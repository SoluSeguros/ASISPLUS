/**
 * empresa.js
 * Portal de solo lectura para el rol "empresa" (login autogestionable de una
 * compañía transportadora). Solo lectura: la RLS de Supabase ya filtra
 * parque_automotor y registro_asistencias por la empresa del perfil, así que
 * aquí no hace falta (ni se debe) volver a filtrar por empresa en el cliente.
 */

/** Engancha el clic en una fila del historial (abre el detalle de ese caso) y el modal. */
function initEmpresaPortal() {
  if (els.empresaCasosBody) {
    const abrirDesdeFila = event => {
      const fila = event.target.closest('[data-idx]');
      if (!fila) return;
      if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') return;
      if (event.type === 'keydown') event.preventDefault(); // evita el scroll con espacio
      // Indexa sobre lo que se está viendo (ya filtrado), no sobre la lista
      // completa: si no, buscar abriría un caso distinto al que se tocó.
      const caso = (state.empresaCasosVisibles || [])[Number(fila.dataset.idx)];
      if (caso) verDetalleCasoEmpresa(caso);
    };
    els.empresaCasosBody.addEventListener('click', abrirDesdeFila);
    els.empresaCasosBody.addEventListener('keydown', abrirDesdeFila);
  }
  if (els.btnEmpresaCasosExcel) els.btnEmpresaCasosExcel.addEventListener('click', descargarSiniestrosEmpresa);
  if (els.btnEmpresaCasosPrev) els.btnEmpresaCasosPrev.addEventListener('click', () => moverPaginaHistorialEmpresa(-1));
  if (els.btnEmpresaCasosNext) els.btnEmpresaCasosNext.addEventListener('click', () => moverPaginaHistorialEmpresa(1));
  // Al buscar se vuelve a la primera página: quedarse en la 7 de una lista que
  // ahora tiene dos resultados dejaría la pantalla en blanco.
  const refiltrar = () => {
    state.empresaCasosPagina = 1;
    renderHistorialEmpresa();
  };
  cablearBuscador(els.buscarEmpresaCasos, refiltrar);
  ['filtroEmpresaAnio', 'filtroEmpresaGravedad', 'filtroEmpresaEstado'].forEach(id => {
    if (els[id]) els[id].addEventListener('change', refiltrar);
  });
  // Los chips de empresa y de mes: el listener vive en el contenedor, así
  // sobrevive al reemplazo de innerHTML en cada redibujado (igual que la barra
  // de resumen del Registro de Asistencias).
  if (els.empresaResumenHist) {
    els.empresaResumenHist.addEventListener('click', event => {
      const chip = event.target.closest('.br-chip');
      if (!chip) return;
      const val = chip.dataset.val || '';
      if (chip.dataset.campo === 'mes') state.empresaFiltroMes = val;
      else state.empresaFiltroEmpresa = val;
      refiltrar();
    });
  }
  if (els.btnEmpresaFiltrosLimpiar) {
    els.btnEmpresaFiltrosLimpiar.addEventListener('click', () => {
      if (els.buscarEmpresaCasos) els.buscarEmpresaCasos.value = '';
      ['filtroEmpresaAnio', 'filtroEmpresaGravedad', 'filtroEmpresaEstado']
        .forEach(id => { if (els[id]) els[id].value = ''; });
      state.empresaFiltroEmpresa = '';
      state.empresaFiltroMes = '';
      refiltrar();
    });
  }
  // Listado de vehículos: mismo patrón que el historial (clic o Enter en la
  // fila abre la ficha, el buscador vuelve a la primera página).
  if (els.empresaVehiculosBody) {
    const abrirVehiculo = event => {
      const fila = event.target.closest('[data-idx]');
      if (!fila) return;
      if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') return;
      if (event.type === 'keydown') event.preventDefault();
      const veh = (state.empresaVehiculosVisibles || [])[Number(fila.dataset.idx)];
      if (veh) verDetalleVehiculoEmpresa(veh);
    };
    els.empresaVehiculosBody.addEventListener('click', abrirVehiculo);
    els.empresaVehiculosBody.addEventListener('keydown', abrirVehiculo);
  }
  const refiltrarVeh = () => {
    state.empresaVehiculosPagina = 1;
    renderVehiculosEmpresa();
  };
  cablearBuscador(els.buscarEmpresaVehiculos, refiltrarVeh);
  ['filtroVehEmpresa', 'filtroVehTipo', 'filtroVehDatos'].forEach(id => {
    if (els[id]) els[id].addEventListener('change', refiltrarVeh);
  });
  if (els.btnVehFiltrosLimpiar) {
    els.btnVehFiltrosLimpiar.addEventListener('click', () => {
      if (els.buscarEmpresaVehiculos) els.buscarEmpresaVehiculos.value = '';
      ['filtroVehEmpresa', 'filtroVehTipo', 'filtroVehDatos']
        .forEach(id => { if (els[id]) els[id].value = ''; });
      refiltrarVeh();
    });
  }
  if (els.btnEmpresaVehPrev) els.btnEmpresaVehPrev.addEventListener('click', () => moverPaginaVehiculosEmpresa(-1));
  if (els.btnEmpresaVehNext) els.btnEmpresaVehNext.addEventListener('click', () => moverPaginaVehiculosEmpresa(1));
  if (els.btnVehiculoFichaCerrar) els.btnVehiculoFichaCerrar.addEventListener('click', cerrarDetalleVehiculoEmpresa);
  if (els.vehiculoFichaModal) {
    els.vehiculoFichaModal.addEventListener('click', event => {
      if (event.target === els.vehiculoFichaModal) cerrarDetalleVehiculoEmpresa();
    });
  }

  if (els.btnEmpresaCasoCerrar) els.btnEmpresaCasoCerrar.addEventListener('click', cerrarDetalleCasoEmpresa);
  if (els.empresaCasoModal) {
    els.empresaCasoModal.addEventListener('click', event => {
      if (event.target === els.empresaCasoModal) cerrarDetalleCasoEmpresa();
    });
  }

  // Los chips de empresa del dashboard: cambian TODOS los gráficos, así que
  // vuelven a calcular la ficha completa.
  if (els.empresaResumenFicha) {
    els.empresaResumenFicha.addEventListener('click', event => {
      const chip = event.target.closest('.br-chip');
      if (!chip) return;
      state.empresaFichaEmpresa = chip.dataset.emp || '';
      renderFichaEmpresaPropia();
    });
  }

  // Filtro de fechas de la ficha de siniestralidad.
  if (els.btnEmpresaMesFiltrar) els.btnEmpresaMesFiltrar.addEventListener('click', renderFichaEmpresaPropia);
  if (els.btnEmpresaMesLimpiar) els.btnEmpresaMesLimpiar.addEventListener('click', () => {
    if (els.empresaMesDesde) els.empresaMesDesde.value = '';
    if (els.empresaMesHasta) els.empresaMesHasta.value = '';
    renderFichaEmpresaPropia();
  });

  // Submenú: Dashboard / Históricos / Vehículos registrados.
  if (els.empresaTabs) {
    els.empresaTabs.addEventListener('click', event => {
      const btn = event.target.closest('.tab');
      if (btn) cambiarVistaEmpresa(btn.dataset.vista);
    });
  }
}

const EMPRESA_VISTAS = {
  dashboard: 'empresaVistaDashboard',
  historico: 'empresaVistaHistorico',
  mapa: 'empresaVistaMapa',
  vehiculos: 'empresaVistaVehiculos',
  infracciones: 'empresaVistaInfracciones'
};

/** Cambia entre Dashboard / Históricos / Mapa / Vehículos dentro del portal. */
function cambiarVistaEmpresa(vista) {
  if (!EMPRESA_VISTAS[vista]) return;
  if (els.empresaTabs) {
    els.empresaTabs.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.vista === vista));
  }
  Object.keys(EMPRESA_VISTAS).forEach(v => {
    const el = els[EMPRESA_VISTAS[v]];
    if (el) el.classList.toggle('hidden', v !== vista);
  });
  // El mapa se arma al abrirlo, no antes: Leaflet son ~180 KB que no tiene por
  // qué bajar quien nunca entra aquí, y además hay que medir el contenedor
  // cuando ya está visible.
  if (vista === 'mapa' && typeof abrirMapaEmpresa === 'function') abrirMapaEmpresa();
  // Las infracciones también se piden al abrir: son de un servicio aparte y la
  // mayoría de las empresas no lo tiene, así que no hay por qué consultarlas
  // cada vez que alguien entra a su portal.
  if (vista === 'infracciones' && typeof cargarInfracciones === 'function') cargarInfracciones();
}

/** Lee el rango Desde/Hasta del filtro de "Mis siniestros por mes". */
function _empresaRangoFiltro() {
  const parse = (s, fin) => {
    if (!s) return null;
    const p = String(s).split('-').map(Number);
    if (p.length !== 3 || !p[0] || !p[1] || !p[2]) return null;
    return fin ? new Date(p[0], p[1] - 1, p[2], 23, 59, 59, 999)
               : new Date(p[0], p[1] - 1, p[2], 0, 0, 0, 0);
  };
  return {
    desde: els.empresaMesDesde ? parse(els.empresaMesDesde.value, false) : null,
    hasta: els.empresaMesHasta ? parse(els.empresaMesHasta.value, true) : null
  };
}

/**
 * Dibuja la ficha de siniestralidad de la empresa, acotada al rango Desde/Hasta
 * si hay filtro activo. El cálculo y el dibujo viven en ficha-empresa.js: es
 * exactamente la misma ficha que SoluAsistencia ve desde su dashboard, para que
 * ambas partes miren los mismos números calculados igual.
 */
function renderFichaEmpresaPropia() {
  const cont = els.empresaFichaBody;
  if (!cont) return;
  const { desde, hasta } = _empresaRangoFiltro();
  const parque = _parquePorEmpresa();
  const todas = state.empresaCasosLista || [];

  // Primero el conjunto completo: de ahí salen los conteos de los chips, y
  // tienen que ser los de la VENTANA que dibuja la ficha (12 meses por
  // defecto), no los del historial entero, o no cuadrarían con los gráficos.
  const mTodas = calcularFichaEmpresa(todas, state.empresaVehiculosTotal || 0,
    { desde, hasta, parquePorEmpresa: parque });
  renderResumenFicha(mTodas);

  const sel = state.empresaFichaEmpresa || '';
  if (!sel) {
    renderFichaEmpresa(cont, mTodas, { nombreEmpresa: _nombreEmpresaActual() });
    return;
  }
  // Con una empresa elegida se recalcula TODO con sus casos y con SU parque. Lo
  // segundo es lo importante: dividir por la flota del grupo entero dejaría la
  // tasa por 100 vehículos en una fracción de la real.
  const suyos = todas.filter(c => _normEmpresa(_empresaCaso(c)) === sel);
  const m = calcularFichaEmpresa(suyos, parque[sel] || 0,
    { desde, hasta, parquePorEmpresa: parque });
  renderFichaEmpresa(cont, m, { nombreEmpresa: tituloCaseFicha(sel) });
}

/**
 * Los chips de empresa del dashboard.
 *
 * Son los mismos totales del panel "Siniestros por empresa", pero arriba y
 * clicables: el panel dice cómo se reparten y el chip permite meterse en una
 * sola y leer TODOS los gráficos —meses, gravedad, reincidencia, franja
 * horaria— con los datos de esa empresa.
 */
function renderResumenFicha(metricas) {
  const cont = els.empresaResumenFicha;
  if (!cont) return;
  const lista = (metricas && metricas.porEmpresa) || [];
  // Con una sola empresa el chip sería un adorno que no filtra nada.
  if (lista.length < 2) {
    cont.innerHTML = '';
    cont.classList.add('hidden');
    return;
  }
  const sel = state.empresaFichaEmpresa || '';
  const chip = (valor, etiqueta, n) =>
    `<button type="button" class="br-chip${valor === '' ? ' br-todos' : ''}` +
    `${sel === valor ? ' activo' : ''}" data-emp="${escBandeja(valor)}">` +
    `${escBandeja(etiqueta)} <span class="br-count">${formatNumber(n)}</span></button>`;
  cont.innerHTML = chip('', 'Todas', metricas.total) +
    lista.map(x => chip(x.nombre, tituloCaseFicha(x.nombre), x.n)).join('');
  cont.classList.remove('hidden');
}

/**
 * Cuántos vehículos tiene cada empresa del parque a la vista.
 *
 * Es lo que hace comparable el reparto de casos: 60 siniestros en una flota de
 * 20 buses y 180 en una de 400 no son el mismo problema, y sin el parque el
 * panel por empresa solo diría quién es más grande. Las claves van normalizadas
 * igual que en la ficha (mayúsculas, sin espacios dobles) porque el nombre de
 * la empresa no siempre viene escrito igual en el parque y en el caso.
 */
function _parquePorEmpresa() {
  const mapa = {};
  (state.empresaVehiculosLista || []).forEach(v => {
    const e = _normEmpresa(v && v.empresa);
    if (e) mapa[e] = (mapa[e] || 0) + 1;
  });
  return mapa;
}

/** El nombre de la empresa como lo agrupa la ficha (igual que _normFicha). */
function _normEmpresa(v) {
  return String(v == null ? '' : v).trim().replace(/\s+/g, ' ').toUpperCase();
}

/**
 * Cómo se llama lo que se está viendo. En modo admin, la empresa elegida; si no,
 * la principal del usuario, con un «+ N más» cuando está vinculado a varias.
 */
function _nombreEmpresaActual() {
  if (state.empresaVistaAdmin) return _rotuloEmpresas(state.empresaVistaAdmin);
  const mias = (state.perfil && state.perfil.empresas) || [];
  return _rotuloEmpresas(mias.length ? mias : [(state.perfil && state.perfil.empresa) || '']);
}

/** "COOMETROPOL + 3 más" cuando hay varias; el nombre a secas cuando hay una. */
function _rotuloEmpresas(lista) {
  const l = (lista || []).filter(Boolean);
  if (!l.length) return '';
  return l.length > 1 ? `${l[0]} + ${l.length - 1} más` : l[0];
}

/**
 * Abre el portal de empresa.
 *
 * Sin argumento lo abre el rol "empresa" y ve lo suyo: la RLS de Supabase ya
 * filtra parque_automotor y registro_asistencias por la empresa del perfil.
 *
 * Con `empresas` lo abre un gestor o un admin para ver el portal tal cual lo ve
 * ella. Ahí la RLS NO filtra (esos roles ven todo), así que el filtro se aplica
 * en la consulta. Es la misma pantalla, no una copia: si mañana cambia el
 * portal, cambia para los dos a la vez.
 *
 * Acepta un nombre suelto (desde la ficha de siniestralidad) o la lista
 * completa de un usuario (desde el panel de usuarios). La lista importa: un
 * usuario vinculado a varias empresas ve los casos de TODAS, y con una sola se
 * estaría mirando menos de lo que él ve de verdad.
 */
async function abrirEmpresaPortal(empresas, opciones) {
  const op = opciones || {};
  const lista = (Array.isArray(empresas) ? empresas : (empresas ? [empresas] : []))
    .map(e => String(e || '').trim()).filter(Boolean);
  const comoAdmin = lista.length > 0 && state.perfil && state.perfil.rol !== 'empresa';
  state.empresaVistaAdmin = comoAdmin ? lista : null;
  state.empresaVistaVolver = comoAdmin ? (op.volverA || 'dashboard') : null;
  // Los módulos contratados aparte son de CADA usuario: en la vista previa hay
  // que preguntar por los de él, no por los del admin, o la pantalla mostraría
  // una pestaña que ese usuario no tiene.
  state.empresaVistaServicios = (comoAdmin && typeof serviciosDeOtroPerfil === 'function')
    ? await serviciosDeOtroPerfil(op.perfilId) : null;

  ocultarPantallas();
  els.empresaCard.classList.remove('hidden');

  // Un usuario puede estar vinculado a varias empresas (opera vehículos que en
  // el parque figuran a nombre de otra). El título lleva la principal y, si hay
  // más, cuántas; el detalle va en el tooltip para no alargar el encabezado.
  const mias = (state.perfil && state.perfil.empresas) || [];
  const verLista = comoAdmin ? lista : (mias.length ? mias : [(state.perfil && state.perfil.empresa) || '']);
  const titulo = _rotuloEmpresas(verLista) || 'Mi empresa';
  if (els.empresaNombreTitulo) {
    els.empresaNombreTitulo.textContent = titulo;
    els.empresaNombreTitulo.title = verLista.length > 1 ? verLista.join(' · ') : '';
  }

  // El aviso y el botón de volver solo existen en el modo admin: la empresa no
  // tiene menú al que regresar ni necesita que le digan de quién es el portal.
  if (els.empresaAdminBtns) els.empresaAdminBtns.classList.toggle('hidden', !comoAdmin);
  if (els.empresaAvisoAdmin) els.empresaAvisoAdmin.classList.toggle('hidden', !comoAdmin);
  if (els.empresaAvisoNombre) {
    // Con el usuario a la vista se entiende de quién es el portal; si no, basta
    // con las empresas.
    els.empresaAvisoNombre.textContent = op.usuario ? `${op.usuario} · ${titulo}` : titulo;
    els.empresaAvisoNombre.title = lista.length > 1 ? lista.join(' · ') : '';
  }
  if (els.btnEmpresaVolver) {
    els.btnEmpresaVolver.textContent =
      state.empresaVistaVolver === 'usuarios' ? '← Usuarios' : '← Dashboard';
  }

  // La pestaña de un servicio adicional sólo existe para quien lo tiene.
  if (els.tabEmpresaInfracciones) {
    const ve = (typeof portalTieneServicio === 'function') && portalTieneServicio('infracciones');
    els.tabEmpresaInfracciones.classList.toggle('hidden', !ve);
  }
  if (els.infraAcciones) {
    els.infraAcciones.classList.toggle('hidden',
      !(typeof puedeEditarInfracciones === 'function' && puedeEditarInfracciones()));
  }

  marcarUbicacion('empresaCard', titulo);
  // La empresa no tiene menú: "Panel principal › TEMSA · clic para volver" la
  // llevaba a una pantalla en blanco. La miga de pan es solo de la vista previa.
  if (!comoAdmin && els.ubicacion) els.ubicacion.classList.add('hidden');
  // El mapa se suelta al entrar: si el admin pasa del portal de una empresa al
  // de otra, se rearma con los casos y los filtros de la nueva en vez de
  // arrastrar los años y las gravedades de la anterior.
  if (typeof soltarMapaEmpresa === 'function') soltarMapaEmpresa();
  cambiarVistaEmpresa('dashboard');
  await Promise.all([cargarMisVehiculos(), cargarMisCasos()]);
  renderFichaEmpresaPropia();
}

/**
 * "Inicio" (la barra del celular y la miga de pan). Para los roles internos es
 * el menú. La empresa no tiene menú: su inicio es su portal, en el Dashboard.
 * Antes la dejaba en una pantalla en blanco, con su nombre y nada más.
 */
function irAlInicio() {
  if (!(state.perfil && state.perfil.rol === 'empresa')) { ocultarPantallas(); return; }
  if (els.empresaCard && !els.empresaCard.classList.contains('hidden')) {
    cambiarVistaEmpresa('dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  abrirEmpresaPortal();
}

/* ------------------------------------------------------------------ *
 *  Mis vehículos
 * ------------------------------------------------------------------ *
 *  Era una tabla de cuatro columnas con 105 filas y un scroll: para
 *  encontrar una placa había que leerlas todas, y con cuatro empresas
 *  vinculadas ni siquiera se veía de cuál era cada vehículo. Ahora es la
 *  misma fila-tarjeta del historial de casos, con buscador y filtros, y
 *  el resto de los datos —propietario, conductor, aseguradora— se abre
 *  al tocar el vehículo en vez de ensanchar la lista.
 */

/** Columnas del parque que ve la empresa (nunca la contraseña del conductor). */
const EMPRESA_VEH_COLUMNAS =
  'empresa, placa, numero_interno, tipo, modelo, aseguradora, ' +
  'propietario, cedula_propietario, telefono_propietario, ' +
  'nombre_conductor, cedula_conductor, telefono_conductor';

/** Cuántos vehículos por página (el mismo número que el historial). */
const EMPRESA_VEH_POR_PAGINA = 50;

/**
 * Carga el listado de vehículos de la empresa (RLS ya filtra por empresa).
 *
 * Se trae también `empresa`, aunque solo se muestre cuando hay varias: es lo
 * que permite detectar una placa repetida antes de intentar darla de alta
 * (ver vehiculos-empresa.js).
 */
async function cargarMisVehiculos() {
  const cont = els.empresaVehiculosBody;
  if (!cont) return;
  cont.innerHTML = '<div class="ehl-estado">Cargando…</div>';
  if (typeof actualizarAccionesVehiculos === 'function') actualizarAccionesVehiculos();
  try {
    let consulta = db
      .from('parque_automotor')
      .select(EMPRESA_VEH_COLUMNAS)
      .order('placa', { ascending: true });
    // La empresa no necesita filtro (lo hace la RLS); el admin sí.
    if (state.empresaVistaAdmin) consulta = consulta.in('empresa', state.empresaVistaAdmin);
    const { data, error } = await consulta;
    if (error) throw error;
    state.empresaVehiculosLista = data || [];
    state.empresaVehiculosTotal = (data || []).length;
    state.empresaVehiculosPagina = 1;
    llenarFiltrosVehiculos();
    renderVehiculosEmpresa();
  } catch (error) {
    state.empresaVehiculosLista = [];
    state.empresaVehiculosTotal = 0;
    cont.innerHTML = `<div class="ehl-estado">Error: ${escBandeja(error.message || String(error))}</div>`;
  }
}

/** Las empresas distintas que hay en el listado (para saber si vale filtrar). */
function _empresasDelListadoVeh() {
  const vistas = new Set();
  (state.empresaVehiculosLista || []).forEach(v => {
    const e = String(v.empresa || '').trim();
    if (e) vistas.add(e);
  });
  return [...vistas].sort((a, b) => a.localeCompare(b, 'es'));
}

/** Tipo en Título ("MICROBUS" y "Microbus" son el mismo y se muestran igual). */
function _tipoVeh(v) {
  return String((v && v.tipo) || '').trim().toUpperCase();
}

/** ¿Le falta algo de lo que sirve cuando este vehículo tiene un siniestro? */
function _vehIncompleto(v) {
  return !String(v.tipo || '').trim() ||
         !String(v.modelo || '').trim() ||
         !String(v.propietario || '').trim() ||
         !String(v.telefono_propietario || '').trim();
}

function _valorFiltroVeh(id) {
  return (els[id] && els[id].value) || '';
}

function _hayFiltroVeh() {
  return !!(((els.buscarEmpresaVehiculos && els.buscarEmpresaVehiculos.value) || '').trim() ||
    _valorFiltroVeh('filtroVehEmpresa') ||
    _valorFiltroVeh('filtroVehTipo') ||
    _valorFiltroVeh('filtroVehDatos'));
}

/** Los vehículos que se ven: los selectores y, encima, el buscador. */
function _vehiculosEmpresaFiltrados() {
  let filas = state.empresaVehiculosLista || [];
  const emp = _valorFiltroVeh('filtroVehEmpresa');
  const tipo = _valorFiltroVeh('filtroVehTipo');
  const datos = _valorFiltroVeh('filtroVehDatos');
  if (emp) filas = filas.filter(v => String(v.empresa || '').trim() === emp);
  if (tipo) filas = filas.filter(v => _tipoVeh(v) === tipo);
  if (datos === 'faltan') filas = filas.filter(_vehIncompleto);

  const q = normalizarBusqueda((els.buscarEmpresaVehiculos && els.buscarEmpresaVehiculos.value) || '').trim();
  if (!q) return filas;
  // La placa se busca también sin guiones ni espacios: quien escribe "eqs043"
  // está buscando "EQS-043", y al revés.
  const qPlaca = q.replace(/[^a-z0-9]/g, '');
  return filas.filter(v => {
    const placa = normalizarBusqueda(v.placa).replace(/[^a-z0-9]/g, '');
    if (qPlaca && placa.includes(qPlaca)) return true;
    return [v.numero_interno, v.tipo, v.modelo, v.empresa, v.propietario,
            v.telefono_propietario, v.nombre_conductor, v.aseguradora]
      .some(c => normalizarBusqueda(c).includes(q));
  });
}

/**
 * Llena los selectores con lo que REALMENTE hay en el listado. El de empresa
 * solo aparece cuando el usuario está vinculado a más de una: con una sola, un
 * desplegable de un elemento no filtra nada y solo estorba.
 */
function llenarFiltrosVehiculos() {
  const empresas = _empresasDelListadoVeh();
  if (els.filtroVehEmpresa) {
    const previo = els.filtroVehEmpresa.value;
    els.filtroVehEmpresa.innerHTML = '<option value="">Todas mis empresas</option>' +
      empresas.map(e => `<option value="${escBandeja(e)}">${escBandeja(e)}</option>`).join('');
    els.filtroVehEmpresa.value = empresas.includes(previo) ? previo : '';
    els.filtroVehEmpresa.classList.toggle('hidden', empresas.length < 2);
  }
  if (els.filtroVehTipo) {
    const tipos = [...new Set((state.empresaVehiculosLista || []).map(_tipoVeh).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, 'es'));
    const previo = els.filtroVehTipo.value;
    els.filtroVehTipo.innerHTML = '<option value="">Todos los tipos</option>' +
      tipos.map(t => `<option value="${escBandeja(t)}">${escBandeja(tituloCaseFicha(t))}</option>`).join('');
    els.filtroVehTipo.value = tipos.includes(previo) ? previo : '';
  }
}

/** Familia del tipo, para la franja de color que deja barrer la lista. */
function claseTipoVehiculo(tipo) {
  const s = String(tipo || '').toUpperCase();
  if (/BUS|BUSETA|BUSETON|MICRO|ESCALERA/.test(s)) return 'tv-bus';
  if (/AUTOMOVIL|TAXI|CAMIONETA|CAMPERO/.test(s)) return 'tv-auto';
  if (/CAMION|VOLQUETA|TRACTO/.test(s)) return 'tv-carga';
  if (/MOTO/.test(s)) return 'tv-moto';
  return 'tv-otro';
}

/** Dibuja una página del listado de vehículos. */
function renderVehiculosEmpresa() {
  const cont = els.empresaVehiculosBody;
  if (!cont) return;

  const todos = _vehiculosEmpresaFiltrados();
  const acotado = _hayFiltroVeh();
  const total = (state.empresaVehiculosLista || []).length;
  state.empresaVehiculosVisibles = todos;
  // Con varias empresas, el nombre va en cada fila: si no, no hay forma de
  // saber de cuál es el vehículo que se está mirando.
  const variasEmpresas = _empresasDelListadoVeh().length > 1;

  if (els.btnVehFiltrosLimpiar) els.btnVehFiltrosLimpiar.classList.toggle('hidden', !acotado);
  if (els.empresaVehiculosCount) {
    els.empresaVehiculosCount.textContent = acotado
      ? `(${formatNumber(todos.length)} de ${formatNumber(total)})`
      : `(${formatNumber(total)})`;
  }

  if (!todos.length) {
    cont.innerHTML = acotado
      ? '<div class="ehl-estado">🔍 Ningún vehículo coincide con lo que estás filtrando.</div>'
      : '<div class="ehl-estado">Sin vehículos registrados. Usa «➕ Agregar vehículo» para registrar el primero.</div>';
    if (els.empresaVehiculosPager) els.empresaVehiculosPager.classList.add('hidden');
    return;
  }

  const paginas = Math.max(1, Math.ceil(todos.length / EMPRESA_VEH_POR_PAGINA));
  let pag = state.empresaVehiculosPagina || 1;
  if (pag < 1) pag = 1;
  if (pag > paginas) pag = paginas;
  state.empresaVehiculosPagina = pag;

  const inicio = (pag - 1) * EMPRESA_VEH_POR_PAGINA;
  const trozo = todos.slice(inicio, inicio + EMPRESA_VEH_POR_PAGINA);

  cont.innerHTML = trozo.map((v, i) => {
    const interno = String(v.numero_interno || '').trim();
    const tipo = _tipoVeh(v);
    const modelo = String(v.modelo || '').trim();
    const sub = [tipo ? tituloCaseFicha(tipo) : '', modelo ? `Modelo ${modelo}` : '']
      .filter(Boolean).join(' · ');
    const prop = String(v.propietario || '').trim();

    return `
      <button type="button" class="ehl-row evl-row" data-idx="${inicio + i}"
              data-tipo="${escBandeja(claseTipoVehiculo(tipo))}">
        <span class="ehl-fecha evl-interno">
          ${interno ? `<b>${escBandeja(interno)}</b><small>interno</small>`
                    : '<b class="evl-sininterno">—</b><small>interno</small>'}
        </span>
        <span class="ehl-main">
          <span class="ehl-veh evl-placa">${escBandeja(v.placa || '—')}</span>
          <span class="ehl-cond">${sub ? escBandeja(sub) : '<i>Sin tipo ni modelo registrados</i>'}</span>
          ${prop ? `<span class="evl-prop">${escBandeja(tituloCaseFicha(prop))}</span>` : ''}
        </span>
        <span class="ehl-side">
          ${variasEmpresas ? `<span class="evl-empresa">${escBandeja(v.empresa || '')}</span>` : ''}
          ${_vehIncompleto(v) ? '<span class="evl-faltan">Faltan datos</span>' : ''}
        </span>
      </button>`;
  }).join('');

  if (els.empresaVehiculosPager) els.empresaVehiculosPager.classList.toggle('hidden', paginas <= 1);
  if (els.empresaVehiculosPageInfo) {
    els.empresaVehiculosPageInfo.textContent =
      `Página ${pag} de ${paginas} · ${formatNumber(todos.length)} vehículos`;
  }
  if (els.btnEmpresaVehPrev) els.btnEmpresaVehPrev.disabled = pag <= 1;
  if (els.btnEmpresaVehNext) els.btnEmpresaVehNext.disabled = pag >= paginas;
}

/** Mueve el listado una página adelante o atrás. */
function moverPaginaVehiculosEmpresa(paso) {
  state.empresaVehiculosPagina = (state.empresaVehiculosPagina || 1) + paso;
  renderVehiculosEmpresa();
  if (els.empresaVistaVehiculos) els.empresaVistaVehiculos.scrollIntoView({ block: 'start', behavior: 'smooth' });
}

/** Los campos de la ficha, en el orden en que se leen. */
const VEH_FICHA_CAMPOS = [
  ['Empresa', 'empresa'],
  ['Número interno', 'numero_interno'],
  ['Tipo', 'tipo'],
  ['Modelo', 'modelo'],
  ['Aseguradora', 'aseguradora'],
  ['Propietario', 'propietario'],
  ['Cédula del propietario', 'cedula_propietario'],
  ['Teléfono del propietario', 'telefono_propietario'],
  ['Conductor', 'nombre_conductor'],
  ['Cédula del conductor', 'cedula_conductor'],
  ['Teléfono del conductor', 'telefono_conductor']
];

/** Abre la ficha completa de un vehículo. */
function verDetalleVehiculoEmpresa(v) {
  if (els.vehiculoFichaTitulo) els.vehiculoFichaTitulo.textContent = v.placa || 'Vehículo';
  if (els.vehiculoFichaSub) {
    els.vehiculoFichaSub.textContent = [
      v.empresa, _tipoVeh(v) ? tituloCaseFicha(_tipoVeh(v)) : '',
      v.numero_interno ? `Interno ${v.numero_interno}` : ''
    ].filter(Boolean).join('  ·  ');
  }
  const cont = els.vehiculoFichaBody;
  if (cont) {
    // Los vacíos se muestran igual, marcados: sirve para saber qué pedirle a la
    // administración (o qué mandar en el próximo cargue).
    const filas = VEH_FICHA_CAMPOS.map(([label, campo]) => {
      const valor = String(v[campo] || '').trim();
      const esNombre = /propietario|conductor/.test(campo) && !/cedula|telefono/.test(campo);
      return `
        <div class="detalle-item${valor ? '' : ' es-vacio'}">
          <div class="detalle-lab">${escBandeja(label)}</div>
          <div class="detalle-val">${valor
            ? escBandeja(esNombre ? tituloCaseFicha(valor) : valor)
            : '<i>Sin registrar</i>'}</div>
        </div>`;
    }).join('');
    cont.innerHTML = `<div class="detalle-grid">${filas}</div>` +
      (_vehIncompleto(v)
        ? '<p class="audio-nota">A este vehículo le faltan datos. Cuando tenga un siniestro, ese campo va a salir vacío en el informe. Pásaselos a la administración para completarlos.</p>'
        : '');
  }
  if (els.vehiculoFichaModal) els.vehiculoFichaModal.classList.add('show');
}

function cerrarDetalleVehiculoEmpresa() {
  if (els.vehiculoFichaModal) els.vehiculoFichaModal.classList.remove('show');
}

/**
 * Trae TODAS las asistencias visibles, paginando.
 *
 * El paginado es a propósito: sin .range() Supabase devuelve como mucho 1.000
 * filas y la ficha contaría de menos SIN AVISAR, que es el peor error posible
 * en una pantalla de métricas. Hoy la empresa más grande tiene 411 casos, pero
 * eso crece solo.
 */
async function traerAsistenciasPaginado() {
  const filas = [];
  const PAGE = 1000;
  let desde = 0;
  while (true) {
    const { data, error } = await db
      .from('registro_asistencias')
      .select('key, numero_caso, estado, datos, creado_en')
      .order('creado_en', { ascending: false })
      .range(desde, desde + PAGE - 1);
    if (error) throw error;
    filas.push(...(data || []));
    if (!data || data.length < PAGE) break;
    desde += PAGE;
  }
  return filas;
}

/**
 * Carga el historial de casos que se muestra en el portal.
 *
 * Para el rol "empresa" no hace falta filtrar: la RLS ya acota la consulta a
 * su empresa. Para el gestor o el admin que está viendo el portal de otra, el
 * filtro se hace en el cliente, igual que en el resto de la app (ver
 * abrirBandejaFiltrada en casos.js). Y si el dashboard ya bajó los casos, se
 * reutilizan: son ~2.800 filas que no tiene sentido volver a pedir.
 */
async function cargarMisCasos() {
  const tbody = els.empresaCasosBody;
  if (!tbody) return;
  tbody.innerHTML = '<div class="ehl-estado">Cargando…</div>';
  try {
    let data;
    if (state.empresaVistaAdmin) {
      const base = (typeof _dashRows !== 'undefined' && _dashRows.length)
        ? _dashRows
        : await traerAsistenciasPaginado();
      data = base.filter(c =>
        state.empresaVistaAdmin.includes(String((c.datos || {})['EMPRESA'] || '').trim()));
    } else {
      data = await traerAsistenciasPaginado();
    }
    // Orden por la fecha REAL del siniestro, del más reciente al más antiguo.
    // Antes se ordenaba por creado_en, y eso salía al azar: los 2.707
    // históricos se importaron todos el mismo día, así que comparten
    // exactamente la misma marca de tiempo.
    state.empresaCasosLista = (data || []).slice().sort((a, b) => {
      const fa = _fechaCaso(a), fb = _fechaCaso(b);
      if (!fa && !fb) return 0;
      if (!fa) return 1;
      if (!fb) return -1;
      return fb - fa;
    });
    state.empresaCasosPagina = 1;
    // El chip pertenece a la lista que se acaba de cargar: si el admin pasa del
    // portal de una empresa al de otra, arrastrarlo dejaría la lista vacía sin
    // explicar por qué.
    state.empresaFiltroEmpresa = '';
    state.empresaFiltroMes = '';
    state.empresaFichaEmpresa = '';
    llenarFiltrosEmpresa();
    // El contador lo pone renderHistorialEmpresa, que es quien sabe si hay un
    // filtro activo y cuántos casos está mostrando de verdad.
    renderHistorialEmpresa();
  } catch (error) {
    tbody.innerHTML = `<div class="ehl-estado">Error: ${escBandeja(error.message || String(error))}</div>`;
  }
}

/** Fecha del siniestro como dd/mm/aaaa (el dato viene en dos formatos). */
function _fechaBonitaEmpresa(caso) {
  const dt = _fechaCaso(caso);
  if (!dt) return '—';
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${dt.getFullYear()}`;
}

/** Hora del siniestro en formato corto (viene como "8:00:00" o "16:00"). */
function _horaBonitaEmpresa(caso) {
  const s = String((caso.datos || {})['HORA DEL SINIESTRO'] || '').trim();
  const m = s.match(/^(\d{1,2}):(\d{2})/);
  return m ? `${m[1].padStart(2, '0')}:${m[2]}` : '';
}

/** Cuántos casos por página en el historial de la empresa. */
const EMPRESA_CASOS_POR_PAGINA = 50;

/**
 * Filtros del historial. Son los mismos que usa la administración —año,
 * gravedad y estado— salvo el de empresa, que aquí no tiene sentido: la RLS ya
 * garantiza que sólo se ven los casos propios.
 */
function _valorFiltroEmpresa(id) {
  return (els[id] && els[id].value) || '';
}

/** ¿Hay algo acotando la lista (buscador, selectores o chip de empresa)? */
function _hayFiltroEmpresa() {
  return !!(((els.buscarEmpresaCasos && els.buscarEmpresaCasos.value) || '').trim() ||
    _valorFiltroEmpresa('filtroEmpresaAnio') ||
    _valorFiltroEmpresa('filtroEmpresaGravedad') ||
    _valorFiltroEmpresa('filtroEmpresaEstado') ||
    state.empresaFiltroEmpresa || state.empresaFiltroMes);
}

/** Año del caso por la fecha REAL del siniestro, no por la de importación. */
function _anioCasoEmpresa(caso) {
  const dt = _fechaCaso(caso);
  return dt ? String(dt.getFullYear()) : '';
}

/** Mes del caso como '01'…'12', por la fecha REAL del siniestro. */
function _mesCasoEmpresa(caso) {
  const dt = _fechaCaso(caso);
  return dt ? String(dt.getMonth() + 1).padStart(2, '0') : '';
}

/** La empresa dueña del caso (el historial de un grupo mezcla varias). */
function _empresaCaso(caso) {
  return String(((caso && caso.datos) || {})['EMPRESA'] || '').trim();
}

/** Las empresas que de verdad aparecen en el historial cargado. */
function _empresasDelHistorial() {
  const vistas = new Set();
  (state.empresaCasosLista || []).forEach(c => {
    const e = _empresaCaso(c);
    if (e) vistas.add(e);
  });
  return [...vistas].sort((a, b) => a.localeCompare(b, 'es'));
}

/**
 * Los casos que se ven: los selectores, el chip de empresa y el buscador.
 *
 * Con `sinEmpresa` o `sinMes` se salta ese chip. Lo necesita el resumen de
 * arriba: el conteo de cada empresa tiene que sumar el total que se está
 * viendo, no quedarse encerrado en la empresa que ya está elegida (y lo mismo
 * con los meses). Cada fila del resumen se cuenta sin SU propio filtro y con
 * todos los demás, que es lo que hace que los números coincidan con lo que
 * pasa al tocar el chip.
 */
function _casosEmpresaFiltrados(opciones) {
  const o = opciones || {};
  let filas = state.empresaCasosLista || [];
  const anio = _valorFiltroEmpresa('filtroEmpresaAnio');
  const grav = _valorFiltroEmpresa('filtroEmpresaGravedad');
  const est = _valorFiltroEmpresa('filtroEmpresaEstado');
  if (anio) filas = filas.filter(c => _anioCasoEmpresa(c) === anio);
  if (grav) filas = filas.filter(c => String((c.datos || {})['GRAVEDAD DEL SINIESTRO'] || '').trim() === grav);
  if (est) filas = filas.filter(c => String(c.estado || '').trim() === est);
  if (!o.sinEmpresa && state.empresaFiltroEmpresa) {
    filas = filas.filter(c => _empresaCaso(c) === state.empresaFiltroEmpresa);
  }
  if (!o.sinMes && state.empresaFiltroMes) {
    filas = filas.filter(c => _mesCasoEmpresa(c) === state.empresaFiltroMes);
  }
  return filtrarCasosPorTexto(filas, (els.buscarEmpresaCasos && els.buscarEmpresaCasos.value) || '');
}

/** Nombres cortos de los meses para los chips del resumen. */
const MESES_RESUMEN = ['ene', 'feb', 'mar', 'abr', 'may', 'jun',
                       'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/**
 * Una fila del resumen: el rótulo, el chip "todos" y uno por valor.
 *
 * Es el mismo patrón de la barra del Registro de Asistencias (.bd-res-fila):
 * el conteo va dentro del chip y el clic se atiende por delegación arriba.
 */
function _filaResumenHist(titulo, campo, activo, total, etiquetaTodos, items) {
  const chip = (valor, etiqueta, n, tip) =>
    `<button type="button" class="br-chip${valor === '' ? ' br-todos' : ''}` +
    `${activo === valor ? ' activo' : ''}" data-campo="${campo}"` +
    ` data-val="${escBandeja(valor)}"${tip ? ` title="${escBandeja(tip)}"` : ''}>` +
    `${escBandeja(etiqueta)} <span class="br-count">${formatNumber(n)}</span></button>`;
  return `<div class="bd-res-fila"><span class="bd-res-label">${escBandeja(titulo)}</span>` +
    `<div class="bd-res-chips">${chip('', etiquetaTodos, total, '')}` +
    items.map(x => chip(x.valor, x.etiqueta, x.n, x.tip)).join('') +
    `</div></div>`;
}

/**
 * Dibuja los totales del historial separados por empresa y por mes.
 *
 * Un usuario puede estar vinculado a varias compañías del mismo grupo (ERMIS
 * ve las de COOMETROPOL): un único total de 411 casos no dice de quién es el
 * problema ni cuándo pasó. Cada chip trae su conteo y además filtra la lista.
 *
 * La fila de empresa se cuenta sin el filtro de empresa, y la de mes sin el de
 * mes: así los números de cada fila son exactamente lo que se ve al tocar ese
 * chip, y cada fila suma el total de su propio "todos".
 *
 * Los meses son los doce del calendario, siempre, aunque alguno quede en cero:
 * la posición fija se lee de un golpe y un cero también dice algo. Sin un año
 * elegido suman TODOS los años (sirve para ver la temporada); con un año, son
 * los meses de ese año, y el tooltip de cada chip lo aclara.
 */
function renderResumenHistorial() {
  const cont = els.empresaResumenHist;
  if (!cont) return;
  const empresas = _empresasDelHistorial();
  const anio = _valorFiltroEmpresa('filtroEmpresaAnio');
  let html = '';

  // Fila de empresa: con una sola no hay nada que separar.
  if (empresas.length > 1) {
    const base = _casosEmpresaFiltrados({ sinEmpresa: true });
    html += _filaResumenHist('Empresa', 'emp', state.empresaFiltroEmpresa || '',
      base.length, 'Todas',
      empresas.map(e => ({
        valor: e, etiqueta: e,
        n: base.filter(c => _empresaCaso(c) === e).length,
        tip: `${e}: ${formatNumber(base.filter(c => _empresaCaso(c) === e).length)} casos`
      })));
  }

  const baseMes = _casosEmpresaFiltrados({ sinMes: true });
  const porMes = {};
  baseMes.forEach(c => {
    const m = _mesCasoEmpresa(c);
    if (m) porMes[m] = (porMes[m] || 0) + 1;
  });
  html += _filaResumenHist('Mes', 'mes', state.empresaFiltroMes || '',
    baseMes.length, 'Todos',
    MESES_RESUMEN.map((etiqueta, i) => {
      const valor = String(i + 1).padStart(2, '0');
      const n = porMes[valor] || 0;
      return {
        valor, etiqueta, n,
        tip: `${etiqueta}${anio ? ' ' + anio : ' de todos los años'}: ${formatNumber(n)} caso${n === 1 ? '' : 's'}`
      };
    }));

  cont.innerHTML = html;
  cont.classList.remove('hidden');
}

/**
 * Llena los selectores con lo que REALMENTE hay en el historial de esta
 * empresa. Ofrecer un año o una gravedad sin casos sólo lleva a una lista
 * vacía y hace dudar de que el filtro funcione.
 */
function llenarFiltrosEmpresa() {
  const filas = state.empresaCasosLista || [];
  const unicos = f => [...new Set(filas.map(f).filter(Boolean))];

  const llenar = (el, valores, titulo, etiqueta) => {
    if (!el) return;
    const previo = el.value;
    el.innerHTML = `<option value="">${titulo}</option>` + valores
      .map(v => `<option value="${escBandeja(v)}">${escBandeja(etiqueta ? etiqueta(v) : v)}</option>`)
      .join('');
    el.value = valores.includes(previo) ? previo : '';   // respeta lo elegido si sigue existiendo
  };

  llenar(els.filtroEmpresaAnio,
    unicos(_anioCasoEmpresa).sort((a, b) => Number(b) - Number(a)), 'Todos los años');
  llenar(els.filtroEmpresaGravedad,
    unicos(c => String((c.datos || {})['GRAVEDAD DEL SINIESTRO'] || '').trim()).sort(),
    'Toda gravedad', tituloCaseFicha);
  llenar(els.filtroEmpresaEstado,
    unicos(c => String(c.estado || '').trim()).sort(), 'Todos los estados', tituloCaseFicha);
}

/**
 * Dibuja una página del historial.
 *
 * El data-idx es el índice dentro de state.empresaCasosVisibles (la lista ya
 * filtrada por el buscador), no el de la página: así el clic abre el caso
 * correcto tanto si se está buscando como si no.
 */
function renderHistorialEmpresa() {
  const tbody = els.empresaCasosBody;
  if (!tbody) return;

  const todos = _casosEmpresaFiltrados();
  const acotado = _hayFiltroEmpresa();
  state.empresaCasosVisibles = todos;
  // Los totales por empresa y por mes se recalculan en cada redibujado:
  // dependen del resto de los filtros, así que no se pueden dejar quietos.
  renderResumenHistorial();
  // Con varias empresas a la vista, cada fila dice de cuál es. Cuando ya se
  // eligió una, el dato se repetiría en las 180 filas: ahí se omite.
  const variasEmpresas = _empresasDelHistorial().length > 1 && !state.empresaFiltroEmpresa;

  if (els.btnEmpresaFiltrosLimpiar) {
    els.btnEmpresaFiltrosLimpiar.classList.toggle('hidden', !acotado);
  }
  if (els.empresaCasosCount) {
    const n = (state.empresaCasosLista || []).length;
    els.empresaCasosCount.textContent = acotado
      ? `(${formatNumber(todos.length)} de ${formatNumber(n)})`
      : `(${formatNumber(n)})`;
  }

  if (!todos.length) {
    tbody.innerHTML = acotado
      ? '<div class="ehl-estado">🔍 Ningún caso coincide con lo que estás filtrando.</div>'
      : '<div class="ehl-estado">Sin casos registrados.</div>';
    if (els.empresaCasosPager) els.empresaCasosPager.classList.add('hidden');
    return;
  }

  const paginas = Math.max(1, Math.ceil(todos.length / EMPRESA_CASOS_POR_PAGINA));
  let pag = state.empresaCasosPagina || 1;
  if (pag < 1) pag = 1;
  if (pag > paginas) pag = paginas;
  state.empresaCasosPagina = pag;

  const inicio = (pag - 1) * EMPRESA_CASOS_POR_PAGINA;
  const trozo = todos.slice(inicio, inicio + EMPRESA_CASOS_POR_PAGINA);

  // Una tabla de cinco columnas se estiraba a lo ancho y quedaba hueca. Cada
  // caso es ahora una fila-tarjeta con tres bloques y una jerarquía clara:
  // cuándo, qué vehículo y quién, y a la derecha lo que califica el caso. El
  // borde de color a la izquierda (por gravedad) permite barrer la lista de un
  // vistazo sin leer. Es el mismo lenguaje visual de la bandeja (.bl-row).
  const MESES_EHL = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

  tbody.innerHTML = trozo.map((c, i) => {
    const d = c.datos || {};
    const dt = _fechaCaso(c);
    const dia = dt ? String(dt.getDate()).padStart(2, '0') : '—';
    const mesAnio = dt ? `${MESES_EHL[dt.getMonth()]} ${String(dt.getFullYear()).slice(2)}` : '';

    const num = c.numero_caso || '—';
    const esHistorico = /^H-/.test(num);
    const hora = _horaBonitaEmpresa(c);

    const placa = d['PLACA VEHICULO'] || '—';
    const interno = String(d['NUMERO INTERNO VEHICULO'] || '').trim();
    const tipo = String(d['TIPO DE VEHICULO'] || '').trim();
    const subVeh = [tipo ? tituloCaseFicha(tipo) : '', interno ? `Interno ${interno}` : '']
      .filter(Boolean).join(' · ');

    const conductor = String(d['NOMBRE CONDUCTOR'] || '').trim();
    const gravedad = String(d['GRAVEDAD DEL SINIESTRO'] || '').trim();
    const gravCls = gravedad ? claseGravedad(gravedad) : 'grav-otro';
    const empresa = _empresaCaso(c);

    return `
      <button type="button" class="ehl-row" data-idx="${inicio + i}" data-grav="${escBandeja(gravCls)}">
        <span class="ehl-fecha"><b>${escBandeja(dia)}</b><small>${escBandeja(mesAnio)}</small></span>
        <span class="ehl-main">
          <span class="ehl-veh">${escBandeja(placa)}${subVeh ? `<small>${escBandeja(subVeh)}</small>` : ''}</span>
          <span class="ehl-cond">${conductor ? escBandeja(tituloCaseFicha(conductor)) : '<i>Conductor sin registrar</i>'}</span>
        </span>
        <span class="ehl-side">
          ${variasEmpresas && empresa ? `<span class="ehl-empresa">${escBandeja(empresa)}</span>` : ''}
          ${gravedad
            ? `<span class="ct-grav ${escBandeja(gravCls)}">${escBandeja(tituloCaseFicha(gravedad))}</span>`
            : '<span class="ehl-sin">Gravedad sin registrar</span>'}
          <span class="ehl-meta">
            <span class="ehl-num${esHistorico ? ' es-hist' : ''}">${escBandeja(num)}</span>
            ${hora ? `<span class="ehl-hora">${escBandeja(hora)}</span>` : ''}
          </span>
        </span>
      </button>`;
  }).join('');

  if (els.empresaCasosPager) els.empresaCasosPager.classList.toggle('hidden', paginas <= 1);
  if (els.empresaCasosPageInfo) {
    els.empresaCasosPageInfo.textContent =
      `Página ${pag} de ${paginas} · ${formatNumber(todos.length)} casos`;
  }
  if (els.btnEmpresaCasosPrev) els.btnEmpresaCasosPrev.disabled = pag <= 1;
  if (els.btnEmpresaCasosNext) els.btnEmpresaCasosNext.disabled = pag >= paginas;
}

/** Mueve el historial una página adelante o atrás. */
function moverPaginaHistorialEmpresa(paso) {
  state.empresaCasosPagina = (state.empresaCasosPagina || 1) + paso;
  renderHistorialEmpresa();
  if (els.empresaVistaHistorico) els.empresaVistaHistorico.scrollIntoView({ block: 'start', behavior: 'smooth' });
}

/** Muestra el detalle de un caso del historial (mismo patrón de "fila" que el resto de la app). */
function verDetalleCasoEmpresa(caso) {
  const d = caso.datos || {};

  if (els.empresaCasoTitulo) {
    els.empresaCasoTitulo.textContent =
      caso.numero_caso ? `Caso N.º ${caso.numero_caso}` : 'Caso histórico';
  }
  if (els.empresaCasoSub) {
    els.empresaCasoSub.textContent = [
      caso.estado, d['PLACA VEHICULO'], d['NOMBRE CONDUCTOR']
    ].filter(Boolean).join('  ·  ');
  }

  const cont = els.empresaCasoBody;
  if (cont) {
    cont.innerHTML = '';

    // El mapa del lugar, igual que en el visor de registros.
    const mapa = document.createElement('div');
    mapa.className = 'mapa-wrap';
    cont.appendChild(mapa);
    agregarMapaDetalle(mapa, d);

    // TODOS los campos, no una selección: la versión del conductor, la
    // hipótesis, la categorización y lo demás que antes se quedaba fuera.
    // Es la misma pieza que usa la administración, así que cuando se agregue
    // un campo nuevo aparece en las dos pantallas a la vez.
    construirCuerpoDetalle(cont, d);

    // Evidencia: primero la del vehículo asegurado, después cada tercero.
    agregarFotosDetalle(cont, 'Fotos y firmas del siniestro', rutasImagenesAsistencia(d));
    agregarDocsDetalle(cont, d);
    // Los acuerdos firmados: hoy la política de firma_cases no alcanza al rol
    // empresa, así que no llega ninguna fila y la sección no se dibuja. Queda
    // enganchado para que el día que se abra aparezca sin tocar nada.
    //
    // Al admin que está mirando esta pantalla SÍ le llegarían, y entonces vería
    // algo que la empresa no ve: la vista previa dejaría de ser fiel. Por eso
    // ahí se omiten a propósito.
    if (!state.empresaVistaAdmin) agregarAcuerdosDetalle(cont, caso.numero_caso);
    // El cruce con terceros va por KEY. Normalmente viene en la columna; en los
    // importados también está dentro de `datos`, así que se usa como respaldo.
    const clave = caso.key || (typeof getKey === 'function' ? getKey(d, 'KEY') : '');
    cargarTercerosDelDetalle(clave, cont);
  }

  if (els.empresaCasoModal) els.empresaCasoModal.classList.add('show');
}

function cerrarDetalleCasoEmpresa() {
  if (els.empresaCasoModal) els.empresaCasoModal.classList.remove('show');
}

/* ------------------------------------------------------------------ *
 *  Descarga del historial a Excel, normalizada
 * ------------------------------------------------------------------ */

/*
 * Un volcado de `datos` tal cual no se puede leer: 97 campos distintos entre
 * el histórico del AppSheet y la app, en desorden, con rutas de fotos y marcas
 * de tiempo, y la fecha en cinco formatos (7/18/2026, 2026-07-18…). Esta hoja
 * tiene SIEMPRE las mismas columnas, en el mismo orden, con los nombres de la
 * ficha. La fecha va como fecha de Excel (ordena y filtra) y todo lo demás
 * como texto: una cédula o un teléfono en número terminan en notación
 * científica, que es justo lo que destruyó los comparendos del Excel viejo.
 */

// Las secciones de la ficha, en el orden de una tabla: primero quién y qué
// vehículo, después el siniestro. Una sección nueva de la ficha va al final.
const EXCEL_ORDEN_SECCIONES = ['Vehículo', 'Conductor', 'Siniestro', 'Versiones y daños',
  'Afiliado', 'Gestión de la asistencia'];

// Campos que la ficha deja en "Otros datos" pero que en la hoja tienen sitio.
const EXCEL_CAMPOS_EXTRA = {
  'Siniestro': [['CIUDAD DEL SINIESTRO', 'Ciudad'], ['LUGAR DE IMPACTO', 'Lugar de impacto'],
                ['RUTA CIERRE', 'Ruta de cierre']],
  'Versiones y daños': [['OBSERVACIONES', 'Observaciones']]
};

// Fuera de su sección, "Nombre" o "Placa" no dicen de quién son.
const EXCEL_ENCABEZADOS = {
  'PLACA VEHICULO': 'PLACA',
  'NOMBRE CONDUCTOR': 'CONDUCTOR',
  'CEDULA DEL CONDUCTOR': 'CÉDULA DEL CONDUCTOR',
  'NUMERO DE CONTACTO': 'CONTACTO DEL CONDUCTOR',
  'CORREO AFILIADO': 'CORREO DEL AFILIADO',
  'CELULAR AFILIADO': 'CELULAR DEL AFILIADO'
};
const EXCEL_ENCABEZADOS_TERCERO = {
  'PLACA': 'PLACA DEL TERCERO',
  'TIPO DE VEHICULO': 'TIPO DE VEHÍCULO DEL TERCERO',
  'MARCA': 'MARCA DEL VEHÍCULO',
  'COLOR': 'COLOR DEL VEHÍCULO',
  'TERCERO TUVO DAÑOS': '¿EL TERCERO TUVO DAÑOS?',
  'DESCRIPCION DAÑOS TERCERO': 'DAÑOS DEL TERCERO',
  'VALOR DAÑOS TERCERO TIPO': '¿COTIZACIÓN O ESTIMADO?',
  'VALOR DAÑOS TERCERO': 'VALOR DE LOS DAÑOS DEL TERCERO ($)'
};

// La fecha y la hora salen normalizadas del caso; los campos crudos no se repiten.
const EXCEL_SIN_REPETIR = new Set(['FECHA DEL SINIESTRO', 'HORA DEL SINIESTRO']);

const MESES_LARGOS_EXCEL = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio',
  'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

/** Las columnas de la hoja: [encabezado, clave en `datos`]. */
function columnasExcelSiniestros() {
  const porTitulo = {};
  DETALLE_SECCIONES.forEach(s => { porTitulo[s.titulo] = s; });
  const titulos = EXCEL_ORDEN_SECCIONES.filter(t => porTitulo[t])
    .concat(DETALLE_SECCIONES.map(s => s.titulo).filter(t => !EXCEL_ORDEN_SECCIONES.includes(t)));
  const cols = [];
  const vistas = new Set();
  titulos.forEach(t => {
    porTitulo[t].campos.concat(EXCEL_CAMPOS_EXTRA[t] || []).forEach(([clave, etiqueta]) => {
      if (vistas.has(clave) || EXCEL_SIN_REPETIR.has(clave) || CAMPOS_CON_SECCION_PROPIA.has(clave)) return;
      vistas.add(clave);
      cols.push([EXCEL_ENCABEZADOS[clave] || etiqueta.toUpperCase(), clave]);
    });
  });
  return cols;
}

/** El valor como texto limpio: legible (fechas d/m/a, JSON) y sin espacios de más. */
function _textoExcel(clave, valor) {
  const v = valorLegible(clave, valor);
  return String(v == null ? '' : v)
    .replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ')
    .split('\n').map(l => l.trim()).join('\n').trim();
}

/** La KEY del caso (en los importados también viene dentro de `datos`). */
function _claveCasoExcel(c) {
  return c.key || (typeof getKey === 'function' ? getKey(c.datos || {}, 'KEY') : '');
}

/**
 * Número de serie de Excel para un día. Se calcula con UTC a propósito: pasar
 * el Date de JavaScript deja que la librería aplique la zona horaria, y con la
 * de Colombia en 1899 (-4:56) la fecha puede caer al día anterior.
 */
function _serialExcel(dt) {
  if (!dt) return '';
  return Math.round((Date.UTC(dt.getFullYear(), dt.getMonth(), dt.getDate()) -
    Date.UTC(1899, 11, 30)) / 86400000);
}

/** Arma una hoja: encabezados, filas, fechas con formato, anchos y autofiltro. */
function _hojaExcel(encabezados, filas, colFecha) {
  const ws = XLSX.utils.aoa_to_sheet([encabezados].concat(filas));
  if (colFecha >= 0) {
    for (let i = 0; i < filas.length; i++) {
      const celda = ws[XLSX.utils.encode_cell({ r: i + 1, c: colFecha })];
      if (celda && celda.t === 'n') celda.z = 'dd/mm/yyyy';
    }
  }
  ws['!cols'] = encabezados.map((h, c) => {
    const largo = filas.reduce((m, f) => Math.max(m,
      ...String(f[c] == null ? '' : f[c]).split('\n').map(l => l.length)), String(h).length);
    return { wch: Math.min(Math.max(largo + 2, 10), 60) };
  });
  ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 },
    e: { r: filas.length, c: encabezados.length - 1 } }) };
  return ws;
}

/** Los terceros de esos casos, por KEY y en tandas (la URL tiene un límite). */
async function _tercerosParaExcel(claves) {
  const porClave = {};
  const TANDA = 150;
  for (let i = 0; i < claves.length; i += TANDA) {
    const tanda = claves.slice(i, i + TANDA);
    let desde = 0;
    while (true) {
      const { data, error } = await db.from('registro_terceros').select('key, datos')
        .in('key', tanda).range(desde, desde + 999);
      if (error) throw error;
      (data || []).forEach(t => { (porClave[t.key] = porClave[t.key] || []).push(t.datos || {}); });
      if (!data || data.length < 1000) break;
      desde += 1000;
    }
  }
  return porClave;
}

/**
 * Descarga lo que se está viendo en el historial (con los filtros, los chips y
 * el buscador puestos) en un Excel con tres hojas: los siniestros, sus
 * terceros y qué filtros se aplicaron.
 */
async function descargarSiniestrosEmpresa() {
  // De lo más viejo a lo más nuevo (fecha, hora y n.º de caso); la hoja de
  // terceros sigue el mismo orden porque se arma recorriendo estos casos.
  const casos = ordenarViejoANuevo(_casosEmpresaFiltrados(), c => {
    const dia = claveDia(_fechaCaso(c));
    return dia ? `${dia} ${claveHora((c.datos || {})['HORA DEL SINIESTRO'])} ${c.numero_caso || ''}` : '';
  });
  if (!casos.length) { showStatus('No hay siniestros para descargar en lo que estás viendo.', 'error'); return; }

  showLoader(true);
  try {
    const cols = columnasExcelSiniestros();
    const fijas = ['N.º CASO', 'ESTADO', 'FECHA', 'HORA', 'AÑO', 'MES', 'DÍA DE LA SEMANA'];
    const filas = casos.map(c => {
      const d = c.datos || {};
      const dt = _fechaCaso(c);
      return [
        String(c.numero_caso || ''),
        (ESTADOS_CASO[c.estado] || {}).texto || String(c.estado || ''),
        _serialExcel(dt),
        _horaBonitaEmpresa(c),
        dt ? dt.getFullYear() : '',
        dt ? `${String(dt.getMonth() + 1).padStart(2, '0')} - ${MESES_LARGOS_EXCEL[dt.getMonth()]}` : '',
        dt ? _DIAS_SEMANA[dt.getDay()] : ''
      ].concat(cols.map(([, clave]) => _textoExcel(clave, d[clave])));
    });

    // Los terceros: si no se pueden traer (sin señal), la hoja de siniestros
    // sale igual y la de filtros dice que faltan.
    let porClave = null;
    try {
      porClave = await _tercerosParaExcel([...new Set(casos.map(_claveCasoExcel).filter(Boolean))]);
    } catch (_) { porClave = null; }

    const colsT = [['NOMBRE COMPLETO', 'NOMBRE DEL TERCERO'], ['TIPO DE TERCERO', 'TIPO DE TERCERO']]
      .concat(TERCERO_CAMPOS.map(([clave, etiqueta]) =>
        [clave, EXCEL_ENCABEZADOS_TERCERO[clave] || etiqueta.toUpperCase()]));
    const filasT = [];
    if (porClave) {
      casos.forEach(c => {
        const d = c.datos || {};
        (porClave[_claveCasoExcel(c)] || []).forEach(t => {
          // El valor de los daños va como NÚMERO (se puede sumar); lo demás, texto.
          filasT.push([String(c.numero_caso || ''), _serialExcel(_fechaCaso(c)),
            String(d['EMPRESA'] || '').trim(), String(d['PLACA VEHICULO'] || '').trim()]
            .concat(colsT.map(([clave]) => esClaveDePesos(clave)
              ? (Number(pesosADigitos(t[clave])) || '')
              : _textoExcel(clave, t[clave]))));
        });
      });
    }

    const filtro = (titulo, valor) => [titulo, valor || 'Todos'];
    const busqueda = ((els.buscarEmpresaCasos && els.buscarEmpresaCasos.value) || '').trim();
    const info = [
      ['Generado', formatDate(new Date())],
      ['Empresas', state.empresaVistaAdmin ? state.empresaVistaAdmin.join(', ')
        : ((state.perfil && state.perfil.empresas) || []).join(', ') || _nombreEmpresaActual()],
      filtro('Empresa', state.empresaFiltroEmpresa),
      filtro('Año', _valorFiltroEmpresa('filtroEmpresaAnio')),
      filtro('Mes', state.empresaFiltroMes ? MESES_LARGOS_EXCEL[Number(state.empresaFiltroMes) - 1] : ''),
      filtro('Gravedad', _valorFiltroEmpresa('filtroEmpresaGravedad')),
      filtro('Estado', _valorFiltroEmpresa('filtroEmpresaEstado')),
      ['Búsqueda', busqueda || '(ninguna)'],
      ['Siniestros', casos.length],
      ['Terceros', porClave ? filasT.length : 'No se pudieron traer (sin conexión): descarga de nuevo con señal']
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, _hojaExcel(fijas.concat(cols.map(([h]) => h)), filas, 2), 'SINIESTROS');
    const hojaT = _hojaExcel(
      ['N.º CASO', 'FECHA DEL SINIESTRO', 'EMPRESA', 'PLACA DEL VEHÍCULO'].concat(colsT.map(([, h]) => h)),
      filasT, 1);
    // La columna del valor de los daños, con formato de pesos ($ 1.500.000).
    const colValor = 4 + colsT.findIndex(([clave]) => esClaveDePesos(clave));
    if (colValor >= 4) {
      for (let i = 0; i < filasT.length; i++) {
        const celda = hojaT[XLSX.utils.encode_cell({ r: i + 1, c: colValor })];
        if (celda && celda.t === 'n') celda.z = '"$" #,##0';
      }
    }
    XLSX.utils.book_append_sheet(wb, hojaT, 'TERCEROS');
    const wsInfo = XLSX.utils.aoa_to_sheet([['FILTRO', 'VALOR']].concat(info));
    wsInfo['!cols'] = [{ wch: 14 }, { wch: 60 }];
    XLSX.utils.book_append_sheet(wb, wsInfo, 'FILTROS');

    const rotulo = String(state.empresaFiltroEmpresa || _nombreEmpresaActual() || 'EMPRESA')
      .replace(/\+\s*\d+\s*más/i, 'GRUPO').replace(/[^A-Za-z0-9ÑñÁÉÍÓÚáéíóú]+/g, '_')
      .replace(/^_+|_+$/g, '').toUpperCase();
    const hoy = new Date();
    const fecha = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
    XLSX.writeFile(wb, `SINIESTROS_${rotulo}_${fecha}.xlsx`);
    showStatus(porClave
      ? `${formatNumber(casos.length)} siniestro(s) y ${formatNumber(filasT.length)} tercero(s) descargados.`
      : `${formatNumber(casos.length)} siniestro(s) descargados. Los terceros no se pudieron traer: vuelve a descargar con señal.`,
      porClave ? 'ok' : 'error');
  } catch (error) {
    showStatus('No se pudo armar el Excel: ' + ((error && error.message) || error), 'error');
  } finally {
    showLoader(false);
  }
}
