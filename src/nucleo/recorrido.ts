/* "Mi recorrido": en qué parada está el trámite del estudiante. Manda lo que registró Kardex; si todavía no lo
   registró, se usa lo que el estudiante marcó en su folder. */
import type { MiTramite } from '../api/tipos';
import { ETAPAS } from './avisos';
import { aplicables, clave, CLAVES_NIVEL, nivelBase, resumen, type Estado, type Nivel } from './folder';

export interface Parada {
  icono: string;
  titulo: string;
  /** Qué pasa en esta parada. */
  que: string;
  /** Qué le toca hacer al estudiante. */
  tu: string;
}

export function paradas(nivel: Nivel): Parada[] {
  const crema = nivel.startsWith('crema');
  return [
    {
      icono: '🗂️',
      titulo: 'Reunir',
      que: 'Juntas los documentos que pide tu folder.',
      tu: 'Marca cada documento cuando lo consigas. En "Ver más" está dónde se saca y cuánto cuesta.'
    },
    {
      icono: '🏫',
      titulo: 'Kardex',
      que: 'Entregas el folder en Kardex y lo revisan documento por documento.',
      tu: 'Lleva todo ordenado. Si falta algo, Kardex te lo dirá.'
    },
    {
      icono: '🏛️',
      titulo: 'Registros',
      que: 'Tu folder pasa a Registros y Admisiones, que le da un código de seguimiento.',
      tu: 'Guarda tu código. Con él puedes preguntar por tu trámite.'
    },
    {
      icono: '✍️',
      titulo: 'Vicerrectorado',
      que: 'Tu folder está en Vicerrectorado u otra oficina de la universidad.',
      tu: 'Toca esperar. Aquí verás cuando vuelva a Kardex.'
    },
    {
      icono: '📬',
      titulo: 'Recoger',
      que: 'Tu folder volvió a Kardex.',
      tu: 'Pasa a recogerlo con tu carnet.'
    },
    crema
      ? { icono: '🏁', titulo: 'Completado', que: 'Recogiste tu folder de modalidad de graduación.', tu: 'Consulta en Kardex tu siguiente paso.' }
      : { icono: '🎓', titulo: 'Folder crema', que: 'Recogiste tu folder y empieza la modalidad de graduación.', tu: 'Prepara tu folder crema.' }
  ];
}

export interface Recorrido {
  nivel: Nivel;
  /** Índice de la parada en la que está (0 a 5). */
  actual: number;
  /** Lugar exacto de la carpeta en el camino, de 0 a 1. */
  posicion: number;
  hechos: number;
  total: number;
  /** Primer documento que falta marcar. */
  siguiente: string | null;
  /** true si Kardex registró el folder; false si solo lo marcó el estudiante. */
  oficial: boolean;
  codigo: string;
  /** Todavía no marcó nada ni entregó. */
  sinEmpezar: boolean;
}

const ULTIMA = 5;

/** El folder que está preparando: el crema si ya marcó algo ahí; si no, el elegido, o el que tenga más avance. */
function nivelEnCurso(e: Estado): Nivel {
  const marcados = (l: Nivel) => resumen(e, l).done;
  const crema = CLAVES_NIVEL.find(l => l.startsWith('crema') && marcados(l) > 0);
  if (crema) return crema;
  if (marcados(e.level) > 0 || e.workflow[nivelBase(e.level)].delivered) return e.level;
  const otro = [...CLAVES_NIVEL].sort((a, b) => marcados(b) - marcados(a))[0];
  return marcados(otro) > 0 ? otro : e.level;
}

export function calcularRecorrido(estado: Estado, tramite?: MiTramite): Recorrido {
  const recepciones = tramite?.recepciones ?? [];
  // Primero el folder que está en camino; si no hay, el del nivel que está preparando.
  const enCurso = nivelEnCurso(estado);
  const recepcion = recepciones.find(r => r.etapa !== 'entregado') ?? recepciones.find(r => r.tipo === enCurso);
  const nivel = recepcion?.tipo ?? enCurso;
  const { done: hechos, total } = resumen(estado, nivel);
  const pendiente = aplicables(estado, nivel).find(r => !estado.progress[clave(estado, r.id, nivel)]);

  let actual = 0;
  if (recepcion) actual = ETAPAS.findIndex(e => e.clave === recepcion.etapa) + 1;
  else if (!nivel.startsWith('crema')) {
    const w = estado.workflow[nivelBase(nivel)];
    actual = w.returned ? ULTIMA : w.delivered ? 1 : 0;
  }
  // Mientras reúne documentos, la carpeta avanza hacia Kardex según lo que lleva marcado.
  const posicion = (actual === 0 && total ? (hechos / total) * 0.8 : actual) / ULTIMA;
  return {
    nivel,
    actual,
    posicion,
    hechos,
    total,
    siguiente: pendiente?.title ?? null,
    oficial: !!recepcion,
    codigo: recepcion?.codigo ?? '',
    sinEmpezar: actual === 0 && hechos === 0
  };
}
