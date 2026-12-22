/* Consultas al backend con TanStack Query.
   TanStack Query guarda en memoria lo que respondió el servidor, evita pedir lo mismo dos veces
   y vuelve a pedirlo cuando algo cambia (por ejemplo, después de iniciar sesión). */
import { useQuery } from '@tanstack/react-query';

import { api } from './cliente';
import type {
  Catalogo,
  Convocatoria,
  Creditos,
  Cuenta,
  MiTramite,
  DetalleEstudiante,
  ListaComunicados,
  ListaComunicar,
  ListaRecepciones,
  Panel,
  Permiso,
  Personal,
  Recepcion,
  Sesion
} from './tipos';

export const claves = {
  sesion: ['sesion'] as const,
  catalogo: ['catalogo'] as const,
  cuenta: ['cuenta'] as const,
  panel: (buscar: string, pagina: number) => ['panel', buscar, pagina] as const,
  estudiante: (id: number) => ['panel', 'estudiante', id] as const,
  personal: ['panel', 'personal'] as const,
  creditos: ['creditos'] as const,
  convocatorias: ['convocatorias'] as const,
  recepciones: (filtro: string) => ['panel', 'recepciones', filtro] as const,
  recepcion: (id: number) => ['panel', 'recepcion', id] as const,
  comunicados: (filtro: string, buscar: string, pagina: number) => ['panel', 'comunicados', filtro, buscar, pagina] as const,
  comunicar: (filtro: string, buscar: string) => ['panel', 'comunicar', filtro, buscar] as const
};

export function useSesion() {
  return useQuery({ queryKey: claves.sesion, queryFn: () => api<Sesion>('GET', 'sesion'), staleTime: 60_000 });
}

/** Atajo: el usuario que inició sesión (o null) y qué puede hacer.
    - esPersonal: técnico, auxiliar, consultor(a) o becario(a) (no ve las ayudas para estudiantes).
    - esTecnico: el Técnico Académico de Kardex (crea al personal y le da permisos).
    - puede('notas'): si tiene ese permiso. El servidor igual lo vuelve a revisar en cada pedido. */
export function useUsuario() {
  const { data, isPending } = useSesion();
  const usuario = data?.usuario ?? null;
  return {
    usuario,
    esPersonal: !!usuario && usuario.rol !== 'estudiante',
    esTecnico: usuario?.rol === 'kardex',
    puede: (permiso: Permiso) => !!usuario?.permisos.includes(permiso),
    cargando: isPending,
    motivos: data?.motivos ?? {}
  };
}

export function useGoogleClientId() {
  return useSesion().data?.googleClientId ?? null;
}

/** Estado del folder en Kardex (solo estudiantes con cuenta); se vuelve a consultar cada minuto. */
export function useMiTramite(activo: boolean) {
  return useQuery({
    queryKey: ['mi-tramite'],
    queryFn: () => api<MiTramite>('GET', 'mi-tramite'),
    enabled: activo,
    refetchInterval: 60_000
  });
}

export function useCatalogo() {
  return useQuery({ queryKey: claves.catalogo, queryFn: () => api<Catalogo>('GET', 'catalogo'), staleTime: 5 * 60_000 });
}

export function useConvocatorias() {
  return useQuery({
    queryKey: claves.convocatorias,
    queryFn: () => api<{ convocatorias: Convocatoria[] }>('GET', 'convocatorias')
  });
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

/** Personal de Kardex para el pie de página (público). */
export function useCreditos() {
  return useQuery({ queryKey: claves.creditos, queryFn: () => api<Creditos>('GET', 'creditos'), staleTime: 10 * 60_000 });
}

export function useRecepciones(filtro: string) {
  return useQuery({
    queryKey: claves.recepciones(filtro),
    queryFn: () => api<ListaRecepciones>('GET', `recepciones?${filtro}`),
    placeholderData: anterior => anterior
  });
}

/** Estudiantes del Excel de inscritos para la pestaña "Comunicar" (20 por página). */
export function useComunicados(filtro: string, buscar: string, pagina: number) {
  return useQuery({
    queryKey: claves.comunicados(filtro, buscar, pagina),
    queryFn: () => api<ListaComunicados>('GET', `comunicados?filtro=${filtro}&buscar=${encodeURIComponent(buscar)}&pagina=${pagina}`),
    placeholderData: anterior => anterior
  });
}

export function useComunicar(filtro: string, buscar: string) {
  return useQuery({
    queryKey: claves.comunicar(filtro, buscar),
    queryFn: () => api<ListaComunicar>('GET', `comunicar?filtro=${filtro}&buscar=${encodeURIComponent(buscar)}`),
    placeholderData: anterior => anterior
  });
}

export function useRecepcion(id: number) {
  return useQuery({
    queryKey: claves.recepcion(id),
    queryFn: () => api<{ recepcion: Recepcion }>('GET', `recepciones/${id}`),
    enabled: Number.isInteger(id) && id > 0
  });
}

export function usePersonal() {
  return useQuery({ queryKey: claves.personal, queryFn: () => api<Personal>('GET', 'personal') });
}

export function useEstudiante(id: number) {
  return useQuery({
    queryKey: claves.estudiante(id),
    queryFn: () => api<DetalleEstudiante>('GET', `panel/estudiantes/${id}`),
    enabled: Number.isInteger(id) && id > 0
  });
}
