/* Cerrar sesión sin perder nada: primero se guarda lo que falte del avance en la cuenta. */
import type { QueryClient } from '@tanstack/react-query';

import { api } from '../api/cliente';
import { claves } from '../api/consultas';
import type { Sesion } from '../api/tipos';
import { guardarPendiente } from './almacen';

export async function cerrarSesion(cliente: QueryClient) {
  await guardarPendiente();
  await api('DELETE', 'sesion');
  // Al quedar sin usuario, Sincronizar borra el avance de este navegador (el de la cuenta se conserva).
  cliente.setQueryData<Sesion>(claves.sesion, a => ({ motivos: a?.motivos ?? {}, googleClientId: a?.googleClientId, usuario: null }));
  cliente.removeQueries({ queryKey: ['panel'] });
  cliente.removeQueries({ queryKey: ['mi-tramite'] });
  cliente.removeQueries({ queryKey: claves.cuenta });
}
