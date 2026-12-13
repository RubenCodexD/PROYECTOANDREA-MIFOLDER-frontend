/* Mi Folder · Lógica central
   Niveles, estado inicial, validación del estado guardado, avance
   y regla de certificados. Un plan: líneas × 3 + 5, redondeado a la decena superior.
   Dos planes (homologación): líneas × 3, más las materias del plan anterior de 8 en 8 (cada grupo,
   completo o no, son 3 certificados), más 5 extras. No se redondea.
   No usa React: se puede probar sola (folder.test.ts). */

export type Nivel = 'azul' | 'naranja' | 'crema_ts' | 'crema_lic';
export type NivelBase = 'azul' | 'naranja';
export type Modo = 'real' | 'demo';

export const NIVELES: Record<Nivel, { name: string; color: 'blue' | 'orange' | 'cream'; folder: string }> = {
  azul: { name: 'Técnico Superior', color: 'blue', folder: 'Folder azul · Etapa inicial' },
  naranja: { name: 'Licenciatura', color: 'orange', folder: 'Folder naranja · Etapa inicial' },
  crema_ts: { name: 'Modalidad de graduación TS', color: 'cream', folder: 'Folder crema · Técnico Superior' },
  crema_lic: {
    name: 'Modalidad de graduación Licenciatura',
    color: 'cream',
    folder: 'Folder crema · Licenciatura'
  }
};
export const CLAVES_NIVEL = Object.keys(NIVELES) as Nivel[];
export const esNivel = (x: unknown): x is Nivel => typeof x === 'string' && Object.hasOwn(NIVELES, x);

/** Un documento que se pide en un folder (mismos nombres que usa la API). */
export interface Requisito {
  id: string;
  title: string;
  description: string;
  where: string;
  how: string;
  cost: string;
  time: string;
  check: string;
  condition: string;
  validity: '' | 'gestion';
  source: string;
  date: string;
  verified: boolean;
}

export interface Compra {
  quantity: number;
  cost: number;
  total: number;
  lines?: number;
  /** Materias del plan anterior (solo récords con dos planes). */
  homologadas?: number;
  plans?: number[];
}

export interface Tramite {
  screened: boolean;
  delivered: boolean;
  returned: boolean;
  purchase: Compra | null;
}

/** Todo lo que se guarda en el navegador (y el avance que se sube a la cuenta). */
export interface Estado {
  version: 2;
  mode: Modo;
  level: Nivel;
  catalog: Record<Nivel, Requisito[]>;
  demo: Record<Nivel, Requisito[]>;
  progress: Record<string, boolean>;
  excluded: Record<string, boolean>;
  dates: Record<string, string>;
  process: Record<Nivel, string>;
  workflow: Record<NivelBase, Tramite>;
}

const tramiteVacio = (): Tramite => ({ screened: false, delivered: false, returned: false, purchase: null });

export function estadoInicial(): Estado {
  const vacio = <T,>(f: () => T) =>
    Object.fromEntries(CLAVES_NIVEL.map(k => [k, f()])) as Record<Nivel, T>;
  return {
    version: 2,
    mode: 'real',
    level: 'azul',
    catalog: vacio(() => []),
    demo: vacio(() => []),
    progress: {},
    excluded: {},
    dates: {},
    process: vacio(() => ''),
    workflow: { azul: tramiteVacio(), naranja: tramiteVacio() }
  };
}

/* ---------- Documentos que vencen ----------
   'gestion' = vale hasta el 31 de diciembre del año en que se sacó. */
export const VIGENCIAS = ['gestion'] as const;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
export const esFecha = (x: unknown): x is string => typeof x === 'string' && FECHA.test(x);

export function venceEl(fecha: string | undefined, vigencia: string | undefined): string | null {
  if (!(VIGENCIAS as readonly string[]).includes(vigencia ?? '') || !esFecha(fecha)) return null;
  return fecha.slice(0, 4) + '-12-31';
}

/** Hoy en la hora local, como AAAA-MM-DD. */
export function hoy(d = new Date()): string {
  return (
    d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
  );
}

export interface Vigencia {
  end: string;
  days?: number;
  status: 'vigente' | 'por_vencer' | 'vencido';
}

