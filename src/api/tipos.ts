/* Forma de las respuestas del backend (ver folder/api/ en el repositorio del backend). Si cambias una respuesta
   en Django, cámbiala también aquí: TypeScript te mostrará todo lo que hay que ajustar. */
import type { Estado, Nivel, Requisito } from '../nucleo/folder';

export interface Usuario {
  id: number;
  nombre: string;
  primerNombre: string;
  email: string;
  registroUniversitario: string;
  rol: 'estudiante' | 'kardex';
  creado: string;
}

export interface Sesion {
  usuario: Usuario | null;
  motivos: Record<string, string>;
}

export interface Colacion {
  fecha: string | null;
  texto: string | null;
}

export interface Catalogo {
  catalog: Record<Nivel, Requisito[]>;
  process: Record<Nivel, string>;
  versiones: Record<Nivel, number>;
  colacion: Colacion;
}

export interface Pausa {
  motivo: string;
  desde: string;
}

export interface RespuestaAvance {
  avance: Pick<Estado, 'level' | 'progress' | 'excluded' | 'workflow' | 'dates'> | null;
  pausa: Pausa | null;
}

export interface Cuenta {
  usuario: Usuario;
  marcados: number;
}

export interface Tencia {
  estado: 'vigente' | 'por_vencer' | 'vencida';
  sacada: string;
  vence: string;
  dias: number;
}

export interface FilaEstudiante {
  id: number;
  nombre: string;
  email: string;
  registroUniversitario: string;
  nivel: Nivel | null;
  nivelNombre: string | null;
  porcentaje: number;
  dias: number;
  diasTexto: string;
  entregado: boolean;
  inactivo: boolean;
  atencion: boolean;
  pausa: Pausa | null;
  tencia: Tencia | null;
}

export interface Conteo {
  clave: string;
  texto: string;
  total: number;
}

export interface Panel {
  resumen: {
    estudiantes: number;
    requisitos: number;
    entregados: number;
    enPausa: number;
    inactivos: number;
    vencidas: number;
    porVencer: number;
    totalCartas: number;
    diasInactivo: number;
  };
  etapas: Conteo[];
  motivos: Conteo[];
  cartas: Conteo[];
  claveInicial: boolean;
  colacion: Colacion;
  cambiosGuia: { id: number; creado: string; nombre: string; nivel: string; version: number; resumen: string }[];
  buscar: string;
  pagina: number;
  paginas: number;
  encontrados: number;
  filas: FilaEstudiante[];
}

export interface DetalleEstudiante {
  estudiante: { id: number; nombre: string; email: string; registroUniversitario: string; creado: string };
  fila: FilaEstudiante;
  historial: { id: number; creado: string; autor: 'estudiante' | 'kardex'; texto: string; detalle: string }[];
}
