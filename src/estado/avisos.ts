/* Mensajes cortos que aparecen abajo de la pantalla (#notice) y se borran solos. */
import { crearAlmacen } from './crearAlmacen';

export const aviso = crearAlmacen('');
let reloj: ReturnType<typeof setTimeout> | undefined;

/** true justo después de cerrar sesión: las páginas protegidas mandan al inicio, no a "Ingresar". */
export const recienSalio = crearAlmacen(false);

export function avisar(texto: string, ms = 6000) {
  aviso.poner(texto);
  clearTimeout(reloj);
  reloj = setTimeout(() => aviso.poner(''), ms);
}
