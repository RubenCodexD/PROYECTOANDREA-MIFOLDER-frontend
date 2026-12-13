/* Mi Folder · Motor de documentos Word y Excel del personal de Kardex.
   Todo corre en el navegador: los datos de los estudiantes no se envían a ningún servidor.
   - Informes técnicos TUS (becarios): plantilla con marcas {{NOMBRE}}, {{CI}}... (igual que el HTML original).
   - Actas y memorándums de defensa (consultor): plantillas de "combinar correspondencia" de Word
     (campos MERGEFIELD e IF), llenadas con las filas del Excel.
   - Excel: se lee el .xlsx (hojas, textos y números) y se crea una planilla simple. */

export const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

export const escXml = (s: unknown) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
const desXml = (s: string) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&');

/** "2026-10-28" → "28 de octubre de 2026" */
export function fechaEsp(iso: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) throw Error('Fecha inválida');
  return `${Number(m[3])} de ${MESES[Number(m[2]) - 1]} de ${m[1]}`;
}

/* ====================== Informes técnicos TUS (becarios) ====================== */

export interface DatosInforme {
  plan: 1 | 2;
  informe: string;
  fecha: string; // ISO
  nombre: string;
  ci: string;
  exp: string; // "LP."
  ru: string;
  resConv: string;
  resInd: string;
  resConval: string;
  correlativos: string[];
  convalidaciones: string[];
  // Cambian con la gestión: se llenan con el personal actual y se pueden corregir.
  jefeRegistros: string;
  director: string;
  tecnico: string;
}

