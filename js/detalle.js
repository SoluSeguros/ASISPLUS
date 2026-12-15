/**
 * detalle.js
 * Detalle de una asistencia (al hacer clic en una fila del Registro de
 * Asistencias). Muestra todos los campos y, si hay coordenadas, un mapa del
 * lugar del siniestro (Google Maps embebido, sin API key).
 */

// Organización del detalle en secciones lógicas (orden pensado para leerse).
// Cada campo: [clave real en los datos, etiqueta amigable].
const DETALLE_SECCIONES = [
  {
    titulo: 'Siniestro',
    campos: [
      ['FECHA DEL SINIESTRO', 'Fecha'],
      ['HORA DEL SINIESTRO', 'Hora'],
      ['FECHA DE REPORTE', 'Fecha de reporte'],
      ['HORA DE REPORTE', 'Hora de reporte'],
      ['MES DEL REPORTE DEL SINIESTRO', 'Mes de reporte'],
      ['DIRECCION DEL LUGAR DEL SINIESTRO', 'Dirección del lugar'],
      ['RUTA', 'Ruta'],
      ['COORDENADAS ASISTENCIA', 'Coordenadas'],
      ['COORDENADAS DEL SINIESTRO', 'Coordenadas del siniestro'],
      ['HIPOTESIS', 'Hipótesis (causa probable)'],
      ['ATRIBUCION HIPOTESIS', 'Atribución de la hipótesis'],
      ['CODIGO HIPOTESIS', 'Código de hipótesis'],
      ['CATEGORIZACION DEL INCIDENTE', 'Categorización'],
      ['TIPO DE EVENTO', 'Tipo de evento'],
      ['TIPO DE EVENTO OTRO', 'Tipo de evento (otro)'],
      ['FACTOR DE RIESGO', 'Factor de riesgo'],
      ['GRAVEDAD DEL SINIESTRO', 'Gravedad'],
      ['SEVERIDAD DEL EVENTO', 'Severidad del evento'],
      ['LESIONADOS', 'Lesionados'],
      ['RESPONSABILIDAD DEL CONDUCTOR', 'Responsabilidad del conductor'],
      ['ESTADO DEL SINIESTRO', 'Estado del siniestro']
    ]
  },
  {
    titulo: 'Vehículo',
    campos: [
      ['EMPRESA', 'Empresa'],
      ['PLACA VEHICULO', 'Placa'],
      ['NUMERO INTERNO VEHICULO', 'N.º interno'],
      ['TIPO DE VEHICULO', 'Tipo de vehículo'],
      ['PROPIETARIO', 'Propietario'],
      ['ASEGURADORA', 'Aseguradora'],
      ['ORIGEN VEHICULO', 'Origen del vehículo'],
      ['VEHICULO POR REVISAR', '¿Vehículo por revisar?']
    ]
  },
  {
    titulo: 'Conductor',
    campos: [
      ['NOMBRE CONDUCTOR', 'Nombre'],
      ['CEDULA DEL CONDUCTOR', 'Cédula'],
      ['NUMERO DE CONTACTO', 'Número de contacto']
    ]
  },
  {
    titulo: 'Afiliado',
    campos: [
      ['AFILIADOS', 'Afiliado'],
      ['CORREO AFILIADO', 'Correo'],
      ['CELULAR AFILIADO', 'Celular']
    ]
  },
  {
    titulo: 'Versiones y daños',
    // Se dibuja distinto: a ancho completo y con el audio cuando la versión se
    // dictó en vez de escribirse. Ver `construirSeccionVersiones`.
    tipo: 'versiones',
    campos: [
      ['VERSION CONDUCTOR', 'Versión del conductor'],
      ['VERSION ASISTENTE', 'Versión del asistente'],
      ['DESCRIPCION DAÑOS EMPRESA', 'Descripción de daños']
    ]
  },
  {
    titulo: 'Gestión de la asistencia',
    campos: [
      ['REPORTADO POR', 'Reportado por'],
      ['USUARIO ASISTENCIA', 'Usuario asistencia'],
      ['USUARIO LOGISTICA', 'Usuario logística'],
      ['NOMBRE ASISTENTE EN SITIO', 'Asistente en sitio'],
      ['RESPONSABLE SV', 'Responsable Seguridad Vial'],
      ['ASISTENCIA TELEFONICA', '¿Asistencia telefónica?'],
      ['FECHA Y HORA DE LLEGADA', 'Llegada al sitio (check-in)'],
      ['HORA DE ATENCION', 'Hora de atención'],
      ['HORA FIN ATENCION', 'Fin de atención'],
      ['HORA Y FECHA DE ACCION USUARIO', 'Fecha/hora de acción']
    ]
  }
];

