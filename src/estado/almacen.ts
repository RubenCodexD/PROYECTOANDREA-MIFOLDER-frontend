/* Estado del estudiante: guía, documentos marcados, fechas y etapas del trámite.
   - Siempre se guarda en este navegador (localStorage), así funciona sin cuenta.
   - Con sesión iniciada, el avance también se sube a su cuenta (PUT /api/avance).
   - Con la cuenta de Kardex, los cambios de la guía se suben para todos (PUT /api/catalogo/<folder>). */
import { api, ErrorApi } from '../api/cliente';
import type { Catalogo, Pausa, Usuario } from '../api/tipos';
import { CLAVES_NIVEL, estadoInicial, validar, type Estado, type Nivel, type Requisito } from '../nucleo/folder';
import { avisar } from './avisos';
import { crearAlmacen } from './crearAlmacen';

const LLAVE = 'mi-folder-v2';
const LLAVE_DUENO = 'mi-folder-dueno';

function cargarLocal(): { estado: Estado; ok: boolean } {
  try {
    const crudo = localStorage.getItem(LLAVE) || localStorage.getItem('mi-folder-v1');
    return { estado: crudo ? validar(JSON.parse(crudo)) : estadoInicial(), ok: true };
  } catch {
    return { estado: estadoInicial(), ok: false };
  }
}

const inicio = cargarLocal();
export const almacen = crearAlmacen<Estado>(inicio.estado);
/** false si este navegador no deja guardar (modo privado, almacenamiento lleno...). */
export const guardadoLocalOK = crearAlmacen(inicio.ok);
/** Pausa del trámite que el estudiante avisó a Kardex. */
export const pausa = crearAlmacen<Pausa | null>(null);

export const useEstado = () => almacen.usar();
export const leerEstado = () => almacen.leer();

/* ---------- Cuenta y sincronización ---------- */
let usuario: Usuario | null = null;
let esperaAvance: ReturnType<typeof setTimeout> | undefined;
const versiones: Partial<Record<Nivel, number>> = {};
const guiaSincronizada: Partial<Record<Nivel, string | null>> = {};
// "Foto" de un folder para saber si cambió. Se arma siempre con los campos en el mismo orden:
// así no parece un cambio cuando solo cambió el orden de las llaves del JSON.
const CAMPOS_GUIA: (keyof Requisito)[] = [
  'id', 'title', 'description', 'where', 'how', 'cost', 'time', 'check', 'condition', 'validity', 'source', 'date', 'verified'
];
const fotoGuia = (e: Estado, l: Nivel) =>
  JSON.stringify([e.catalog[l].map(r => CAMPOS_GUIA.map(c => r[c] ?? '')), e.process[l]]);

export function avanceParaServidor(e = leerEstado()) {
  return { level: e.level, progress: e.progress, excluded: e.excluded, workflow: e.workflow, dates: e.dates };
}

function guardarLocal(e: Estado) {
  try {
    localStorage.setItem(LLAVE, JSON.stringify(e));
    guardadoLocalOK.poner(true);
  } catch {
    guardadoLocalOK.poner(false);
    avisar('No se pudo guardar. Exporta un respaldo antes de cerrar.');
  }
}

// El avance se sube 0,6 s después del último cambio (así diez clics seguidos son un solo envío).
let avancePendiente = false;
function enviarAvance(alCerrar = false) {
  clearTimeout(esperaAvance);
  if (!avancePendiente || !usuario) return;
  avancePendiente = false;
  api('PUT', 'avance', avanceParaServidor(), { keepalive: alCerrar }).catch((err: Error) =>
    avisar('No se guardó tu avance en tu cuenta: ' + err.message)
  );
}
/** Guarda ya lo que falte del avance (antes de cerrar sesión). Si no se pudo, avisa y sigue. */
export async function guardarPendiente() {
  clearTimeout(esperaAvance);
  if (!avancePendiente || !usuario) return;
  avancePendiente = false;
  await api('PUT', 'avance', avanceParaServidor()).catch((err: Error) => avisar('No se guardó tu avance en tu cuenta: ' + err.message));
}
// Si cierra o recarga la página antes de esos 0,6 s, se envía en ese momento.
window.addEventListener('pagehide', () => enviarAvance(true));
document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && enviarAvance(true));

