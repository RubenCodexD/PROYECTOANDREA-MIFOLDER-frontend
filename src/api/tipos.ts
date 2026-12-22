/* Forma de las respuestas del backend (ver folder/api/ en el repositorio del backend). Si cambias una respuesta
   en Django, cámbiala también aquí: TypeScript te mostrará todo lo que hay que ajustar. */
import type { Estado, Nivel, Requisito } from '../nucleo/folder';

export interface Usuario {
  id: number;
  nombre: string;
  primerNombre: string;
  email: string;
  registroUniversitario: string;
  /** Celular de 8 dígitos (vacío si no lo escribió). */
  telefono: string;
  rol: Rol;
  /** Nombre del cargo (null para estudiantes). */
  cargo: string | null;
  /** Lo que puede hacer en el panel. El técnico tiene todos; un estudiante, ninguno. */
  permisos: Permiso[];
  /** El técnico le dio una contraseña: debe cambiarla en "Mi cuenta". */
  debeCambiarClave: boolean;
  creado: string;
}

/** "kardex" es el Técnico Académico de Kardex: da permisos al resto del personal. */
export type Rol = 'estudiante' | 'kardex' | 'auxiliar' | 'consultor' | 'becario';
export type Permiso =
  | 'ver_panel'
  | 'notas'
  | 'claves'
  | 'guia'
  | 'colacion'
  | 'recepcion'
  | 'comunicar'
  | 'informes'
  | 'documentos';

export interface Sesion {
  usuario: Usuario | null;
  motivos: Record<string, string>;
  /** ID de cliente de "Ingresar con Google" (null = no está activado). */
  googleClientId?: string | null;
}

/** Lo que Kardex registró en recepción del folder de este estudiante (lo actualiza el personal). */
export interface MiTramite {
  sinRu: boolean;
  /** Kardex todavía no comprobó con el carnet que el R.U. es suyo: no se muestra nada (opcional: un backend anterior no lo envía). */
  sinVincular?: boolean;
  /** Mensajes que el personal dejó en su página, del más nuevo al más viejo (opcional: un backend anterior no lo envía). */
  comunicados?: { id: number; mensaje: string; creado: string; leido: boolean }[];
  recepciones: {
    id: number;
    tipo: TipoFolder;
    tipoNombre: string;
    recibido: string;
    completo: boolean;
    faltan: number;
    total: number;
    despachado: string | null;
    etapa: Etapa;
    etapaTexto: string;
    codigo: string;
    movimientos: { etapa: string; codigo: string; creado: string }[];
    documentos: { titulo: string; estado: 'entregado' | 'no_aplica' | 'falta' }[];
    observaciones: string;
  }[];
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
  /** Folders recibidos y despachados en recepción, por trámite. */
  recepciones: { clave: string; texto: string; recibidos: number; despachados: number }[];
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
  estudiante: {
    id: number;
    nombre: string;
    email: string;
    registroUniversitario: string;
    creado: string;
    celular: string;
    vinculada?: boolean;
    vinculadaPor?: string | null;
    recepciones: { id: number; tipoNombre: string; etapaTexto: string; despachado: string | null }[];
  };
  fila: FilaEstudiante;
  historial: {
    id: number;
    creado: string;
    autor: 'estudiante' | 'kardex';
    /** Quién del personal escribió la nota (null en notas antiguas). */
    autorNombre: string | null;
    texto: string;
    detalle: string;
  }[];
}

/** Una persona del personal de Kardex (lo que ve el técnico en "Personal"). */
export interface Persona {
  id: number;
  nombre: string;
  email: string;
  rol: Rol;
  cargo: string;
  /** Cómo sale su cargo en el pie ('' = el nombre del cargo). */
  cargoTexto: string;
  permisos: Permiso[];
  activo: boolean;
  esTecnico: boolean;
  debeCambiarClave: boolean;
  creado: string;
}

export interface Personal {
  personas: Persona[];
  cargos: { clave: Rol; texto: string; permisosIniciales: Permiso[] }[];
  permisos: { clave: Permiso; texto: string }[];
  cambios: { id: number; creado: string; nombre: string; persona: string; resumen: string }[];
}

/** Convocatoria de la carrera (la publica el personal y la ve todo el mundo). */
export interface Convocatoria {
  id: number;
  titulo: string;
  descripcion: string;
  /** Fecha de cierre AAAA-MM-DD, o null. */
  cierre: string | null;
  cerrada: boolean;
  esPdf: boolean;
  publicado: string;
  /** Solo lo ve el personal. */
  publicadoPor: string | null;
  puedeBorrar: boolean;
}