// Campos de un tercero a mostrar en el detalle (orden legible). El primero
// (NOMBRE COMPLETO) se usa como título de la tarjeta.
const TERCERO_CAMPOS = [
  ['TIPO DE DOCUMENTO', 'Tipo de documento'],
  ['NUMERO DOCUMENTO', 'N.º de documento'],
  ['DE DONDE ES EL DOCUMENTO', 'Expedido en'],
  ['NUMERO CEULAR CONTACTO', 'Celular'],
  ['NUMERO CONTACTO 2', 'Otro contacto'],
  ['CORREO', 'Correo'],
  ['PLACA', 'Placa'],
  ['MARCA', 'Marca'],
  ['COLOR', 'Color'],
  ['TIPO DE VEHICULO', 'Tipo de vehículo'],
  ['CUENTA CON ASEGURDADORA', '¿Cuenta con aseguradora?'],
  ['NOMBRE ASEGURADORA', 'Aseguradora'],
  ['SOAT', 'SOAT'],
  ['RTM', 'RTM'],
  ['POLIZAS', 'Pólizas'],
  ['TIENE ALGUN TIPO DE LESION', '¿Tiene lesión?'],
  ['TIPO DE LESION', 'Tipo de lesión'],
  // Daños del tercero (obligatorios desde v2.41.0). El «daño a bien» es el
  // de las propiedades, que ya existía.
  ['TERCERO TUVO DAÑOS', '¿Tuvo daños?'],
  ['PARTES AFECTADAS TERCERO', 'Partes afectadas'],
  ['GRAVEDAD DAÑOS TERCERO', 'Gravedad del daño'],
  ['VEHICULO TERCERO QUEDO', '¿Cómo quedó el vehículo?'],
  ['DESCRIPCION DAÑOS TERCERO', 'Descripción de los daños'],
  ['DESCRIPCION DEL DAÑO A BIEN', 'Daño al bien'],
  // Valor de esos daños (v2.42.0): de una cotización o estimado.
  ['VALOR DAÑOS TERCERO TIPO', '¿Cotización o estimado?'],
  ['VALOR DAÑOS TERCERO', 'Valor de los daños'],
  ['COTIZACION DAÑOS TERCERO POR', 'Cotizado por'],
  ['DESEA CONCILIAR EN SITIO', '¿Desea conciliar en sitio?'],
  ['TIPO DE CONCILIACION', 'Tipo de conciliación'],
  ['CONDICION TERCERO', 'Condición'],
  ['TERCERO ES MENOR', '¿Es menor de edad?'],
  ['REPRESENTANTE NOMBRE', 'Representante'],
  ['REPRESENTANTE DOCUMENTO', 'Documento del representante'],
  ['REPRESENTANTE PARENTESCO', 'Parentesco'],
  ['ASISTENTE', 'Asistente'],
  ['HORA Y FECHA  ASISTENTE', 'Fecha/hora del asistente']
];

/** Construye una sección del detalle con su título y una grilla de campos. */
// Campos que tienen su propia sección más abajo, así que no deben salir además
// como texto en las grillas.
const CAMPOS_CON_SECCION_PROPIA = new Set([
  'DOCUMENTOS RUTA',
  // Son rutas de archivo: se oyen en la sección de versiones, no se leen.
  'VERSION CONDUCTOR AUDIO',
  'VERSION ASISTENTE AUDIO'
]);

/**
 * Cómo se muestra el valor de un campo.
 *
 * Unos cuantos se guardan en el formato que le sirve a la máquina y no a quien
 * lee: marcas de tiempo en milisegundos (`1790118425127`) y objetos JSON
 * (`{"IPAT": false, …}`). Se traducen aquí, que es el único sitio por donde
 * pasan todos los campos del detalle.
 */
function valorLegible(clave, valor) {
  const s = String(valor == null ? '' : valor).trim();
  if (!s) return s;

  // Marca de tiempo en milisegundos: LLEGADA TS, FIN ATENCION TS.
  if (/^\d{13}$/.test(s)) {
    const f = formatTimestamp(Number(s));
    if (f && f !== s) return f;
  }

  // Las fechas, siempre día/mes/año. Este es el único sitio por donde pasan
  // TODOS los campos del detalle —el de la administración y el del portal de
  // la empresa, que comparten la pieza—, así que basta con hacerlo aquí.
  if (esClaveDeFecha(clave)) return fechaDMADeCampo(clave, s);

  // Los valores en pesos se guardan como dígitos; aquí se leen "$ 1.500.000".
  if (esClaveDePesos(clave)) return pesosLegibles(s) || s;

  if (s[0] === '{' || s[0] === '[') {
    try {
      const o = JSON.parse(s);
      if (Array.isArray(o)) {
        return o.length === 1 ? '1 elemento' : `${o.length} elementos`;
      }
      const claves = Object.keys(o);
      if (!claves.length) return 'Ninguno';
      // Casillas marcadas (NOTIF DOCS): se nombran solo las que están en sí.
      if (claves.every(k => typeof o[k] === 'boolean')) {
        const si = claves.filter(k => o[k]);
        return si.length ? si.join(', ') : 'Ninguno';
      }
      return claves.join(', ');
    } catch (_) { /* no era JSON válido: se deja tal cual */ }
  }
  return s;
}

