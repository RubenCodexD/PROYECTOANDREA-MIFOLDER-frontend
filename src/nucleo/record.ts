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
    const plan = planX === null ? 0 : Number(numeroEn(planX, 7));
    if (plan >= 1 && plan <= 20) planes.add(plan);
    filas.push({ index: Number(indice.str), code: token.str.trim(), level: n, folio: f, y });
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
  return { rows: filas, bands: franjas, maxLevel: Math.max(...filas.map(r => r.level)), total, plans: planes };
}

export function elegibilidad(resultado: ResultadoRecord, nivel: 'azul' | 'naranja') {
  const target = nivel === 'azul' ? 8 : 10,
    relevantes = resultado.rows.filter(r => r.level <= target),
    missing = relevantes.filter(r => !r.folio).length,
    hasTarget = relevantes.some(r => r.level === target);
  return { target, missing, hasTarget, canConfirm: hasTarget && missing === 0 };
}

/** Lee el PDF en este equipo (PDF.js corre en un "worker" para no trabar la página). */
export async function analizarRecord(datos: ArrayBuffer): Promise<ResultadoRecord> {
  const [pdfjs, { default: urlWorker }] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url')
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
    if (pdf.numPages > 15) throw Error('Máximo 15 páginas.');
    const paginas: PaginaRecord[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const pagina = await pdf.getPage(i),
        texto = await pagina.getTextContent(),
        operadores = await pagina.getOperatorList();
      const items = texto.items.filter((t): t is TextoPdf & typeof t => 'str' in t);
      paginas.push(leerPagina(items, operadores, pagina.view[2] - pagina.view[0], pdfjs.OPS as unknown as OpsPdf));
    }
    return resumir(paginas);
  } finally {
    await tarea.destroy(); // libera el PDF y el worker
  }
}
