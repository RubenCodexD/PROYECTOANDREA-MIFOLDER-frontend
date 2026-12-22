/* Mi Folder · Lector del récord académico (PDF)
   Cuenta las franjas negras de cada página con PDF.js para estimar los certificados
   e identifica el plan (o planes) de estudios que figura en el récord.
   Todo se procesa en el navegador; el archivo no se envía a ningún servidor.
   PDF.js se descarga recién cuando alguien sube su récord (no en cada visita). */

export interface FilaRecord {
  index: number;
  code: string;
  level: number;
  folio: string;
  /** Plan de estudios de la materia (0 si no figura en la fila). */
  plan?: number;
  y: number;
}
export interface PaginaRecord {
  rows: FilaRecord[];
  bands: number;
  total: number | null;
  plans: number[];
}
export interface ResultadoRecord {
  rows: FilaRecord[];
  bands: number;
  maxLevel: number;
  total: number;
  plans: number[];
  /** Materias de un plan anterior (homologadas) cuando el récord tiene dos planes. */
  homologadas: number;
}
/** Lo mínimo que se usa de cada texto que entrega PDF.js. */
export interface TextoPdf {
  str: string;
  transform: number[];
  width: number;
}
export interface OperadoresPdf {
  fnArray: number[];
  argsArray: any[];
}
export interface OpsPdf {
  constructPath: number;
  fill: number;
  eoFill: number;
  fillStroke: number;
  eoFillStroke: number;
}

const normalizar = (s: unknown) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase();

/** Números de plan del récord. En la columna "PLAN DE ESTUDIOS" cada materia dice "P.E. N°4";
    también se acepta "PLAN DE ESTUDIOS N° 4" o "PLAN: 4". Se exige "N°" o ":" para no
    confundir el encabezado con el número de fila. */
