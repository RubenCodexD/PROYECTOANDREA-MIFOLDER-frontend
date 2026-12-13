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
}

/** "LISTA DE ESTUDIANTES INSCRITOS CON ASIGNATURAS TOMADAS": #, CARNET, R.U., NOMBRES, MATERIAS, GESTION. */
export function inscritosDeExcel(hojas: Hoja[]): FilaInscrito[] {
  for (const h of hojas) {
    const cab = buscarCabecera(h, c => c.some(x => /CARNET|CEDULA/.test(x)) && c.some(x => /NOMBRE/.test(x)));
    if (!cab) continue;
    const ci = columna(cab.cab, /CARNET|CEDULA/),
      ru = columna(cab.cab, /^R\.?U\.?$|REG.*UNIV/),
      nombre = columna(cab.cab, /NOMBRE/),
      materias = columna(cab.cab, /MATERIA|ASIGNATURA/),
      gestion = columna(cab.cab, /GESTION/);
    if (ru < 0) continue;
    return h.filas
      .slice(cab.i + 1)
      .map(f => ({
        ci: limpio(f?.[ci]),
        ru: limpio(f?.[ru]),
        nombre: limpio(f?.[nombre]),
        materias: materias < 0 ? '' : limpio(f?.[materias]).slice(0, 500),
        gestion: gestion < 0 ? '' : limpio(f?.[gestion])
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

/** Arma los mismos campos que la hoja DATOS (la de combinar correspondencia) a partir del cronograma. */
export function cronogramaDeExcel(hojas: Hoja[], config: ConfigDefensa): { hoja: string; columnas: string[]; filas: Registro[] } {
  for (const h of hojas) {
    const cab = buscarCabecera(h, esCronograma);
    if (!cab) continue;
    const c = cab.cab;
    const col = {
      n: columna(c, /^N[°º O]*$/),
      acta: columna(c, /ACTA/),
      res: columna(c, /^RESOLUCION HCC/),
      hora: columna(c, /^HORA/),
      fecha: columna(c, /FECHA DEFENSA/),
      ci: columna(c, /CEDULA/),
      ru: columna(c, /REG.*UNIV/),
      post: columna(c, /APELLIDOS Y NOMBRES/),
      pres: columna(c, /PRESIDENTE/),
      sec: columna(c, /SECRETARIO/),
      voc: columna(c, /VOCAL/),
      tut: columna(c, /TUTOR/),
      mod: columna(c, /^MODALIDAD/),
      tit: columna(c, /TITULO/),
      gen: columna(c, /GENERO|SEXO/)
    };
    const falta = (['post', 'fecha', 'acta', 'res', 'pres', 'sec', 'voc', 'tut', 'mod', 'tit'] as const).filter(k => col[k] < 0);
    if (falta.length) throw Error('Al cronograma le faltan columnas: ' + falta.join(', ') + '.');
    const celda = (f: Celda[], i: number) => (i < 0 ? null : (f[i] ?? null));
    const filas: Registro[] = h.filas
      .slice(cab.i + 1)
      .filter(f => f && limpio(f[col.post]))
      .map((f, i) => {
        const n = Number(celda(f, col.n)) || i + 1;
        const memo = (prefijo: string, inicial: number) => {
          const nro = inicial + n - 1;
          return `${prefijo}${nro}-${String(nro).padStart(3, '0')}`;
        };
        const fecha = aFecha(celda(f, col.fecha));
        const res = limpio(celda(f, col.res));
        return {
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
          PRESIDENTE: comoNombre(limpio(celda(f, col.pres))),
          SECRETARIO: comoNombre(limpio(celda(f, col.sec))),
          VOCAL: comoNombre(limpio(celda(f, col.voc))),
          TUTOR: comoNombre(limpio(celda(f, col.tut))),
          MODALIDAD: limpio(celda(f, col.mod)),
          TITULO: limpio(celda(f, col.tit)),
          GENERO: limpio(celda(f, col.gen)).toUpperCase(),
          CEDULA_IDENTIDAD: celda(f, col.ci),
          REG_UNIV: celda(f, col.ru),
          ACTA_DEFENSA: celda(f, col.acta),
          FECHA_DEFENSA: celda(f, col.fecha),
          RESOLUCION_HCC: celda(f, col.res)
        };
      });
    return { hoja: h.nombre, columnas: filas[0] ? Object.keys(filas[0]) : [], filas };
  }
  throw Error('No se encontró la hoja del cronograma (con "APELLIDOS Y NOMBRES" y "PRESIDENTE").');
}