/** Texto pegado → lista de correlativos "NNNN/GESTION". Las líneas sin número siguen la numeración. */
export function parseCorrelativos(texto: string, inicial?: number | null): string[] {
  const partes = String(texto || '')
    .split(/[\n;,]+/)
    .map(s => s.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  const out: string[] = [];
  let n = inicial ?? null;
  for (let s of partes) {
    s = s.replace(/\s*\/\s*/g, '/');
    if (/^\d+\//.test(s)) {
      out.push(s);
      n = parseInt(s, 10) + 1;
    } else if (n !== null) {
      out.push(`${n}/${s}`);
      n++;
    } else
      throw Error(`Falta el número de correlativo en: "${s}" (escribe el correlativo completo o el número inicial)`);
  }
  return out;
}

const ROM: Record<number, string> = { 1: 'I', 2: 'II', 3: 'III' };
/** "2256/II/2020" y 3 → 2256/II/2020, 2257/I/2021, 2258/II/2021 (I → II; II o III → I del año siguiente). */
export function generaLista(inicio: string, cant: number): string[] {
  const m = /^(\d+)\s*\/\s*(I{1,3})\s*\/\s*(\d{4})(.*)$/i.exec(inicio.trim());
  if (!m) throw Error('El correlativo de inicio debe tener la forma 2256/II/2020');
  let n = parseInt(m[1], 10),
    sem = m[2].toUpperCase().length,
    anio = parseInt(m[3], 10);
  const out: string[] = [];
  for (let i = 0; i < cant; i++) {
    out.push(`${n}/${ROM[sem]}/${anio}${i === 0 ? m[4].trimEnd() : ''}`);
    n++;
    if (sem === 1) sem = 2;
    else {
      sem = 1;
      anio++;
    }
  }
  return out;
}

/** Numera seguidas las líneas desde el número de la primera. */
export function renumera(texto: string): string {
  const lineas = texto
    .split('\n')
    .map(x => x.trim())
    .filter(Boolean);
  if (!lineas.length) return '';
  const m = /^(\d+)/.exec(lineas[0]);
  if (!m) throw Error('La primera línea debe empezar con el número de correlativo.');
  const n = parseInt(m[1], 10);
  return lineas.map((l, i) => (/^\d+/.test(l) ? l.replace(/^\d+/, String(n + i)) : `${n + i}/${l}`)).join('\n');
}

const PARA = '<w:p[ >](?:(?!<w:p[ >])[\\s\\S])*?';
const reParaCon = (token: string) => new RegExp(PARA + token + '[\\s\\S]*?</w:p>');
const limpiaIds = (x: string) => x.replace(/ w14:paraId="[^"]*"/g, '').replace(/ w14:textId="[^"]*"/g, '');
const sinRuns = (x: string) => x.replace(/<w:r[ >][\s\S]*?<\/w:r>/g, '');

/** Llena el document.xml del informe TUS (mismo procedimiento que el HTML original de Kardex). */
export function rellenarInformeTus(xml: string, d: DatosInforme): string {
  const nSets = d.correlativos.length;
  if (nSets < 1) throw Error('Debe ingresar al menos un correlativo.');
  const m = d.plan === 2 ? d.convalidaciones.length : 0;
  if (d.plan === 2 && m < 1) throw Error('Para 2 planes debe ingresar el correlativo de convalidación/homologación.');
  const anio = d.fecha.slice(0, 4);

  // 1) lista de correlativos: se copia el párrafo modelo por cada uno
  const item = reParaCon('\\{\\{CORR_ITEM\\}\\}').exec(xml);
  if (!item) throw Error('Plantilla dañada: falta {{CORR_ITEM}}');
  const items = d.correlativos.map(c => limpiaIds(item[0]).replace('{{CORR_ITEM}}', escXml(c))).join('');
  xml = xml.replace(item[0], () => items);

  // 2) líneas en blanco antes del número de juegos (para centrarlo junto a la lista)
  const bl = reParaCon('\\{\\{BLANK\\}\\}').exec(xml);
  if (!bl) throw Error('Plantilla dañada: falta {{BLANK}}');
  const k = Math.max(0, Math.floor(nSets / 2) - 1);
  xml = xml.replace(bl[0], () => limpiaIds(sinRuns(bl[0])).repeat(k));

  // 3) convalidaciones (solo 2 planes)
  if (d.plan === 2) {
    const gi = new RegExp('(' + PARA + '\\{\\{CONVAL_ITEM\\}\\}[\\s\\S]*?</w:p>)(<w:p[ >][\\s\\S]*?</w:p>)').exec(xml);
    const gj = new RegExp('(' + PARA + '\\{\\{ONE\\}\\}[\\s\\S]*?</w:p>)(<w:p[ >][\\s\\S]*?</w:p>)').exec(xml);
    if (!gi || !gj) throw Error('Plantilla dañada: bloque de convalidación');
    const bi = limpiaIds(gi[0]),
      bj = limpiaIds(gj[0]);
    xml = xml.replace(gi[0], () => d.convalidaciones.map(c => bi.replace('{{CONVAL_ITEM}}', escXml(c))).join(''));
    xml = xml.replace(gj[0], () => d.convalidaciones.map(() => bj.replace('{{ONE}}', '1')).join(''));
  }

  // 4) marcas simples
  const v: Record<string, string> = {
    '{{INFORME}}': `${d.informe}/${anio}`,
    '{{NOMBRE}}': d.nombre,
    '{{CI}}': d.ci,
    '{{EXP}}': d.exp,
    '{{RU}}': d.ru,
    '{{FECHA}}': fechaEsp(d.fecha),
    '{{RES_CONV}}': d.resConv,
    '{{RES_IND}}': d.resInd,
    '{{RES_CONVAL}}': d.resConval || '',
    '{{N_JUEGOS}}': String(nSets),
    '{{SUBTOTAL}}': String(nSets * 3),
    '{{TOTAL_CONVAL}}': String(m * 3),
    '{{TOTAL_GRAL}}': String((nSets + m) * 3),
    '{{JEFE_REGISTROS}}': d.jefeRegistros,
    '{{DIRECTOR}}': d.director,
    '{{TECNICO}}': d.tecnico
  };
  for (const [marca, valor] of Object.entries(v)) xml = xml.split(marca).join(escXml(valor));
  const resto = xml.match(/\{\{[A-Z_]+\}\}/g);
  if (resto) throw Error('Quedaron marcas sin llenar: ' + resto.join(', '));
  return xml;
}

export const sinAcentos = (s: string) =>
  s
    .toUpperCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '');