export function planesDe(texto: string): number[] {
  const encontrados = new Set<number>(),
    t = normalizar(texto),
    patrones = [
      /\bP\.\s*E\.\s*N\s*[O°º'´]?\.?\s*(\d{1,2})(?!\d)/g,
      /PLAN(?:\s+DE\s+ESTUDIOS?)?\s*(?:N\s*[O°º'´]\.?|:)\s*(\d{1,2})(?!\d)/g
    ];
  for (const re of patrones)
    for (const m of t.matchAll(re)) {
      const n = Number(m[1]);
      if (n >= 1 && n <= 20) encontrados.add(n);
    }
  return [...encontrados].sort((a, b) => a - b);
}

export function leerPagina(items: TextoPdf[], operadores: OperadoresPdf, ancho: number, OPS: OpsPdf): PaginaRecord {
  const texto = normalizar(items.map(t => t.str).join(' '));
  if (!texto.includes('RECORD ACADEMICO DE ASIGNATURAS APROBADOS') || texto.includes('HISTORIAL ACADEMICO'))
    throw Error('El archivo debe ser un récord académico de asignaturas aprobadas, no un historial.');
  const ancla = (nombre: string) => items.find(t => normalizar(t.str).trim() === nombre);
  const nivel = ancla('NIVEL'),
    folio = ancla('FOLIO');
  if (!nivel || !folio)
    throw Error('No se identificaron las columnas de nivel y folio. Solicita revisión en Kardex.');
  const nivelX = nivel.transform[4] + nivel.width / 2,
    folioX = folio.transform[4] + folio.width / 2,
    columnaPlan = ancla('PLAN'),
    planX = columnaPlan ? columnaPlan.transform[4] + columnaPlan.width / 2 : null;
  const planes = new Set(planesDe(texto));
  const filas: FilaRecord[] = [];
  for (const token of items) {
    if (!/^[A-Z]{2,5}-\d{3}$/.test(token.str.trim()) || token.transform[4] > ancho * 0.2) continue;
    const y = token.transform[5],
      misma = items.filter(t => Math.abs(t.transform[5] - y) < 1.4 && t.str.trim());
    const indice = misma.find(t => /^\d+$/.test(t.str.trim()) && t.transform[4] < token.transform[4] - 4);
    const numeroEn = (x: number, tol: number) =>
      misma.find(t => /^\d+$/.test(t.str.trim()) && Math.abs(t.transform[4] + t.width / 2 - x) < tol)?.str.trim() ||
      '';
    const n = Number(numeroEn(nivelX, 7)),
      f = numeroEn(folioX, 7);
    if (!indice || !n || n > 12 || !misma.some(t => normalizar(t.str).trim() === 'APROBADO'))
      throw Error('Una fila no tiene el formato esperado. No se emitió una cantidad de compra.');
    // El plan de la fila: "P.E. N°3" (o el número bajo una columna "PLAN").
    const plan =
      misma.flatMap(t => planesDe(t.str))[0] ?? (planX === null ? 0 : Number(numeroEn(planX, 7)) || 0);
    if (plan >= 1 && plan <= 20) planes.add(plan);
    filas.push({ index: Number(indice.str), code: token.str.trim(), level: n, folio: f, plan, y });
  }
  if (!filas.length)
    throw Error('No se encontraron filas legibles. Se requiere el PDF digital original; no una foto o escaneo.');
  const ys = filas.map(r => r.y),
    bajo = Math.min(...ys) - 7,
    alto = Math.max(...ys) + 7,
    candidatos: number[] = [];
  for (let i = 0; i < operadores.fnArray.length; i++) {
    if (operadores.fnArray[i] !== OPS.constructPath) continue;
    const a = operadores.argsArray[i],
      caja = a?.[2];
    if (!caja || caja.length !== 4) continue;
    const [x1, y1, x2, y2] = caja as number[],
      w = x2 - x1,
      h = y2 - y1;
    if (
      w > ancho * 0.8 &&
      h > 0.35 &&
      h < 1.3 &&
      y1 > bajo &&
      y2 < alto &&
      [OPS.fill, OPS.eoFill, OPS.fillStroke, OPS.eoFillStroke].includes(a[0])
    )
      candidatos.push((y1 + y2) / 2);
  }
  candidatos.sort((a, b) => a - b);
  const franjas: number[] = [];
  for (const y of candidatos) if (!franjas.length || y - franjas[franjas.length - 1] > 2) franjas.push(y);
  let total: number | null = null;
  const etiquetaTotal = items.find(t => normalizar(t.str).includes('TOTAL DE ASIGNATURAS APROBADAS'));
  if (etiquetaTotal) {
    const numeros = items.filter(
      t =>
        /^\d+$/.test(t.str.trim()) &&
        Math.abs(t.transform[5] - etiquetaTotal.transform[5]) < 1.5 &&
        t.transform[4] > etiquetaTotal.transform[4] + etiquetaTotal.width
    );
    if (numeros.length === 1) total = Number(numeros[0].str);
  }
  return { rows: filas, bands: franjas.length, total, plans: [...planes] };
}

export function resumir(paginas: PaginaRecord[]): ResultadoRecord {
  const filas = paginas.flatMap(p => p.rows),
    total = paginas.map(p => p.total).find(v => v !== null),
    franjas = paginas.reduce((s, p) => s + p.bands, 0);
  if (total === undefined || total !== filas.length)
    throw Error('El número de filas no coincide con el total del récord. Revisa que el PDF esté completo.');
  const ids = filas.map(r => r.index);
  if (new Set(ids).size !== ids.length || Math.min(...ids) !== 1 || Math.max(...ids) !== filas.length)
    throw Error('Hay filas repetidas o faltantes. Se requiere el PDF completo.');
  if (franjas < 1) throw Error('No se identificaron los separadores con suficiente certeza. Consulta a Kardex.');
  const planes = [...new Set(paginas.flatMap(p => p.plans || []))].sort((a, b) => a - b);
  // Con dos planes, las materias del plan anterior son las homologadas (se cuentan aparte).
  let homologadas = 0;
  if (planes.length > 1) {
    if (filas.some(r => !r.plan))
      throw Error('El récord tiene dos planes de estudios y no se identificó el plan de cada materia. Consulta a Kardex.');
    const nuevo = Math.max(...planes);
    homologadas = filas.filter(r => r.plan! < nuevo).length;
  }
  return { rows: filas, bands: franjas, maxLevel: Math.max(...filas.map(r => r.level)), total, plans: planes, homologadas };
}

export function elegibilidad(resultado: ResultadoRecord, nivel: 'azul' | 'naranja') {
  return elegibilidadSemestre(resultado, nivel === 'azul' ? 8 : 10);
}

/** ¿El récord muestra materias aprobadas del semestre `target` y todas las de hasta ese semestre con folio?
    (6 = Técnico Superior con monografía, 8 = Técnico Superior directo, 10 = Licenciatura). */
export function elegibilidadSemestre(resultado: ResultadoRecord, target: number) {
  const relevantes = resultado.rows.filter(r => r.level <= target),
    missing = relevantes.filter(r => !r.folio).length,
    hasTarget = relevantes.some(r => r.level === target);
  return { target, missing, hasTarget, canConfirm: hasTarget && missing === 0 };
}

/* ---------- Datos del estudiante (para los informes de becarios y la recepción de folders) ---------- */

export interface DatosRecord {
  /** "APELLIDO PATERNO APELLIDO MATERNO NOMBRES", en mayúsculas. */
  nombre: string;
  ci: string;
  /** LP, OR, CB, SC, PT, CH, TJ, BN o PD ('' si no figura). */
  expedido: string;
  ru: string;
  /** Gestiones cursadas, en orden: "II/2020", "III/2011 (INVIERNO)"... (una por certificado). */
  gestiones: string[];
  planes: number[];
}

export const EXPEDIDOS = ['LP', 'OR', 'CB', 'SC', 'PT', 'CH', 'TJ', 'BN', 'PD'];
const centro = (t: TextoPdf) => t.transform[4] + t.width / 2;

/** Valor escrito encima de una etiqueta del encabezado (el récord pone el dato y debajo su nombre). */
function valorSobre(items: TextoPdf[], etiqueta: TextoPdf, desde: number, hasta: number): string {
  const y = etiqueta.transform[5];
  const arriba = items.filter(t => {
    const dy = t.transform[5] - y,
      c = centro(t);
    return t !== etiqueta && t.str.trim() && dy > 3 && dy < 40 && c >= desde && c < hasta;
  });
  if (!arriba.length) return '';
  const cerca = Math.min(...arriba.map(t => t.transform[5] - y));
  return arriba
    .filter(t => Math.abs(t.transform[5] - y - cerca) < 1.5)
    .sort((a, b) => a.transform[4] - b.transform[4])
    .map(t => t.str.trim())
    .join(' ')
    .replace(/\s+/g, ' ');
}

/** Columnas de una fila de etiquetas: cada valor pertenece a la etiqueta más cercana en horizontal. */
function columnas(etiquetas: TextoPdf[]) {
  const orden = [...etiquetas].sort((a, b) => centro(a) - centro(b));
  return orden.map((t, i) => ({
    t,
    desde: i ? (centro(orden[i - 1]) + centro(t)) / 2 : -Infinity,
    hasta: i < orden.length - 1 ? (centro(t) + centro(orden[i + 1])) / 2 : Infinity
  }));
}

const ORDEN_SEMESTRE = (rom: string, extra: string) =>
  rom === 'I' ? 1 : rom === 'II' ? 3 : /INVIERNO/.test(extra) ? 2 : 4; // III: invierno a medio año, verano al final

/** "II 2020" → "II/2020"; "III 2011-INVIERNO" → "III/2011 (INVIERNO)". null si no es una gestión. */
export function gestionDe(texto: string): { etiqueta: string; orden: number } | null {
  const m = /^(I{1,3})\s*[/\s-]\s*(\d{4})(?:\s*[-\s(]\s*([A-Z]+)\)?)?$/.exec(normalizar(texto).trim());
  if (!m) return null;
  const extra = m[3] || '';
  return {
    etiqueta: `${m[1]}/${m[2]}${extra ? ` (${extra})` : ''}`,
    orden: Number(m[2]) * 10 + ORDEN_SEMESTRE(m[1], extra)
  };
}

/** Saca nombre, C.I., expedido, R.U. y gestiones de las páginas del récord (texto de PDF.js). */
export function datosDeRecord(paginas: TextoPdf[][]): DatosRecord {
  const primera = paginas[0] || [];
  const buscar = (re: RegExp) => primera.find(t => re.test(normalizar(t.str).replace(/\s+/g, ' ').trim()));
  const pat = buscar(/^APELLIDO PATERNO$/),
    mat = buscar(/^APELLIDO MATERNO$/),
    nom = buscar(/^NOMBRES?(\(S\))?$/),
    ci = buscar(/CEDULA DE IDENTIDAD/),
    ru = buscar(/REGISTRO UNIVERSITARIO/);
  if (!nom || !ci || !ru)
    throw Error('No se encontraron los datos del estudiante en el récord. ¿Es el PDF original del récord académico?');
  const fila1 = columnas([pat, mat, nom].filter((t): t is TextoPdf => !!t)),
    fila2 = columnas([ci, ru, buscar(/^FECHA DE EMISION$/)].filter((t): t is TextoPdf => !!t));
  const de = (cols: ReturnType<typeof columnas>, t?: TextoPdf) => {
    const c = cols.find(x => x.t === t);
    return c ? valorSobre(primera, c.t, c.desde, c.hasta) : '';
  };
  const nombre = [de(fila1, pat), de(fila1, mat), de(fila1, nom)].filter(Boolean).join(' ');
  const ciTexto = normalizar(de(fila2, ci)).replace(/\./g, ' ').trim();
  const mci = /^(\d{4,12}(?:-[0-9A-Z]{1,3})?)\s*([A-Z]{2})?$/.exec(ciTexto);
  const ruTexto = de(fila2, ru).replace(/\D/g, '');
  if (!nombre || !mci || !ruTexto) throw Error('No se pudieron leer el nombre, el C.I. o el R.U. del récord.');

  const vistas = new Map<string, number>();
  for (const items of paginas) {
    const columna = items.find(t => normalizar(t.str).trim() === 'GESTION');
    if (!columna) continue;
    for (const t of items) {
      if (Math.abs(centro(t) - centro(columna)) > 25 || t.transform[5] >= columna.transform[5]) continue;
      const g = gestionDe(t.str);
      if (g) vistas.set(g.etiqueta, g.orden);
    }
  }
  const gestiones = [...vistas.entries()].sort((a, b) => a[1] - b[1]).map(([e]) => e);
  const planes = planesDe(paginas.flat().map(t => t.str).join(' '));
  return {
    nombre: normalizar(nombre).replace(/\s+/g, ' ').trim(),
    ci: mci[1],
    expedido: EXPEDIDOS.includes(mci[2] || '') ? mci[2] : '',
    ru: ruTexto,
    gestiones,
    planes
  };
}

/** Abre el PDF en este equipo (PDF.js corre en un "worker" para no trabar la página). */
export async function conPdf<T>(
  datos: ArrayBuffer,
  leer: (pdf: any, OPS: OpsPdf) => Promise<T>,
  maxPaginas = 15
): Promise<T> {
  const [pdfjs, { default: urlWorker }] = await Promise.all([
    // Versión "legacy": la normal usa funciones muy nuevas y falla en celulares y navegadores
    // que no están actualizados.
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = urlWorker;
  // pdf.js 6 ya no ejecuta código del PDF (la opción isEvalSupported desapareció).
  // Además: sin fuentes del PDF (disableFontFace) y sin scripts (enableScripting no se usa).
  const tarea = pdfjs.getDocument({
    data: new Uint8Array(datos),
    useSystemFonts: true,
    disableFontFace: true
  });
  try {
    const pdf = await tarea.promise;
    if (pdf.numPages > maxPaginas) throw Error(`Máximo ${maxPaginas} páginas.`);
    return await leer(pdf, pdfjs.OPS as unknown as OpsPdf);
  } finally {
    await tarea.destroy(); // libera el PDF y el worker
  }
}

const textos = (contenido: { items: unknown[] }) =>
  contenido.items.filter((t): t is TextoPdf => !!t && typeof t === 'object' && 'str' in t);

/** Cuenta los certificados del récord (para el estudiante). */
export function analizarRecord(datos: ArrayBuffer): Promise<ResultadoRecord> {
  return conPdf(datos, async (pdf, OPS) => {
    const paginas: PaginaRecord[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const pagina = await pdf.getPage(i),
        items = textos(await pagina.getTextContent()),
        operadores = await pagina.getOperatorList();
      paginas.push(leerPagina(items, operadores, pagina.view[2] - pagina.view[0], OPS));
    }
    return resumir(paginas);
  });
}

/** Lee nombre, C.I., expedido, R.U. y gestiones del récord (para el personal de Kardex). */
export function leerDatosRecord(datos: ArrayBuffer): Promise<DatosRecord> {
  return conPdf(datos, async pdf => {
    const paginas: TextoPdf[][] = [];
    for (let i = 1; i <= pdf.numPages; i++) paginas.push(textos(await (await pdf.getPage(i)).getTextContent()));
    const texto = normalizar(paginas.flat().map(t => t.str).join(' '));
    if (!texto.includes('RECORD ACADEMICO'))
      throw Error('El archivo debe ser el récord académico de asignaturas aprobadas.');
    return datosDeRecord(paginas);
  });
}
