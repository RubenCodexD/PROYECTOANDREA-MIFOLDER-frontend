/* Consultas al backend con TanStack Query.
   TanStack Query guarda en memoria lo que respondió el servidor, evita pedir lo mismo dos veces
   y vuelve a pedirlo cuando algo cambia (por ejemplo, después de iniciar sesión). */
import { useQuery } from '@tanstack/react-query';

import { api } from './cliente';
import type { Catalogo, Cuenta, DetalleEstudiante, Panel, Sesion } from './tipos';

export const claves = {
  sesion: ['sesion'] as const,
  catalogo: ['catalogo'] as const,
  cuenta: ['cuenta'] as const,
  panel: (buscar: string, pagina: number) => ['panel', buscar, pagina] as const,
  estudiante: (id: number) => ['panel', 'estudiante', id] as const
};

export function useSesion() {
  return useQuery({ queryKey: claves.sesion, queryFn: () => api<Sesion>('GET', 'sesion'), staleTime: 60_000 });
}

/** Atajo: el usuario que inició sesión (o null) y si es personal de Kardex. */
export function useUsuario() {
  const { data, isPending } = useSesion();
  const usuario = data?.usuario ?? null;
  return { usuario, esKardex: usuario?.rol === 'kardex', cargando: isPending, motivos: data?.motivos ?? {} };
}

export function useCatalogo() {
  return useQuery({ queryKey: claves.catalogo, queryFn: () => api<Catalogo>('GET', 'catalogo'), staleTime: 5 * 60_000 });
}

export function useCuenta() {
  return useQuery({ queryKey: claves.cuenta, queryFn: () => api<Cuenta>('GET', 'cuenta') });
}

export function usePanel(buscar: string, pagina: number) {
  return useQuery({
    queryKey: claves.panel(buscar, pagina),
    queryFn: () => api<Panel>('GET', `panel?buscar=${encodeURIComponent(buscar)}&pagina=${pagina}`),
    placeholderData: anterior => anterior
  });
}

export function useEstudiante(id: number) {
  return useQuery({
    queryKey: claves.estudiante(id),
    queryFn: () => api<DetalleEstudiante>('GET', `panel/estudiantes/${id}`),
    enabled: Number.isInteger(id) && id > 0
  });
}