export const nombreArchivoInforme = (d: Pick<DatosInforme, 'informe' | 'nombre' | 'plan'>) =>
  `${d.informe}_${sinAcentos(d.nombre)}${d.plan === 2 ? '_-tus-_2p-' : '_-tus-'}.docx`;

/* ====================== Combinar correspondencia (actas y memorándums) ====================== */

export type Valor = string | number | null | undefined;
export type Registro = Record<string, Valor>;

/** Número de serie de Excel (46357) o texto ISO → fecha. */
export function aFecha(v: Valor): Date | null {
  if (typeof v === 'number' && v > 0 && v < 2958466)
    return new Date(Date.UTC(1899, 11, 30) + Math.round(v * 86400000));
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v ?? ''));
  if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  const d = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(v ?? '').trim());
  return d ? new Date(Date.UTC(+d[3], +d[2] - 1, +d[1])) : null;
}

/** Formato de fecha de Word (\@ "dddd d 'de' MMMM yyyy"), en español. */
export function formatoFecha(f: Date, formato: string): string {
  const dia = f.getUTCDate(),
    mes = f.getUTCMonth(),
    anio = f.getUTCFullYear();
  return formato.replace(/'([^']*)'|dddd|ddd|dd|d|MMMM|MMM|MM|M|yyyy|yy/g, (t, literal) => {
    if (literal !== undefined) return literal;
    switch (t) {
      case 'dddd': return DIAS[f.getUTCDay()];
      case 'ddd': return DIAS[f.getUTCDay()].slice(0, 3);
      case 'dd': return String(dia).padStart(2, '0');
      case 'd': return String(dia);
      case 'MMMM': return MESES[mes];
      case 'MMM': return MESES[mes].slice(0, 3);
      case 'MM': return String(mes + 1).padStart(2, '0');
      case 'M': return String(mes + 1);
      case 'yyyy': return String(anio);
      default: return String(anio).slice(-2);
    }
  });
}

const mayusculaInicial = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** \* Caps de Word: "PEREZ QUISPE" → "Perez Quispe". */
const cadaPalabra = (s: string) =>
  s.toLowerCase().replace(/(^|[\s(“"'-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase());

function valorDe(datos: Registro, nombre: string): Valor {
  if (nombre in datos) return datos[nombre];
  const clave = Object.keys(datos).find(k => k.trim().toUpperCase() === nombre.toUpperCase());
  return clave === undefined ? undefined : datos[clave];
}

/** Valor de un campo: "MERGEFIELD NOMBRE \@ "MMMM" \* Caps" o "IF valor = "F" "a" "o"".
    Devuelve null si no es un campo de combinación (por ejemplo, el número de página). */
export function evaluarCampo(instr: string, datos: Registro): string | null {
  const t = instr.replace(/\s+/g, ' ').trim();
  const mf = /^MERGEFIELD\s+(?:"([^"]+)"|(\S+))(.*)$/i.exec(t);
  if (mf) {
    const nombre = mf[1] || mf[2],
      sw = mf[3];
    const crudo = valorDe(datos, nombre);
    let texto = crudo === null || crudo === undefined ? '' : String(crudo).trim();
    const fecha = /\\@\s*"([^"]*)"/.exec(sw);
    if (fecha && texto) {
      const f = aFecha(crudo);
      if (f) texto = formatoFecha(f, fecha[1]);
    } else if (typeof crudo === 'number' && !Number.isInteger(crudo)) {
      texto = String(Math.round(crudo * 100) / 100);
    }
    for (const fmt of sw.matchAll(/\\\*\s*(\w+)/g)) {
      const f = fmt[1].toLowerCase();
      if (f === 'upper') texto = texto.toUpperCase();
      else if (f === 'lower') texto = texto.toLowerCase();
      else if (f === 'caps') texto = cadaPalabra(texto);
      else if (f === 'firstcap') texto = mayusculaInicial(texto);
    }
    const antes = /\\b\s*"([^"]*)"/.exec(sw),
      despues = /\\f\s*"([^"]*)"/.exec(sw);
    if (texto) texto = (antes?.[1] ?? '') + texto + (despues?.[1] ?? '');
    return texto;
  }
  const mi = /^IF\s+(.*)$/i.exec(t);
  if (mi) {
    const tok = [...mi[1].matchAll(/"([^"]*)"|(\S+)/g)].map(m => m[1] ?? m[2]);
    // IF izquierda operador derecha "si es verdad" "si no"
    const opIdx = tok.findIndex(x => ['=', '<>', '<', '>', '<=', '>='].includes(x));
    if (opIdx < 0) return tok[0] ? (tok[1] ?? '') : (tok[2] ?? '');
    const izq = tok.slice(0, opIdx).join(' ').trim(),
      op = tok[opIdx],
      der = (tok[opIdx + 1] ?? '').trim(),
      si = tok[opIdx + 2] ?? '',
      no = tok[opIdx + 3] ?? '';
    const ni = Number(izq),
      nd = Number(der),
      num = izq !== '' && der !== '' && !isNaN(ni) && !isNaN(nd);
    const a: string | number = num ? ni : izq,
      b: string | number = num ? nd : der;
    const ok =
      op === '=' ? a === b : op === '<>' ? a !== b : op === '<' ? a < b : op === '>' ? a > b : op === '<=' ? a <= b : a >= b;
    return ok ? si : no;
  }
  return null;
}

