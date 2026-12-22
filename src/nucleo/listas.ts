/* Lectores de los Excel de Kardex: la lista de inscritos (recepción) y el cronograma de defensa. */
import { aFecha, formatoFecha, type Celda, type Hoja, type Registro } from './documentos';

const norm = (v: Celda | undefined) =>
  String(v ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
const limpio = (v: Celda | undefined) => String(v ?? '').replace(/\s+/g, ' ').trim();

/** Fila de encabezados (entre las primeras 12) que cumple la condición; devuelve su índice. */
function buscarCabecera(h: Hoja, cumple: (cab: string[]) => boolean) {
  for (let i = 0; i < Math.min(h.filas.length, 12); i++) {
    const cab = Array.from(h.filas[i] ?? [], norm);
    if (cumple(cab)) return { i, cab };
  }
  return null;
}
const columna = (cab: string[], re: RegExp) => cab.findIndex(c => re.test(c ?? ''));

export interface FilaInscrito {
  ci: string;
  ru: string;
  nombre: string;
  materias: string;
  gestion: string;
  telefono: string;
}

/** "LISTA DE ESTUDIANTES INSCRITOS CON ASIGNATURAS TOMADAS": #, CARNET, R.U., NOMBRES, MATERIAS, GESTION.
 *  Si tiene una columna CELULAR (o TELEFONO), también se lee: la usa la pestaña "Comunicar". */
export function inscritosDeExcel(hojas: Hoja[]): FilaInscrito[] {
  for (const h of hojas) {
    const cab = buscarCabecera(h, c => c.some(x => /CARNET|CEDULA/.test(x)) && c.some(x => /NOMBRE/.test(x)));
    if (!cab) continue;
    const ci = columna(cab.cab, /CARNET|CEDULA/),
      ru = columna(cab.cab, /^R\.?U\.?$|REG.*UNIV/),
      nombre = columna(cab.cab, /NOMBRE/),
      materias = columna(cab.cab, /MATERIA|ASIGNATURA/),
      gestion = columna(cab.cab, /GESTION/),
      telefono = columna(cab.cab, /CELULAR|TELEFONO|WHATSAPP/);
    if (ru < 0) continue;
    return h.filas
      .slice(cab.i + 1)
      .map(f => ({
        ci: limpio(f?.[ci]).replace(/ (LP|OR|CB|SC|PT|CH|TJ|BN|PD)\.?$/i, ''), // "1234567 LP" → "1234567"
        ru: limpio(f?.[ru]),
        nombre: limpio(f?.[nombre]),
        materias: materias < 0 ? '' : limpio(f?.[materias]).slice(0, 500),
        gestion: gestion < 0 ? '' : limpio(f?.[gestion]),
        telefono: telefono < 0 ? '' : limpio(f?.[telefono])
      }))
      .filter(f => f.ci && f.nombre);
  }
  throw Error('No se encontraron las columnas CARNET, R.U. y NOMBRES. Revisa que sea la lista de inscritos.');
}

/* ---------- Cronograma de defensa de grado (hoja "4TA DEFENSA GRADO", datos desde la fila 4) ---------- */

export interface ConfigDefensa {
  fechaMemo: string; // "1 de diciembre de 2026"
  fechaResolucion: string; // "24/11/2026"
  gestion: string; // "2026"
  prefijoPresidente: string;
  prefijoSecretario: string;
  prefijoVocal: string;
  prefijoTutor: string;
  nroInicial: number;
  nroInicialTutor: number;
  /** Celda donde empiezan los datos ("A5"). Vacío = detectarla sola. */
  celdaInicio?: string;
  /** Modalidad que se usa si el Excel no tiene columna MODALIDAD (por ejemplo, "Diplomado"). */
  modalidad?: string;
}

/** "Lic. Victor Hugo": como PROPER de Excel (mayúscula después de cada carácter que no es letra). */
export const comoNombre = (s: string) =>
  s.toLowerCase().replace(/(^|[^\p{L}])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase());

/** Hora de Excel (fracción del día) o texto "10:00" → "10:00:00 am". */
export function horaTexto(v: Celda | undefined): string {
  let segundos: number;
  if (typeof v === 'number') segundos = Math.round((v % 1) * 86400);
  else {
    const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(limpio(v));
    if (!m) return limpio(v);
    segundos = +m[1] * 3600 + +m[2] * 60 + +(m[3] ?? 0);
  }
  const h = Math.floor(segundos / 3600),
    dos = (n: number) => String(n).padStart(2, '0');
  return `${dos(h)}:${dos(Math.floor(segundos / 60) % 60)}:${dos(segundos % 60)} ${h < 12 ? 'am' : 'pm'}`;
}

const esCronograma = (c: string[]) => c.some(x => /APELLIDOS Y NOMBRES/.test(x)) && c.some(x => /PRESIDENTE/.test(x));

/** ¿El Excel tiene una hoja de cronograma de defensa? */
export const tieneCronograma = (hojas: Hoja[]) => hojas.some(h => buscarCabecera(h, esCronograma));

/** "A5", "b 12" o solo "5" → { fila: 5, columna: 0 } (fila 1 = la primera del Excel). null si está vacío o mal escrito. */
export function parseCelda(texto: string): { fila: number; columna: number } | null {
  const m = /^\s*([A-Za-z]{0,3})\s*(\d{1,5})\s*$/.exec(texto);
  if (!m || +m[2] < 1) return null;
  let columna = 0;
  for (const ch of m[1].toUpperCase()) columna = columna * 26 + ch.charCodeAt(0) - 64;
  return { fila: +m[2], columna: Math.max(0, columna - 1) };
}

/** Busca la fila de encabezados de una hoja: la que está justo encima de la celda de inicio, o (sin celda) la que
 *  tiene "APELLIDOS Y NOMBRES" y "PRESIDENTE". */
function cabeceraCronograma(h: Hoja, celdaInicio: string) {
  const celda = parseCelda(celdaInicio);
  if (!celda) {
    const c = buscarCabecera(h, esCronograma);
    return c && { ...c, primera: c.i + 1, desde: 0 };
  }
  // Los encabezados son la primera fila con texto por encima de la celda (hasta 3 filas arriba).
  for (let i = celda.fila - 2; i >= Math.max(0, celda.fila - 4); i--) {
    const cab = Array.from(h.filas[i] ?? [], norm);
    if (cab.some((x, j) => j >= celda.columna && x)) return { i, cab, primera: celda.fila - 1, desde: celda.columna };
  }
  return null;
}

/** Nombres de las columnas que se encontraron en el cronograma (para mostrarlos al usuario). */
export interface LecturaCronograma {
  hoja: string;
  columnas: string[];
  filas: Registro[];
  /** Fila (1 = la primera del Excel) donde se leyeron los encabezados y desde donde empiezan los datos. */
  filaEncabezados: number;
  filaDatos: number;
}

/** Arma los mismos campos que la hoja DATOS (la de combinar correspondencia) a partir del cronograma.
 *  Solo "APELLIDOS Y NOMBRES" es obligatorio: lo que no se encuentre queda fuera de `columnas` y la pantalla
 *  avisa qué documentos lo necesitan. Se reconocen variantes: "FECHA", "HORAS", "TEMA", "DOCENTE TRIBUNAL EVALUADOR 1/2". */
export function cronogramaDeExcel(hojas: Hoja[], config: ConfigDefensa): LecturaCronograma {
  const explicita = !!parseCelda(config.celdaInicio ?? '');
  if ((config.celdaInicio ?? '').trim() && !explicita) throw Error('La celda de inicio debe verse como A5 (o solo el número de fila).');
  for (const h of hojas) {
    const cab = cabeceraCronograma(h, config.celdaInicio ?? '');
    if (!cab) continue;
    const c = cab.cab.map((x, j) => (j < cab.desde ? '' : x));
    const alguna = (...res: RegExp[]) => {
      for (const re of res) {
        const j = columna(c, re);
        if (j >= 0) return j;
      }
      return -1;
    };
    const col = {
      n: alguna(/^N[°º O]*$/),
      acta: alguna(/ACTA/),
      res: alguna(/^RESOLUCION HCC(?!.*(APROB|TEMA|PERFIL))/, /^RESOLUCION/),
      hora: alguna(/^HORA/),
      fecha: alguna(/FECHA DEFENSA/, /^FECHA/),
      ci: alguna(/CEDULA|CARNET|^C\.?I\.?$/),
      ru: alguna(/REG.*UNIV|^R\.?U\.?$/),
      post: alguna(/APELLIDOS Y NOMBRES/, /^POSTULANTE|^ESTUDIANTE|^NOMBRES?$/),
      pres: alguna(/PRESIDENTE/),
      sec: alguna(/SECRETARIO/, /TRIBUNAL.*\b1$|EVALUADOR\s*1$|DOCENTE\s*1$/),
      voc: alguna(/VOCAL/, /TRIBUNAL.*\b2$|EVALUADOR\s*2$|DOCENTE\s*2$/),
      tut: alguna(/TUTOR/),
      mod: alguna(/^MODALIDAD/),
      tit: alguna(/TITULO/, /^TEMA/),
      gen: alguna(/GENERO|SEXO/)
    };
    if (col.post < 0) throw Error('No se encontró la columna "APELLIDOS Y NOMBRES". Revisa la celda donde empiezan los datos.');
    const celda = (f: Celda[], i: number) => (i < 0 ? null : (f[i] ?? null));
    const filas: Registro[] = h.filas
      .slice(cab.primera)
      .filter(f => f && limpio(f[col.post]))
      .map((f, i) => {
        const n = Number(celda(f, col.n)) || i + 1;
        const memo = (prefijo: string, inicial: number) => {
          const nro = inicial + n - 1;
          return `${prefijo}${nro}-${String(nro).padStart(3, '0')}`;
        };
        const fecha = aFecha(celda(f, col.fecha));
        const res = limpio(celda(f, col.res));
        const nombre = (j: number) => comoNombre(limpio(celda(f, j)));
        const todo: Registro = {
          N: n,
          MEMO_NRO_P: memo(config.prefijoPresidente, config.nroInicial),
          MEMO_NRO_S: memo(config.prefijoSecretario, config.nroInicial),
          MEMO_NRO_V: memo(config.prefijoVocal, config.nroInicial),
          MEMO_NRO_T: memo(config.prefijoTutor, config.nroInicialTutor),
          FECHA_MEMO: config.fechaMemo,
          RESOLUCION: res && !res.includes('/') ? `${res}/${config.gestion}` : res,
          FECHA_RESOLUCION: config.fechaResolucion,
          FECHA_DEFENSA_TEXTO: fecha ? formatoFecha(fecha, "dddd d 'de' MMMM 'de' yyyy") : limpio(celda(f, col.fecha)),
          HORA: horaTexto(celda(f, col.hora)),
          POSTULANTE: limpio(celda(f, col.post)),
          PRESIDENTE: nombre(col.pres),
          SECRETARIO: nombre(col.sec),
          VOCAL: nombre(col.voc),
          TUTOR: nombre(col.tut),
          MODALIDAD: limpio(celda(f, col.mod)),
          TITULO: limpio(celda(f, col.tit)),
          GENERO: limpio(celda(f, col.gen)).toUpperCase(),
          CEDULA_IDENTIDAD: celda(f, col.ci),
          REG_UNIV: celda(f, col.ru),
          ACTA_DEFENSA: celda(f, col.acta),
          FECHA_DEFENSA: celda(f, col.fecha),
          RESOLUCION_HCC: celda(f, col.res)
        };
        // Un dato cuya columna no existe en el Excel no se inventa: queda fuera para que se avise.
        const fuente: Record<string, number> = {
          RESOLUCION: col.res, FECHA_DEFENSA_TEXTO: col.fecha, HORA: col.hora, PRESIDENTE: col.pres, SECRETARIO: col.sec,
          VOCAL: col.voc, TUTOR: col.tut, MODALIDAD: col.mod, TITULO: col.tit, CEDULA_IDENTIDAD: col.ci, REG_UNIV: col.ru,
          ACTA_DEFENSA: col.acta, FECHA_DEFENSA: col.fecha, RESOLUCION_HCC: col.res
        };
        for (const [campo, j] of Object.entries(fuente)) if (j < 0) delete todo[campo];
        if (col.mod < 0 && (config.modalidad ?? '').trim()) todo.MODALIDAD = config.modalidad!.trim();
        if (col.gen < 0) todo.GENERO = ''; // el género se elige a mano en la pantalla
        return todo;
      });
    return { hoja: h.nombre, columnas: filas[0] ? Object.keys(filas[0]) : [], filas, filaEncabezados: cab.i + 1, filaDatos: cab.primera + 1 };
  }
  throw Error('No se encontró la hoja del cronograma (con "APELLIDOS Y NOMBRES" y "PRESIDENTE").');
}