function construirSeccionDetalle(titulo, items) {
  const sec = document.createElement('div');
  sec.className = 'detalle-seccion';
  const h = document.createElement('h4');
  h.className = 'detalle-seccion-tit';
  h.textContent = titulo;
  sec.appendChild(h);

  const grid = document.createElement('div');
  grid.className = 'detalle-grid';
  items.forEach(x => {
    const item = document.createElement('div');
    item.className = 'detalle-item';
    const lab = document.createElement('div');
    lab.className = 'detalle-lab';
    lab.textContent = x.label;
    const v = document.createElement('div');
    v.className = 'detalle-val';
    v.textContent = valorLegible(x.key || x.label, x.val);
    item.appendChild(lab);
    item.appendChild(v);
    grid.appendChild(item);
  });
  sec.appendChild(grid);
  return sec;
}

/** Añade una grilla de campos (label/valor) a un contenedor. */
function agregarGrid(cont, items) {
  const grid = document.createElement('div');
  grid.className = 'detalle-grid';
  items.forEach(x => {
    const item = document.createElement('div');
    item.className = 'detalle-item';
    const lab = document.createElement('div');
    lab.className = 'detalle-lab';
    lab.textContent = x.label;
    const v = document.createElement('div');
    v.className = 'detalle-val';
    v.textContent = valorLegible(x.key || x.label, x.val);
    item.appendChild(lab);
    item.appendChild(v);
    grid.appendChild(item);
  });
  cont.appendChild(grid);
}

/* ------------------------------------------------------------------ *
 *  Imágenes del registro
 *
 *  `datos` sólo guarda la RUTA de cada archivo; la imagen vive en el bucket
 *  privado y hay que pedir una URL firmada para verla. Las columnas con esas
 *  rutas están ocultas en las grillas de texto (COLUMNAS_OCULTAS en ui.js),
 *  porque un nombre de archivo suelto no le sirve a nadie: aquí se dibujan
 *  como lo que son.
 * ------------------------------------------------------------------ */

const ES_IMAGEN = /\.(png|jpe?g)$/i;

/**
 * Nombre legible de una imagen. Los archivos importados llevan el campo en el
 * propio nombre (`<key>.FOTO 3.230604.jpg`); los que sube la app, no.
 */
function etiquetaRutaFoto(ruta) {
  const base = String(ruta || '').split('/').pop();
  const partes = base.split('.');
  if (partes.length >= 4) return partes[1];              // <key>.<CAMPO>.<hhmmss>.<ext>
  const sinExt = partes.slice(0, -1).join('.');
  if (/^[A-Z_]+$/.test(sinExt)) return sinExt.replace(/_/g, ' ');   // FIRMA_CONDUCTOR.png
  return 'Foto';
}

/** Rutas de imagen del siniestro: primero lo que fotografió el asistente. */
function rutasImagenesAsistencia(d) {
  const rutas = (typeof rutasFotosCaso === 'function') ? rutasFotosCaso({ datos: d }) : [];
  ['CROQUIS DEL ACCIDENTE', 'FIRMA CONDUCTOR', 'FIRMA ASISTENTE EN SITIO'].forEach(c => {
    const r = d[c];
    if (typeof r === 'string' && ES_IMAGEN.test(r) && !rutas.includes(r)) rutas.push(r);
  });
  return rutas;
}

/**
 * Añade una sección con las imágenes. La sección se engancha de una vez (para
 * que no se cuele detrás de lo que venga después) y se rellena cuando llegan
 * las URLs firmadas, que se piden todas en paralelo.
 */
async function agregarFotosDetalle(cont, titulo, rutas) {
  if (!cont || !rutas || !rutas.length) return;

  const sec = document.createElement('div');
  sec.className = 'detalle-seccion';
  const h = document.createElement('h4');
  h.className = 'detalle-seccion-tit';
  h.textContent = `${titulo} (${rutas.length})`;
  sec.appendChild(h);
  const grid = document.createElement('div');
  grid.className = 'detalle-fotos';
  grid.innerHTML = '<div class="tercero-estado">Cargando imágenes…</div>';
  sec.appendChild(grid);
  cont.appendChild(sec);

  const urls = await Promise.all(rutas.map(async ruta => {
    try {
      const { data } = await db.storage.from(BUCKET_FOTOS).createSignedUrl(ruta, 3600);
      return (data && data.signedUrl) || '';
    } catch (_) { return ''; }        // un archivo que falte no tumba el resto
  }));

  grid.innerHTML = '';
  let vistas = 0;
  urls.forEach((url, i) => {
    if (!url) return;
    vistas++;
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener';
    a.className = 'detalle-foto';
    const etiqueta = etiquetaRutaFoto(rutas[i]);
    a.title = etiqueta;
    const img = document.createElement('img');
    img.src = url;
    img.loading = 'lazy';
    img.alt = etiqueta;
    a.appendChild(img);
    const cap = document.createElement('span');
    cap.textContent = etiqueta;
    a.appendChild(cap);
    grid.appendChild(a);
  });

  if (!vistas) {
    grid.innerHTML = '<div class="tercero-estado">Las imágenes de este registro no están disponibles.</div>';
  }
  h.textContent = `${titulo} (${vistas})`;
}

