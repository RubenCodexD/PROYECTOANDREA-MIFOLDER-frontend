import { crearAlmacen } from './crearAlmacen';

/** Datos leídos del récord antes de crear la cuenta (para no volver a escribirlos en el registro). */
export const registroPrevio = crearAlmacen<{ ru: string; nombre: string } | null>(null);