interface Campo {
  instr: string;
  estado: 'instr' | 'resultado';
  rpr: string;
  partes: string[]; // lo que hay entre el inicio y el fin del campo (solo del campo exterior)
  primerResultado: number; // índice en partes del primer run del resultado (-1 si no hay)
}

const RUN = /<w:r(?: [^>]*)?>(?:(?!<w:r[ >])[\s\S])*?<\/w:r>|<w:r\/>/g;
const rprDe = (run: string) => /<w:rPr>[\s\S]*?<\/w:rPr>/.exec(run)?.[0] ?? '';

/** Reemplaza cada campo de combinación de Word por su valor (con el formato del texto que tenía). */
export function combinarCampos(xml: string, datos: Registro): string {
  const salida: string[] = [];
  const pila: Campo[] = [];
  let pos = 0;
  const emitir = (s: string) => (pila.length ? pila[0].partes.push(s) : salida.push(s));
  for (const m of xml.matchAll(RUN)) {
    const run = m[0];
    emitir(xml.slice(pos, m.index));
    pos = m.index! + run.length;
    const tipo = /w:fldCharType="(begin|separate|end)"/.exec(run)?.[1];
    if (tipo === 'begin') {
      if (pila.length) pila[0].partes.push(run);
      pila.push({ instr: '', estado: 'instr', rpr: pila.length ? '' : rprDe(run), partes: pila.length ? [] : [run], primerResultado: -1 });
      continue;
    }
    if (!pila.length) {
      salida.push(run);
      continue;
    }
    const arriba = pila[pila.length - 1];
    if (tipo === 'separate') {
      arriba.estado = 'resultado';
      pila[0].partes.push(run);
      continue;
    }
    if (tipo === 'end') {
      pila.pop();
      const valor = evaluarCampo(arriba.instr, datos);
      if (pila.length) {
        const padre = pila[pila.length - 1];
        if (padre.estado === 'instr') padre.instr += valor ?? '';
        pila[0].partes.push(run);
        continue;
      }
      // Campo exterior terminado: si es de combinación, se cambia por su valor.
      arriba.partes.push(run);
      if (valor === null) {
        salida.push(...arriba.partes);
        continue;
      }
      const rpr = arriba.rpr || '';
      const nuevo = `<w:r>${rpr}<w:t xml:space="preserve">${escXml(valor)}</w:t></w:r>`;
      // Se conserva lo que no es texto (marcadores, saltos de párrafo) y se quitan los runs del campo.
      const resto = arriba.partes.filter(p => !/^<w:r[ >/]/.test(p));
      salida.push(nuevo, ...resto);
      continue;
    }
    if (arriba.estado === 'instr') {
      const it = /<w:instrText[^>]*>([^<]*)<\/w:instrText>/.exec(run);
      if (it) arriba.instr += desXml(it[1]);
    } else if (pila.length === 1 && arriba.primerResultado < 0 && /<w:t[ >]/.test(run)) {
      arriba.primerResultado = arriba.partes.length;
      arriba.rpr = rprDe(run) || arriba.rpr; // el formato del texto que se veía
    }
    pila[0].partes.push(run);
  }
  emitir(xml.slice(pos));
  if (pila.length) salida.push(...pila[0].partes); // campo sin cerrar: se deja como estaba
  return salida.join('');
}