/* ------------------------------------------------------------------ *
 *  Qué es cada documento adjunto
 *
 *  Sólo se guarda {ruta, nombre}, así que todo lo que se puede decir del
 *  documento sale de ahí. Es poco, pero es más que el nombre del archivo
 *  suelto: qué clase de documento es (del nombre), de qué tipo de archivo
 *  (de la extensión) y cuándo se subió (del sello que la app le pone
 *  delante a la ruta: "1790358905748_Declaracion.pdf").
 * ------------------------------------------------------------------ */

// Palabras que identifican un documento del expediente. La lista es lo que se
// ve en la práctica; lo que no reconoce se queda sin etiqueta, que es mejor que
// inventarle una.
const DOC_CLASES = [
  // El PDF del formulario de Equidad se descarga como SINIESTRO_<placa>_<fecha>.
  [/EQUIDAD|^SINIESTRO_/, 'Declaración Equidad'],
  [/DESISTIMIENTO/, 'Desistimiento'],
  [/CONCILIACION|ACUERDO/, 'Acuerdo de conciliación'],
  [/CONTRATO|TRANSACCION/, 'Contrato'],
  [/PAZ ?Y ?SALVO/, 'Paz y salvo'],
  [/DECLARACION|VERSION/, 'Declaración'],
  [/IPAT/, 'IPAT (informe policial)'],
  [/FURIPS/, 'FURIPS'],
  [/HISTORIA ?CLINICA|EPICRISIS/, 'Historia clínica'],
  [/INCAPACIDAD/, 'Incapacidad'],
  [/COMPARENDO/, 'Comparendo'],
  [/SOAT/, 'SOAT'],
  [/TECNOMEC|TECNICOMEC|RTM/, 'Tecnomecánica'],
  [/POLIZA/, 'Póliza'],
  [/LICENCIA/, 'Licencia de conducción'],
  [/TARJETA ?DE ?PROPIEDAD|MATRICULA/, 'Tarjeta de propiedad'],
  [/CEDULA|DOCUMENTO ?DE ?IDENTIDAD/, 'Documento de identidad'],
  [/FACTURA|COTIZACION|PRESUPUESTO/, 'Factura o cotización'],
  [/RECIBO|CONSIGNACION|TRANSFERENCIA/, 'Soporte de pago'],
  [/PERITAJE|AVALUO/, 'Peritaje'],
  [/CROQUIS/, 'Croquis'],
  [/TECNIC[OA]/, 'Informe técnico']
];

/** Qué clase de documento es, deducida del nombre del archivo. */
function claseDocumento(nombre) {
  // En mayúsculas aquí mismo: hay dos normalizarBusqueda (buscar.js las deja
  // en mayúsculas y casos.js, que carga después y es la que queda, en
  // minúsculas), y con minúsculas ninguna de estas reglas reconocía nada.
  const n = ((typeof normalizarBusqueda === 'function')
    ? String(normalizarBusqueda(nombre))
    : String(nombre || '')).toUpperCase();
  for (const [re, etiqueta] of DOC_CLASES) if (re.test(n)) return etiqueta;
  return '';
}

/** Icono y tipo de archivo, por la extensión. */
function tipoArchivo(nombre) {
  const ext = String(nombre || '').split('.').pop().toLowerCase();
  if (ext === 'pdf') return { icono: '📄', tipo: 'PDF' };
  if (/^(png|jpe?g|gif|webp|heic)$/.test(ext)) return { icono: '🖼️', tipo: 'Imagen' };
  if (/^(doc|docx)$/.test(ext)) return { icono: '📝', tipo: 'Word' };
  if (/^(xls|xlsx|csv)$/.test(ext)) return { icono: '📊', tipo: 'Hoja de cálculo' };
  if (/^(mp3|m4a|wav|ogg|webm)$/.test(ext)) return { icono: '🔊', tipo: 'Audio' };
  return { icono: '📎', tipo: ext ? ext.toUpperCase() : 'Archivo' };
}