/** Estado de un documento con fecha: vigente, por_vencer (30 días o menos) o vencido. */
export function estadoVigencia(fecha: string | undefined, vigencia: string | undefined, ahora = hoy()): Vigencia | null {
  const end = venceEl(fecha, vigencia);
  if (!end) return null;
  if (ahora > end) return { end, status: 'vencido' };
  const days = Math.round((Date.parse(end) - Date.parse(ahora)) / 86400000);
  return { end, days, status: days <= 30 ? 'por_vencer' : 'vigente' };
}

/* ---------- Validación de lo guardado o importado ---------- */
const CAMPOS = ['id', 'title', 'description', 'where', 'how', 'cost', 'time', 'check', 'source', 'date'] as const;

function requisitoValido(r: unknown, ids: Set<string>): Requisito {
  if (!r || typeof r !== 'object') throw Error('Requisito inválido.');
  const x = r as Record<string, unknown>;
  const o: Record<string, unknown> = {};
  for (const f of CAMPOS) {
    const v = x[f];
    if (typeof v !== 'string' || v.length > 2000) throw Error('Campo inválido: ' + f);
    o[f] = v;
  }
  const id = o.id as string;
  if (!/^[a-zA-Z0-9_-]{1,100}$/.test(id) || ids.has(id) || !(o.title as string).trim())
    throw Error('Identificador inválido, repetido o título vacío.');
  ids.add(id);
  o.verified = x.verified === true;
  o.condition = typeof x.condition === 'string' ? x.condition : '';
  if ((o.condition as string).length > 2000) throw Error('Condición demasiado extensa.');
  o.validity = x.validity === 'gestion' ? 'gestion' : '';
  return o as unknown as Requisito;
}

/** Revisa un estado que viene de afuera (navegador, respaldo o servidor) y devuelve uno limpio. */
export function validar(entrada: unknown): Estado {
  const input = entrada as Record<string, any> | null;
  if (
    !input ||
    ![1, 2].includes(input.version) ||
    !['demo', 'real'].includes(input.mode) ||
    !esNivel(input.level)
  )
    throw Error('Formato de respaldo no compatible.');
  const viejo = input.version === 1,
    s = estadoInicial();
  s.mode = viejo ? 'real' : input.mode;
  s.level = input.level;
  for (const tipo of ['catalog', 'demo'] as const) {
    if (!input[tipo]) throw Error('Falta el catálogo.');
    for (const l of CLAVES_NIVEL) {
      const lista = input[tipo][l];
      if (viejo && lista === undefined) continue;
      if (!Array.isArray(lista) || lista.length > 100) throw Error('Máximo 100 requisitos por folder.');
      const ids = new Set<string>();
      const leidos = lista.map(r => requisitoValido(r, ids));
      s[tipo][l] =
        viejo && tipo === 'catalog'
          ? [...s[tipo][l], ...leidos.filter(r => !s[tipo][l].some(x => x.id === r.id))]
          : leidos;
      if (s[tipo][l].length > 100) throw Error('El catálogo combinado supera 100 requisitos.');
    }
  }
  if (!input.progress || typeof input.progress !== 'object' || Array.isArray(input.progress))
    throw Error('Avance inválido.');
  for (const modo of ['real', 'demo'] as const)
    for (const l of CLAVES_NIVEL)
      for (const r of s[modo === 'real' ? 'catalog' : 'demo'][l]) {
        const k = modo + ':' + l + ':' + r.id;
        if (input.progress[k] === true) s.progress[k] = true;
        if (r.condition && input.excluded?.[k] === true) s.excluded[k] = true;
        const d = input.dates?.[k];
        if (esFecha(d)) s.dates[k] = d;
      }
  for (const l of CLAVES_NIVEL) {
    const p = input.process?.[l];
    if (p !== undefined && (typeof p !== 'string' || p.length > 6000)) throw Error('Proceso inválido.');
    if (p !== undefined && (!viejo || p)) s.process[l] = p;
  }
  for (const base of ['azul', 'naranja'] as const) {
    const w = input.workflow?.[base];
    if (!w) continue;
    const screened = w.screened === true,
      delivered = screened && w.delivered === true,
      returned = delivered && w.returned === true;
    let purchase: Compra | null = null;
    const p = w.purchase;
    const h = Number.isSafeInteger(p?.homologadas) && p.homologadas >= 1 && p.homologadas <= 1000 ? p.homologadas : 0;
    const n = p?.lines;
    const cuadra =
      Number.isSafeInteger(n) && n >= 1 && n <= 1000 && calcularCertificados(n, h).quantity === p?.quantity;
    if (
      p &&
      Number.isInteger(p.quantity) &&
      p.quantity > 0 &&
      p.quantity <= 6010 &&
      (h ? cuadra : p.quantity % 10 === 0) &&
      p.cost === p.quantity * 3 &&
      p.total === p.cost + 10
    ) {
      purchase = { quantity: p.quantity, cost: p.cost, total: p.total };
      if (cuadra) {
        purchase.lines = n;
        if (h) purchase.homologadas = h;
      }
      const planes = p.plans;
      if (
        Array.isArray(planes) &&
        planes.length <= 6 &&
        planes.every((x: unknown) => Number.isInteger(x) && (x as number) >= 1 && (x as number) <= 20)
      )
        purchase.plans = [...new Set<number>(planes)].sort((a, b) => a - b);
    }
    s.workflow[base] = { screened, delivered, returned, purchase };
  }
  return s;
}