function subirCambios(e: Estado) {
  if (usuario) {
    avancePendiente = true;
    clearTimeout(esperaAvance);
    esperaAvance = setTimeout(enviarAvance, 600);
  }
  if (!usuario?.permisos.includes('guia')) return;
  for (const l of CLAVES_NIVEL) {
    const foto = fotoGuia(e, l);
    if (foto === guiaSincronizada[l] || versiones[l] === undefined) continue;
    guiaSincronizada[l] = foto;
    api<{ version: number }>('PUT', 'catalogo/' + l, {
      requisitos: e.catalog[l],
      proceso: e.process[l],
      version: versiones[l]
    })
      .then(r => {
        versiones[l] = r.version;
        avisar('Guía actualizada para todos los estudiantes.');
      })
      .catch((err: Error) => {
        // 409: otra persona de Kardex guardó antes. No se reintenta: hay que recargar.
        if (!(err instanceof ErrorApi && err.estado === 409)) guiaSincronizada[l] = null;
        avisar('No se guardó la guía en el servidor: ' + err.message, 12000);
      });
  }
}

/** Cambia el estado. `cambio` recibe una copia que se puede modificar libremente. */
export function actualizar(cambio: (borrador: Estado) => void) {
  const copia = structuredClone(leerEstado());
  cambio(copia);
  almacen.poner(copia);
  guardarLocal(copia);
  subirCambios(copia);
}

/** Reemplaza todo el estado (por ejemplo, al importar un respaldo). */
export function reemplazar(nuevo: Estado) {
  actualizar(b => Object.assign(b, nuevo));
}

/** Borra el avance de este equipo (la guía se conserva). Solo sin sesión: con sesión también borraría el de la cuenta;
    ahí se usa cerrarSesion (salir.ts), que limpia este equipo y conserva la cuenta. */
export function borrarAvance() {
  actualizar(b => {
    const limpio = estadoInicial();
    b.progress = {};
    b.excluded = {};
    b.dates = {};
    b.workflow = limpio.workflow;
  });
}

/** La guía que llegó del servidor reemplaza la copia de este navegador. */
export function ponerGuia(c: Catalogo) {
  const copia = structuredClone(leerEstado());
  for (const l of CLAVES_NIVEL) {
    copia.catalog[l] = c.catalog[l] || [];
    copia.process[l] = c.process[l] || '';
    versiones[l] = c.versiones?.[l];
    guiaSincronizada[l] = fotoGuia(copia, l);
  }
  almacen.poner(copia);
  guardarLocal(copia);
}

/* ---------- Computadora compartida: cada persona ve solo su avance ----------
   El navegador recuerda de quién es el avance guardado ('' = sin cuenta, 'u5' = cuenta 5).
   Si cerró sesión o entra otra cuenta, se borra el avance anterior de este navegador.
   Excepción: si alguien avanzó sin cuenta y luego crea o inicia su cuenta, su avance se conserva. */
function revisarDueno(u: Usuario | null) {
  const yo = u ? 'u' + u.id : '';
  let anterior: string | null = null;
  try {
    anterior = localStorage.getItem(LLAVE_DUENO);
    localStorage.setItem(LLAVE_DUENO, yo);
  } catch {
    /* sin almacenamiento: no hay avance de otra persona que borrar */
  }
  if (anterior !== null && anterior !== yo && !(anterior === '' && u)) {
    const sinCuenta = usuario;
    usuario = null; // borrar el avance local no debe subirse a ninguna cuenta
    borrarAvance();
    usuario = sinCuenta;
  }
}

/** Se llama cada vez que cambia quién inició sesión (al abrir la página, ingresar o salir). */
export async function cambiarCuenta(u: Usuario | null) {
  clearTimeout(esperaAvance);
  usuario = null;
  pausa.poner(null);
  revisarDueno(u);
  if (!u) return;
  const r = await api<{ avance: Partial<Estado> | null; pausa: Pausa | null }>('GET', 'avance');
  pausa.poner(r.pausa);
  if (r.avance) {
    const nuevo = validar({ ...leerEstado(), ...r.avance, version: 2, mode: 'real' });
    almacen.poner(nuevo);
    guardarLocal(nuevo);
  } else {
    // Primera vez con cuenta: se sube lo que ya tenía marcado en este navegador.
    await api('PUT', 'avance', avanceParaServidor());
  }
  usuario = u;
}