/**
 * Cuándo se subió. La app antepone el epoch en milisegundos al nombre del
 * archivo ("1790358905748_Declaracion.pdf"), así que la fecha está ahí aunque
 * nunca se haya guardado como dato.
 */
function fechaSubidaDoc(ruta) {
  const base = String(ruta || '').split('/').pop();
  const m = base.match(/^(\d{13})_/);
  if (!m) return '';
  const f = (typeof formatTimestamp === 'function') ? formatTimestamp(Number(m[1])) : '';
  return (f && f !== m[1]) ? f : '';
}

/**
 * Documentos adjuntos del caso (IPAT, declaraciones, desistimientos…). Se
 * guardan en `datos['DOCUMENTOS RUTA']` como [{ruta, nombre}] y viven en un
 * bucket privado, así que cada uno necesita su URL firmada.
 *
 * Antes salían como un JSON crudo dentro de la grilla de texto; luego como un
 * enlace con el nombre del archivo, que tampoco dice qué es.
 */
async function agregarDocsDetalle(cont, d) {
  if (!cont) return;
  let items = d['DOCUMENTOS RUTA'];
  if (typeof items === 'string') {
    try { items = JSON.parse(items); } catch (_) { return; }
  }
  if (!Array.isArray(items) || !items.length) return;

  const sec = document.createElement('div');
  sec.className = 'detalle-seccion';
  const h = document.createElement('h4');
  h.className = 'detalle-seccion-tit';
  h.textContent = `Documentos del caso (${items.length})`;
  sec.appendChild(h);
  const lista = document.createElement('div');
  lista.className = 'detalle-docs';
  lista.innerHTML = '<div class="tercero-estado">Cargando documentos…</div>';
  sec.appendChild(lista);
  cont.appendChild(sec);

  const urls = await Promise.all(items.map(async it => {
    if (!it || !it.ruta) return '';
    try {
      const { data } = await db.storage.from(BUCKET_DOCS).createSignedUrl(it.ruta, 3600);
      return (data && data.signedUrl) || '';
    } catch (_) { return ''; }
  }));

  lista.innerHTML = '';
  items.forEach((it, i) => {
    const nombre = (it && (it.nombre || String(it.ruta || '').split('/').pop())) || 'Documento';
    const { icono, tipo } = tipoArchivo(nombre);
    const clase = (it && it.tipo === 'EQUIDAD') ? 'Declaración Equidad' : claseDocumento(nombre);
    const subido = fechaSubidaDoc(it && it.ruta);
    // Quién lo generó: hoy solo lo trae el PDF de Equidad.
    const por = (it && typeof it.por === 'string') ? it.por.trim() : '';

    const a = document.createElement('a');
    a.className = 'detalle-doc';

    const cab = document.createElement('div');
    cab.className = 'detalle-doc-tit';
    // Qué es el documento manda sobre cómo se llama el archivo.
    cab.textContent = `${icono} ${clase || nombre}`;
    a.appendChild(cab);

    const pie = document.createElement('div');
    pie.className = 'detalle-doc-meta';
    const partes = [];
    if (clase) partes.push(nombre);          // el archivo, cuando ya se dijo qué es
    partes.push(tipo);
    if (subido) partes.push(`subido el ${subido}`);
    if (por) partes.push(`por ${por}`);
    pie.textContent = partes.join('  ·  ');
    a.appendChild(pie);

    if (urls[i]) {
      a.href = urls[i];
      a.target = '_blank';
      a.rel = 'noopener';
    } else {
      a.classList.add('no-disponible');
      a.title = 'Este archivo no está disponible.';
    }
    lista.appendChild(a);
  });
}

/**
 * Acuerdos firmados del caso: los contratos del módulo /contratos/ que nacieron
 * de este siniestro (`form_data.casoOrigen`).
 *
 * Es lo que cierra un caso de verdad —quién acordó qué, por cuánto y si ya
 * firmó—, y hasta ahora sólo se veía dentro del flujo de cierre, tercero por
 * tercero. En el detalle no había ni rastro: aparecía el PDF del desistimiento
 * entre los adjuntos, sin decir de qué acuerdo salía.
 *
 * Se reutiliza tal cual la tarjeta de cierre.js para que las dos pantallas
 * digan lo mismo. El rol "empresa" no alcanza `firma_cases` por RLS: entonces
 * no llega ninguna fila y la sección sencillamente no se dibuja.
 */