/** Personal de Kardex que sale en el pie (cambia solo cuando cambia el personal). */
export interface Creditos {
  kardex: { cargo: string; nombre: string }[];
  /** Versión del logo propio de Kardex (null = el logo que trae la página). */
  logo: number | null;
  /** Gestión (año) que sale en el pie. */
  gestion: number;
}

export type TipoFolder = 'azul' | 'naranja' | 'crema_ts' | 'crema_lic';
export type EstadoDocumento = 'entregado' | 'no_aplica' | 'falta';

/** Cuenta de estudiante que dice ser de esta recepción (mismo R.U. y nombre parecido). */
export interface CuentaDeRecepcion {
  id: number;
  nombre: string;
  email: string;
  creado: string;
  vinculada: boolean;
  vinculadaPor: string | null;
}

/** Recepción de un folder (la registra el auxiliar de Kardex). */
export interface Recepcion {
  id: number;
  nombre: string;
  ci: string;
  expedido: string;
  ru: string;
  tipo: TipoFolder;
  tipoNombre: string;
  recibido: string;
  completoDesde: string | null;
  requisito: RequisitoAcademico | null;
  requisitoTexto: string | null;
  despachado: string | null;
  despachadoPor: string | null;
  completo: boolean;
  faltan: number;
  total: number;
  registradoPor: string;
  revisadoPor: string | null;
  actualizado: string;
  /** Sube con cada cambio: se manda al guardar para no borrar lo que guardó otra persona. */
  version?: number;
  cuentas?: CuentaDeRecepcion[];
  /** Dónde está el trámite: kardex, registros, vicerrectorado, listo o entregado. */
  etapa: Etapa;
  etapaTexto: string;
  /** Código de Registros y Admisiones (vacío si aún no lo hay). */
  codigo: string;
  documentos?: { codigo: string; titulo: string; estado: EstadoDocumento }[];
  observaciones?: string;
  /** Celular para avisar (el anotado en la recepción o el de su cuenta). */
  telefono?: string;
  /** Solo el anotado en la recepción (vacío = se usa el de su cuenta). */
  telefonoPropio?: string;
  movimientos?: { etapa: string; codigo: string; nota: string; nombre: string; creado: string }[];
  avisos?: { canal: string; motivo: string; nota: string; nombre: string; creado: string }[];
}

/** Una fila del panel "Comunicar a estudiantes". */
export interface FilaComunicar {
  id: number;
  nombre: string;
  ru: string;
  tipoNombre: string;
  etapa: Etapa;
  etapaTexto: string;
  codigo: string;
  telefono: string;
  entregado: boolean;
  porAvisar: boolean;
  comunicoCodigo: boolean;
  comunicoRecoger: boolean;
  volvio: boolean;
  avisos: { id: number; motivo: string; motivoTexto: string; canal: string; nota: string; nombre: string; creado: string }[];
}
export type FiltroComunicar = 'por_avisar' | 'avisados' | 'volvieron' | 'todos';
export interface ListaComunicar {
  cuentas: Record<FiltroComunicar, number>;
  filas: FilaComunicar[];
}

/** Un estudiante del Excel de inscritos en la pestaña "Comunicar". */
export interface EstudianteComunicar {
  ci: string;
  ru: string;
  nombre: string;
  gestion: string;
  telefono: string;
  tieneCuenta: boolean;
  /** Hay una cuenta con ese R.U., pero Kardex no la vinculó: aún no ve los mensajes. */
  cuentaSinVincular?: boolean;
  folder: { id: number; tipoNombre: string; etapa: Etapa; etapaTexto: string; codigo: string; faltan: string[] } | null;
  comunicados: { id: number; mensaje: string; enPagina: boolean; porWhatsapp: boolean; nombre: string; creado: string; leido: string | null }[];
}
export type FiltroComunicados = 'todos' | 'sin_comunicar' | 'comunicados';
export interface ListaComunicados {
  cuentas: Record<FiltroComunicados, number>;
  pagina: number;
  paginas: number;
  filas: EstudianteComunicar[];
}

export type Etapa = 'kardex' | 'registros' | 'vicerrectorado' | 'listo' | 'entregado';

export interface ListaRecepciones {
  resumen: { total: number; hoy: number; completos: number; pendientes: number; despachados: number };
  tipos: { clave: TipoFolder; texto: string }[];
  expedidos: string[];
  pagina: number;
  paginas: number;
  encontrados: number;
  filas: Recepcion[];
}

export type RequisitoAcademico = 'ts_monografia' | 'ts_directo' | 'licenciatura';

export interface EstadoInscritos {
  total: number;
  archivo: string | null;
  cargado: string | null;
  cargadoPor: string | null;
  omitidas?: number;
}

export interface Inscrito {
  ci: string;
  ru: string;
  nombre: string;
  materias: string;
  gestion: string;
}
