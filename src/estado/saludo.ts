/* Saludo del ingreso actual. Se elige una vez por ingreso (o al volver a abrir la página) y se recuerda la última
   frase en este navegador para no repetirla. */
import { elegirSaludo, saludosPara } from '../nucleo/saludos';
import type { Usuario } from '../api/tipos';

const LLAVE = 'mi-folder-saludo';
let actual: { usuario: number; frase: string } | null = null;
/** La frase ya se escribió letra por letra: al volver a la pantalla sale completa. */
let escrita = false;

export function nuevoSaludo() {
  actual = null;
  escrita = false;
}

export function saludoDe(u: Usuario): string {
  if (actual?.usuario === u.id) return actual.frase;
  let ultima: string | null = null;
  try {
    ultima = localStorage.getItem(LLAVE);
  } catch {
    /* sin almacenamiento: podría repetirse */
  }
  const ahora = new Date();
  const primeraVez = ahora.getTime() - Date.parse(u.creado) < 10 * 60_000;
  const frase = elegirSaludo(saludosPara(u.primerNombre || u.nombre, ahora, primeraVez), ultima);
  actual = { usuario: u.id, frase };
  escrita = false;
  try {
    localStorage.setItem(LLAVE, frase);
  } catch {
    /* sin almacenamiento */
  }
  return frase;
}

export const saludoEscrito = () => escrita;
export const marcarEscrito = () => {
  escrita = true;
};