async function agregarAcuerdosDetalle(cont, numeroCaso) {
  if (!cont || !numeroCaso) return;
  if (typeof fetchContratosCaso !== 'function' || typeof itemContratoGenerado !== 'function') return;

  const filas = await fetchContratosCaso(numeroCaso);
  if (!filas || !filas.length) return;   // null = sin permiso; [] = no hay

  const sec = document.createElement('div');
  sec.className = 'detalle-seccion';
  const h = document.createElement('h4');
  h.className = 'detalle-seccion-tit';
  h.textContent = `Acuerdos firmados (${filas.length})`;
  sec.appendChild(h);
  const lista = document.createElement('div');
  lista.className = 'detalle-acuerdos';
  filas.forEach(row => {
    try { lista.appendChild(itemContratoGenerado(row)); } catch (_) { /* uno malo no tumba el resto */ }
  });
  sec.appendChild(lista);
  cont.appendChild(sec);
}

/* ------------------------------------------------------------------ *
 *  Versiones del conductor y del asistente
 *
 *  Es lo que más se lee de un caso: de ahí que vaya a ancho completo y no
 *  espachurrado en una columna de la grilla.
 *
 *  Y es lo único que puede venir GRABADO. El asistente elige entre escribir la
 *  versión o dictarla (audio.js), y la dictada se guardaba en
 *  `VERSION CONDUCTOR AUDIO` como una ruta: aquí salía el nombre del archivo y
 *  nadie podía oírlo. Un caso dictado se veía, sencillamente, sin versión.
 * ------------------------------------------------------------------ */

// audio.js lo declara y se carga antes; el literal es para quien cargue este
// archivo suelto (las pruebas).
const BUCKET_VERSION_AUDIO = (typeof BUCKET_AUDIO === 'string') ? BUCKET_AUDIO : 'versiones-audio';

/** Ruta del audio de una versión, si se dictó. La convención la fija audio.js. */
function rutaAudioVersion(d, clave) {
  const r = d[clave + ' AUDIO'];
  return (typeof r === 'string' && r.trim()) ? r.trim() : '';
}

/** Pide las URLs firmadas y engancha cada grabación a su reproductor. */
async function cargarAudiosVersion(pendientes) {
  await Promise.all(pendientes.map(async p => {
    let url = '';
    try {
      const { data } = await db.storage.from(BUCKET_VERSION_AUDIO).createSignedUrl(p.ruta, 3600);
      url = (data && data.signedUrl) || '';
    } catch (_) { /* un archivo que falte no tumba el resto */ }
    if (url) {
      p.audio.src = url;
      p.audio.classList.remove('hidden');
      p.aviso.remove();
    } else {
      p.aviso.textContent = 'La grabación no está disponible.';
      p.aviso.classList.add('no-disponible');
    }
  }));
}

/**
 * Sección "Versiones y daños". Un campo entra si tiene texto O grabación: con
 * el filtro normal, una versión solo dictada no aparecería.
 */
function construirSeccionVersiones(seccion, d) {
  const items = seccion.campos
    .map(([key, label]) => ({ key, label, val: d[key], ruta: rutaAudioVersion(d, key) }))
    .filter(x => (x.val != null && String(x.val).trim() !== '') || x.ruta);
  if (!items.length) return null;

  const sec = document.createElement('div');
  sec.className = 'detalle-seccion';
  const h = document.createElement('h4');
  h.className = 'detalle-seccion-tit';
  h.textContent = seccion.titulo;
  sec.appendChild(h);

  const lista = document.createElement('div');
  lista.className = 'detalle-versiones';
  const pendientes = [];

  items.forEach(x => {
    const card = document.createElement('div');
    card.className = 'detalle-version';

    const tit = document.createElement('div');
    tit.className = 'detalle-version-tit';
    tit.textContent = x.label;
    const texto = String(x.val == null ? '' : x.val).trim();
    if (x.ruta) {
      const chip = document.createElement('span');
      chip.className = 'detalle-version-chip';
      chip.textContent = texto ? '🔊 Escrita y grabada' : '🔊 Grabada';
      tit.appendChild(chip);
    }
    card.appendChild(tit);

    if (texto) {
      const p = document.createElement('div');
      p.className = 'detalle-version-txt';
      p.textContent = texto;
      card.appendChild(p);
    }

    if (x.ruta) {
      const audio = document.createElement('audio');
      audio.controls = true;
      audio.preload = 'none';        // no descargar 45 grabaciones al abrir
      audio.className = 'detalle-audio hidden';
      const aviso = document.createElement('div');
      aviso.className = 'detalle-version-aviso';
      aviso.textContent = 'Cargando la grabación…';
      card.appendChild(audio);
      card.appendChild(aviso);
      pendientes.push({ ruta: x.ruta, audio, aviso });
    }

    lista.appendChild(card);
  });

  sec.appendChild(lista);
  // La sección ya está armada: las grabaciones entran cuando lleguen sus URLs.
  // Si eso falla, se queda el aviso; nunca debe tumbar el resto del detalle.
  if (pendientes.length) cargarAudiosVersion(pendientes).catch(() => {});
  return sec;
}

/** ¿Tiene valor y es una columna visible? */
function campoConValor(obj, key) {
  const val = obj[key];
  return val !== undefined && val !== null && String(val).trim() !== '' && columnaVisible(key);
}