/** Columnas del Excel que usa una plantilla (los MERGEFIELD de sus campos). */
export async function camposDePlantilla(plantilla: ArrayBuffer): Promise<string[]> {
  const JSZip = await cargarZip();
  const zip = await JSZip.loadAsync(plantilla);
  const nombres = new Set<string>();
  for (const n of Object.keys(zip.files).filter(n => /^word\/(document|header\d*|footer\d*)\.xml$/.test(n))) {
    const xml = await zip.file(n)!.async('string');
    const instr = [...xml.matchAll(/<w:instrText[^>]*>([^<]*)<\/w:instrText>/g)].map(m => desXml(m[1])).join('');
    for (const m of instr.matchAll(/MERGEFIELD\s+"?([^\s"\\]+)/gi)) nombres.add(m[1].toUpperCase());
  }
  return [...nombres];
}

/** Busca en el Excel la hoja con la columna POSTULANTE y devuelve sus filas como registros. */
export function registrosDeExcel(hojas: Hoja[], columnaClave = 'POSTULANTE'): { hoja: string; columnas: string[]; filas: Registro[] } {
  for (const h of hojas) {
    for (let i = 0; i < Math.min(h.filas.length, 10); i++) {
      const cab = (h.filas[i] ?? []).map(c => String(c ?? '').trim().toUpperCase());
      const k = cab.indexOf(columnaClave);
      if (k < 0) continue;
      const filas = h.filas
        .slice(i + 1)
        .filter(f => String(f?.[k] ?? '').trim())
        .map(f => Object.fromEntries(cab.map((c, j) => [c, f[j] ?? null]).filter(([c]) => c)) as Registro);
      return { hoja: h.nombre, columnas: cab.filter(Boolean), filas };
    }
  }
  throw Error(`No se encontró una hoja con la columna ${columnaClave}. Usa la hoja DATOS (ver el Excel de ejemplo).`);
}

/* ====================== Archivos .docx y .xlsx (con JSZip) ====================== */

const cargarZip = async () => (await import('jszip')).default;