/* ---------- Avance ---------- */
export function requisitos(s: Estado, l: Nivel = s.level): Requisito[] {
  return s[s.mode === 'demo' ? 'demo' : 'catalog'][l];
}
export function clave(s: Estado, id: string, l: Nivel = s.level): string {
  return s.mode + ':' + l + ':' + id;
}
export function aplicables(s: Estado, l: Nivel = s.level): Requisito[] {
  return requisitos(s, l).filter(r => !(r.condition && s.excluded[clave(s, r.id, l)]));
}
export function resumen(s: Estado, l: Nivel = s.level) {
  const todos = aplicables(s, l),
    done = todos.filter(r => s.progress[clave(s, r.id, l)]).length;
  return {
    total: todos.length,
    done,
    excluded: requisitos(s, l).length - todos.length,
    percent: todos.length ? Math.round((done / todos.length) * 100) : 0
  };
}

/** Certificados de calificaciones a comprar según las líneas negras del récord.
    `homologadas`: materias del plan anterior, cuando el récord tiene dos planes. */
export function calcularCertificados(lineas: number, homologadas = 0) {
  if (!Number.isSafeInteger(lineas) || lineas < 1 || lineas > 1000)
    throw Error('Ingresa entre 1 y 1000 líneas enteras.');
  if (!Number.isSafeInteger(homologadas) || homologadas < 0 || homologadas > 1000)
    throw Error('Cantidad de materias homologadas no válida.');
  const porLineas = lineas * 3,
    porHomologacion = Math.ceil(homologadas / 8) * 3,
    extras = 5,
    base = porLineas + porHomologacion + extras,
    quantity = homologadas ? base : Math.ceil(base / 10) * 10,
    cost = quantity * 3;
  return {
    lines: lineas,
    homologadas,
    porLineas,
    porHomologacion,
    extras,
    base,
    quantity,
    cost,
    conclusion: 10,
    total: cost + 10
  };
}

/* ---------- Etapas del trámite ---------- */
/** Folder base (azul o naranja) del que depende cada folder. */
export function nivelBase(l: Nivel): NivelBase {
  return l === 'azul' || l === 'crema_ts' ? 'azul' : 'naranja';
}
export function nivelCrema(base: NivelBase): Nivel {
  return base === 'azul' ? 'crema_ts' : 'crema_lic';
}

/** Texto del plan de estudios que hay que pedir en Kardex según el récord. */
export function textoPlanes(planes?: number[]): string {
  if (!planes || !planes.length) return '';
  if (planes.length === 1)
    return `Según tu récord, tu plan de estudios es el ${planes[0]}. Pide su fotocopia legalizada en Kardex.`;
  const ultimo = planes[planes.length - 1];
  return `Según tu récord, cursaste con los planes ${planes.slice(0, -1).join(', ')} y ${ultimo}. Pide en Kardex una fotocopia legalizada de cada uno.`;
}

/** AAAA-MM-DD → DD/MM/AAAA */
export function fechaCorta(d: string): string {
  return d.split('-').reverse().join('/');
}