/** Construye la tarjeta de un tercero involucrado (clic para ficha completa). */
function construirTerceroCard(tercero, idx) {
  const card = document.createElement('div');
  card.className = 'tercero-card';

  const nombre = String(tercero['NOMBRE COMPLETO'] || '').trim() || `Tercero ${idx + 1}`;
  const tipo = String(tercero['TIPO DE TERCERO'] || '').trim();
  const badge = tipo ? `<span class="tercero-tipo-badge">${escBandeja(etiquetaTipoTercero(tipo))}</span>` : '';
  const cab = document.createElement('div');
  cab.className = 'tercero-card-tit';
  // Escapa el nombre (viene de datos del usuario) para no romper el marcado ni inyectar HTML.
  cab.innerHTML = `<span>${idx + 1}. ${escBandeja(nombre)} ${badge}</span><span class="tercero-toggle">Ver ficha completa ▾</span>`;
  card.appendChild(cab);

  // Campos principales (resumen).
  const principales = TERCERO_CAMPOS
    .filter(([key]) => campoConValor(tercero, key))
    .map(([key, label]) => ({ label, val: tercero[key], key }));
  agregarGrid(card, principales);

  // Ficha completa: todos los demás campos con valor (oculta hasta hacer clic).
  // Excluye de la ficha completa lo que ya se muestra arriba (nombre en el
  // título y tipo en el badge), para no repetirlo.
  const yaMostrados = new Set(principales.map(x => x.key).concat(['NOMBRE COMPLETO', 'TIPO DE TERCERO']));
  const resto = Object.keys(tercero)
    .filter(k => !yaMostrados.has(k) && campoConValor(tercero, k))
    .map(k => ({ label: k, val: tercero[k] }));

  const full = document.createElement('div');
  full.className = 'tercero-full hidden';
  if (resto.length) {
    agregarGrid(full, resto);
  } else {
    const p = document.createElement('div');
    p.className = 'tercero-estado';
    p.textContent = 'No hay más datos registrados para este tercero.';
    full.appendChild(p);
  }
  card.appendChild(full);

  // La evidencia del tercero (cédula, licencia, matrícula, daños) la engancha
  // agregarEvidenciaTerceroCard desde terceros.js, que es quien tiene las
  // etiquetas legibles de cada columna. No se duplica aquí.

  const toggle = cab.querySelector('.tercero-toggle');
  cab.style.cursor = 'pointer';
  cab.addEventListener('click', () => {
    const oculto = full.classList.toggle('hidden');
    toggle.textContent = oculto ? 'Ver ficha completa ▾' : 'Ocultar ficha ▴';
  });

  return card;
}

/**
 * Carga desde Supabase los terceros relacionados con la asistencia (misma KEY)
 * y los añade al contenedor del detalle. Se ejecuta después de pintar el resto.
 */
async function cargarTercerosDelDetalle(key, cont) {
  const sec = document.createElement('div');
  sec.className = 'detalle-seccion';
  const h = document.createElement('h4');
  h.className = 'detalle-seccion-tit';
  h.textContent = 'Terceros involucrados';
  sec.appendChild(h);
  const estado = document.createElement('div');
  estado.className = 'tercero-estado';
  estado.textContent = 'Buscando terceros relacionados…';
  sec.appendChild(estado);
  cont.appendChild(sec);

  if (!key) {
    estado.textContent = 'Esta asistencia no tiene KEY para cruzar con terceros.';
    return;
  }

  try {
    const { data, error } = await db
      .from('registro_terceros')
      .select('datos')
      .eq('key', key);
    if (error) throw error;

    const terceros = (data || []).map(r => r.datos);
    if (!terceros.length) {
      h.textContent = 'Terceros involucrados (0)';
      estado.textContent = 'No se encontraron terceros relacionados con esta asistencia.';
      return;
    }

    h.textContent = `Terceros involucrados (${terceros.length})`;
    estado.remove();
    terceros.forEach((t, i) => {
      const card = construirTerceroCard(t, i);
      sec.appendChild(card);
      agregarEvidenciaTerceroCard(card, t);
    });
  } catch (e) {
    estado.textContent = 'No se pudieron cargar los terceros: ' + (e.message || e);
  }
}

/** Extrae {lat, lng} de un texto tipo "6.165469, -75.616498". */
function parseCoords(texto) {
  const m = String(texto || '').match(/(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})/);
  if (!m) return null;
  return { lat: m[1], lng: m[2] };
}

/** Abre el detalle de una asistencia (fila = objeto de datos). */
/**
 * Mapa del lugar del siniestro dentro de `wrap` (Google Maps embebido, sin API
 * key). Si no hay coordenadas lo dice, en vez de dejar un hueco.
 */
