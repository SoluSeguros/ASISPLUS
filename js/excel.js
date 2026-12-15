/**
 * excel.js
 * Exportación a Excel de la vista actual (parque, asistencias, terceros o
 * cualquiera de las vistas del cruce). No lee archivos: solo genera la
 * descarga a partir de lo que se está mostrando.
 */

/**
 * Clave de orden de una fila: fecha del siniestro (la del caso, o la que
 * copia el tercero en «FECHA SINIESTRO») y hora. '' = la fila no tiene fecha.
 */
function claveFechaFilaExcel(r) {
  const f = fechaKeyDeFila(r) || fechaKeyDeFila({ 'FECHA DEL SINIESTRO': r && r['FECHA SINIESTRO'] });
  return f ? `${f} ${claveHora(r['HORA DEL SINIESTRO'])}` : '';
}

/**
 * La misma clave para la hoja de APL, que escribe la fecha al revés que la
 * base: d/m/aaaa (ver anioMesAPL). Leída como el resto, octubre sería enero.
 */
function claveFechaFilaAPL(r) {
  const m = String((r && r['FECHA DEL SINIESTRO']) || '').trim()
    .match(/^(\d{1,2})[/\-](\d{1,2})[/\-](\d{4})/);
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : '';
}

/**
 * Las filas de lo más viejo a lo más nuevo (ver ordenarViejoANuevo). Una vista
 * sin fechas (el parque) sale en el mismo orden de la pantalla.
 */
function ordenarFilasExcel(rows, esAPL) {
  const clave = esAPL ? claveFechaFilaAPL : claveFechaFilaExcel;
  if (!(rows || []).some(r => clave(r))) return rows || [];
  return ordenarViejoANuevo(rows, clave);
}

/** Descarga la vista actual (respetando la búsqueda) como un archivo Excel. */
function descargarVistaActual() {
  const rows = ordenarFilasExcel(getFilteredRows(), state.currentView === 'apl');
  if (!rows.length) {
    showStatus('No hay datos para descargar en esta vista.', 'error');
    return;
  }

  const limpias = rows.map(filaParaExcel);

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(limpias);
  autoWidth(ws, limpias);
  const nombreHoja = getCurrentTitle().substring(0, 31).replace(/[\\/?*\[\]:]/g, ' ');
  XLSX.utils.book_append_sheet(wb, ws, nombreHoja || 'DATOS');

  const base = getCurrentTitle().replace(/[^a-zA-Z0-9]+/g, '_').toUpperCase();
  XLSX.writeFile(wb, `${base || 'DATOS'}.xlsx`);
  showStatus('Datos descargados a Excel correctamente.', 'ok');
}

/**
 * Descarga el INFORME COMPLETO del cruce en un Excel con varias hojas:
 * datos unidos, resumen por asistencia, asistencias sin terceros, terceros
 * sin asistencia y una hoja de control con los totales del proceso.
 */
function descargarInformeCruce() {
  if (!state.joinedRows.length) {
    showStatus('Primero realiza el cruce para generar el informe.', 'error');
    return;
  }

  const wb = XLSX.utils.book_new();

  appendSheet(wb, state.joinedRows, 'DATOS_UNIDOS');
  appendSheet(wb, state.resumenRows, 'RESUMEN_ASISTENCIAS');
  appendSheet(wb, state.asistenciaSinTerceros, 'ASISTENCIAS_SIN_TERCEROS');
  appendSheet(wb, state.tercerosHuerfanos, 'TERCEROS_SIN_ASISTENCIA');
  appendSheet(wb, [{
    ORIGEN: 'Base de datos (Supabase)',
    TABLA_ASISTENCIAS: 'registro_asistencias',
    TABLA_TERCEROS: 'registro_terceros',
    COLUMNA_RELACION: 'KEY',
    TOTAL_ASISTENCIAS: state.asistenciaRows.length,
    TOTAL_TERCEROS: state.tercerosRows.length,
    FILAS_RELACIONADAS: state.joinedRows.filter(r => r.ESTADO_RELACION === 'RELACIONADO').length,
    ASISTENCIAS_SIN_TERCEROS: state.asistenciaSinTerceros.length,
    TERCEROS_SIN_ASISTENCIA: state.tercerosHuerfanos.length,
    FECHA_PROCESO: new Date().toLocaleString('es-CO')
  }], 'CONTROL_PROCESO');

  XLSX.writeFile(wb, 'INFORME_CRUCE_ASISTENCIAS_TERCEROS.xlsx');
  showStatus('Informe completo descargado correctamente.', 'ok');
}

/**
 * Una fila lista para la hoja: sin las columnas ocultas (fotos, firmas,
 * croquis, KEY) y con las fechas en día/mes/año.
 *
 * Lo segundo importa tanto como lo primero: el histórico del AppSheet guardó
 * las fechas como mes/día/año, y una hoja de Excel con "7/18/2026" en una
 * columna de texto no se puede ni leer ni ordenar aquí.
 */
function filaParaExcel(fila) {
  const o = {};
  Object.keys(fila || {}).forEach(k => {
    if (!columnaVisible(k)) return;
    // Los valores en pesos van como número, para poder sumarlos en Excel.
    if (esClaveDePesos(k)) { const n = pesosANumero(fila[k]); o[k] = n === '' ? (fila[k] || '') : n; return; }
    o[k] = esClaveDeFecha(k) ? fechaDMADeCampo(k, fila[k]) : fila[k];
  });
  return o;
}

/** Agrega una hoja al libro (de lo más viejo a lo más nuevo) con ancho automático. */
function appendSheet(workbook, rows, sheetName) {
  const limpias = ordenarFilasExcel(rows).map(filaParaExcel);
  const ws = XLSX.utils.json_to_sheet(limpias.length ? limpias : [{ MENSAJE: 'Sin registros' }]);
  autoWidth(ws, limpias);
  XLSX.utils.book_append_sheet(workbook, ws, sheetName.substring(0, 31));
}

/** Calcula el ancho de cada columna según su contenido más largo. */
function autoWidth(ws, rows) {
  const columns = getAllColumns(rows);
  ws['!cols'] = columns.map(col => {
    const maxContent = rows.reduce((max, row) => {
      const value = String(row[col] || '');
      return Math.max(max, value.length);
    }, String(col).length);
    return { wch: Math.min(Math.max(maxContent + 2, 12), 55) };
  });
}