/** Abre una plantilla .docx, cambia sus partes de texto y devuelve el nuevo .docx. */
export async function generarDocx(
  plantilla: ArrayBuffer,
  cambiar: (xml: string, parte: string) => string
): Promise<Uint8Array> {
  const JSZip = await cargarZip();
  const zip = await JSZip.loadAsync(plantilla);
  const partes = Object.keys(zip.files).filter(n => /^word\/(document|header\d*|footer\d*)\.xml$/.test(n));
  if (!partes.includes('word/document.xml')) throw Error('La plantilla no es un documento de Word (.docx).');
  for (const p of partes) zip.file(p, cambiar(await zip.file(p)!.async('string'), p));
  // Sin el enlace al Excel de origen: si no, Word pregunta por él al abrir el documento.
  const ajustes = zip.file('word/settings.xml');
  if (ajustes) zip.file('word/settings.xml', (await ajustes.async('string')).replace(/<w:mailMerge>[\s\S]*?<\/w:mailMerge>/, ''));
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

/** Un solo Word con el documento de la plantilla repetido (una sección por registro, cada una en
    hoja nueva), como lo hace "combinar correspondencia". */
export async function generarDocxUnido(plantilla: ArrayBuffer, registros: Registro[]): Promise<Uint8Array> {
  if (!registros.length) throw Error('No hay registros para generar.');
  const JSZip = await cargarZip();
  const zip = await JSZip.loadAsync(plantilla);
  const archivo = zip.file('word/document.xml');
  if (!archivo) throw Error('La plantilla no es un documento de Word (.docx).');
  const xml = await archivo.async('string');
  const m = /^([\s\S]*<w:body>)([\s\S]*?)(<w:sectPr(?:\s[^>]*)?(?:\/>|>(?:(?!<w:sectPr)[\s\S])*<\/w:sectPr>))(\s*<\/w:body>[\s\S]*)$/.exec(xml);
  if (!m) throw Error('No se pudo leer la estructura de la plantilla.');
  const [, antes, cuerpo, seccion, despues] = m;
  // Cada sección empieza en una hoja nueva (aunque la plantilla diga otra cosa).
  const salto = seccion.replace(/<w:type w:val="[^"]*"\/>/g, '');
  let ids = 1000;
  const copias = registros.map((r, i) => {
    let parte = combinarCampos(cuerpo, r);
    parte = parte
      .replace(/ w14:(paraId|textId)="[^"]*"/g, '')
      .replace(/ wp14:(anchorId|editId)="[^"]*"/g, '')
      .replace(/<w:bookmark(Start|End)\b[^>]*\/>/g, '')
      // Los identificadores de dibujos y cuadros de texto no pueden repetirse dentro de un Word.
      .replace(/(<wp:docPr\b[^>]*?\sid=")\d+(")/g, (_, a, b) => `${a}${ids++}${b}`);
    if (i > 0)
      parte = parte
        .replace(/(<v:(?:shape|shapetype|rect|group|oval|line)\b[^>]*?\sid=")([^"]+)(")/g, `$1$2_${i}$3`)
        .replace(/(\so:spid=")([^"]+)(")/g, `$1$2_${i}$3`)
        .replace(/(\stype="#[^"]+)(")/g, `$1_${i}$2`);
    return parte + (i < registros.length - 1 ? `<w:p><w:pPr>${salto}</w:pPr></w:p>` : '');
  });
  zip.file('word/document.xml', antes + copias.join('') + seccion + despues);
  for (const p of Object.keys(zip.files).filter(n => /^word\/(header|footer)\d*\.xml$/.test(n)))
    zip.file(p, combinarCampos(await zip.file(p)!.async('string'), registros[0]));
  const ajustes = zip.file('word/settings.xml');
  if (ajustes) zip.file('word/settings.xml', (await ajustes.async('string')).replace(/<w:mailMerge>[\s\S]*?<\/w:mailMerge>/, ''));
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

/** Junta varios archivos en un .zip (por ejemplo, todas las actas y memorándums de una defensa). */
export async function crearZip(archivos: { nombre: string; datos: Uint8Array }[]): Promise<Uint8Array> {
  const JSZip = await cargarZip();
  const zip = new JSZip();
  for (const a of archivos) zip.file(a.nombre, a.datos);
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

export type Celda = string | number | null;
export interface Hoja {
  nombre: string;
  filas: Celda[][];
}

const columnaA = (letras: string) => [...letras].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
const letrasDe = (i: number): string => (i < 26 ? String.fromCharCode(65 + i) : letrasDe(Math.floor(i / 26) - 1) + letrasDe(i % 26));

/** Lee un .xlsx: el nombre y las celdas (texto o número) de cada hoja. Las fórmulas dan su último valor. */
export async function leerExcel(datos: ArrayBuffer): Promise<Hoja[]> {
  const JSZip = await cargarZip();
  let zip;
  try {
    zip = await JSZip.loadAsync(datos);
  } catch {
    throw Error('El archivo no es un Excel .xlsx. Si es .xls antiguo, ábrelo en Excel y guárdalo como .xlsx.');
  }
  const leer = async (n: string) => (zip.file(n) ? await zip.file(n)!.async('string') : '');
  const libro = await leer('xl/workbook.xml');
  if (!libro) throw Error('El archivo no es un Excel .xlsx.');
  const rels = await leer('xl/_rels/workbook.xml.rels');
  const destino: Record<string, string> = {};
  for (const r of rels.matchAll(/<Relationship\b[^>]*>/g)) {
    const id = /Id="([^"]+)"/.exec(r[0])?.[1],
      t = /Target="([^"]+)"/.exec(r[0])?.[1];
    if (id && t) destino[id] = t.startsWith('/') ? t.slice(1) : 'xl/' + t.replace(/^\.\//, '');
  }
  const compartidos = [...(await leer('xl/sharedStrings.xml')).matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m =>
    desXml([...m[1].matchAll(/<t(?: [^>]*)?>([\s\S]*?)<\/t>/g)].map(t => t[1]).join(''))
  );
  const hojas: Hoja[] = [];
  for (const h of libro.matchAll(/<sheet\b[^>]*>/g)) {
    const nombre = desXml(/name="([^"]*)"/.exec(h[0])?.[1] ?? ''),
      rid = /r:id="([^"]+)"/.exec(h[0])?.[1] ?? '';
    const xml = await leer(destino[rid] ?? '');
    const filas: Celda[][] = [];
    for (const f of xml.matchAll(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      const nFila = Number(/\br="(\d+)"/.exec(f[0])?.[1] ?? filas.length + 1) - 1;
      const fila: Celda[] = [];
      for (const c of (f[1] ?? '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = /\br="([A-Z]+)\d+"/.exec(c[1])?.[1];
        const tipo = /\bt="(\w+)"/.exec(c[1])?.[1] ?? 'n';
        const v = /<v>([\s\S]*?)<\/v>/.exec(c[2] ?? '')?.[1];
        let valor: Celda = null;
        if (tipo === 's' && v !== undefined) valor = compartidos[Number(v)] ?? '';
        else if (tipo === 'inlineStr') valor = desXml([...(c[2] ?? '').matchAll(/<t(?: [^>]*)?>([\s\S]*?)<\/t>/g)].map(t => t[1]).join(''));
        else if (tipo === 'str' || tipo === 'e') valor = v === undefined ? null : desXml(v);
        else if (tipo === 'b') valor = v === '1' ? 'VERDADERO' : 'FALSO';
        else if (v !== undefined && v !== '') valor = Number(v);
        fila[ref ? columnaA(ref) : fila.length] = valor;
      }
      filas[nFila] = Array.from(fila, x => x ?? null);
    }
    hojas.push({ nombre, filas: Array.from(filas, x => x ?? []) });
  }
  return hojas;
}

/** Crea un .xlsx simple (la primera fila en negrita). */
export async function crearExcel(hojas: Hoja[]): Promise<Uint8Array> {
  const JSZip = await cargarZip();
  const zip = new JSZip();
  const celda = (v: Celda, ref: string, negrita: boolean) =>
    v === null || v === ''
      ? ''
      : typeof v === 'number'
        ? `<c r="${ref}"${negrita ? ' s="1"' : ''}><v>${v}</v></c>`
        : `<c r="${ref}" t="inlineStr"${negrita ? ' s="1"' : ''}><is><t xml:space="preserve">${escXml(v)}</t></is></c>`;
  zip.file(
    '[Content_Types].xml',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      hojas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') +
      '</Types>'
  );
  zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
  zip.file(
    'xl/workbook.xml',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' +
      hojas.map((h, i) => `<sheet name="${escXml(h.nombre.slice(0, 31)).replace(/"/g, '&quot;')}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') +
      '</sheets></workbook>'
  );
  zip.file(
    'xl/_rels/workbook.xml.rels',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      hojas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') +
      `<Relationship Id="rId${hojas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`
  );
  zip.file('xl/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>');
  hojas.forEach((h, i) => {
    const filas = h.filas
      .map((f, r) => `<row r="${r + 1}">${f.map((v, c) => celda(v, `${letrasDe(c)}${r + 1}`, r === 0)).join('')}</row>`)
      .join('');
    zip.file(`xl/worksheets/sheet${i + 1}.xml`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${filas}</sheetData></worksheet>`);
  });
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

/** Descarga un archivo generado en el navegador. */
export function descargar(datos: Uint8Array, nombre: string, tipo: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([datos as BlobPart], { type: tipo }));
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 1500);
}

export const TIPO_DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export const TIPO_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
export const TIPO_ZIP = 'application/zip';