function agregarMapaDetalle(wrap, d) {
  if (!wrap) return;
  const coords = parseCoords(d['COORDENADAS ASISTENCIA']) || parseCoords(d['COORDENADAS DEL SINIESTRO']);
  wrap.innerHTML = '';
  if (coords) {
    const iframe = document.createElement('iframe');
    iframe.src = `https://maps.google.com/maps?q=${coords.lat},${coords.lng}&z=16&hl=es&output=embed`;
    iframe.loading = 'lazy';
    iframe.referrerPolicy = 'no-referrer-when-downgrade';
    wrap.appendChild(iframe);

    const link = document.createElement('a');
    link.href = `https://www.google.com/maps?q=${coords.lat},${coords.lng}`;
    link.target = '_blank';
    link.rel = 'noopener';
    link.className = 'mapa-link';
    link.textContent = `📍 Abrir en Google Maps  (${coords.lat}, ${coords.lng})`;
    wrap.appendChild(link);
  } else {
    wrap.innerHTML = '<div class="mapa-sin">📍 Sin coordenadas registradas para mostrar el mapa.</div>';
  }
}

/**
 * Pinta en `cont` TODOS los campos del registro, agrupados en secciones, y los
 * que no encajan en ninguna bajo "Otros datos".
 *
 * La usan el visor de registros y el portal de empresa: la empresa debe ver lo
 * mismo que la administración, y con una sola pieza no hay forma de que una
 * pantalla se quede atrás cuando se agregue un campo nuevo.
 */
function construirCuerpoDetalle(cont, d) {
  if (!cont) return;

  const tieneValor = k => {
    const val = d[k];
    return val !== undefined && val !== null && String(val).trim() !== ''
      && columnaVisible(k) && !CAMPOS_CON_SECCION_PROPIA.has(k);
  };
  const mostrados = new Set();

  DETALLE_SECCIONES.forEach(sec => {
    // Las versiones se dibujan aparte (ancho completo y con audio), pero en su
    // sitio: mover la sección al final la escondería bajo las fotos.
    if (sec.tipo === 'versiones') {
      sec.campos.forEach(([key]) => mostrados.add(key));
      const el = construirSeccionVersiones(sec, d);
      if (el) cont.appendChild(el);
      return;
    }
    const items = sec.campos
      .filter(([key]) => tieneValor(key))
      .map(([key, label]) => ({ label, val: d[key], key }));
    if (!items.length) return;
    items.forEach(x => mostrados.add(x.key));
    cont.appendChild(construirSeccionDetalle(sec.titulo, items));
  });

  // Cualquier campo restante (no clasificado) va en "Otros datos".
  const otros = Object.keys(d)
    .filter(k => !mostrados.has(k) && k !== 'TERCEROS' && tieneValor(k))
    .map(k => ({ label: k, val: d[k], key: k }));
  if (otros.length) cont.appendChild(construirSeccionDetalle('Otros datos', otros));
}

/** Abre el detalle de una asistencia desde el Registro de Asistencias. */
function abrirDetalleAsistencia(row) {
  const d = row || {};
  // Lo adjunta vistas-bd.js (no está dentro de `datos`): sirve para titular el
  // detalle y para cruzar los acuerdos firmados.
  const numeroCaso = d._numeroCaso || '';

  els.detalleAsisTitulo.textContent = [
    numeroCaso ? `Caso N.º ${numeroCaso}` : '',
    d['EMPRESA'] || 'Asistencia', d['PLACA VEHICULO'] || ''
  ].filter(Boolean).join('  ·  ');
  els.detalleAsisSub.textContent = [
    fechaDMADeCampo('FECHA DEL SINIESTRO', d['FECHA DEL SINIESTRO']),
    d['HORA DEL SINIESTRO'], d['NOMBRE CONDUCTOR']
  ].filter(Boolean).join('  ·  ');

  agregarMapaDetalle(els.detalleAsisMapaWrap, d);

  const cont = els.detalleAsisCampos;
  cont.innerHTML = '';
  construirCuerpoDetalle(cont, d);

  // Fotos y firmas del siniestro: antes que los terceros, porque primero va lo
  // del vehículo asegurado.
  agregarFotosDetalle(cont, 'Fotos y firmas del siniestro', rutasImagenesAsistencia(d));
  agregarDocsDetalle(cont, d);
  agregarAcuerdosDetalle(cont, numeroCaso);

  els.detalleAsisModal.classList.add('show');

  // Terceros relacionados (cruce por KEY, desde Supabase).
  cargarTercerosDelDetalle(getKey(d, 'KEY'), cont);
}

/** Cierra el detalle y libera el mapa. */
function cerrarDetalleAsistencia() {
  els.detalleAsisModal.classList.remove('show');
  els.detalleAsisMapaWrap.innerHTML = '';
}
