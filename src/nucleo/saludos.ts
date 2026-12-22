/* Saludos para el estudiante: cambian en cada ingreso según la hora, el día y si es su primera vez.
   Para agregar frases, escríbelas en estas listas. {n} es su primer nombre. Que no digan "bienvenido/a": así sirven
   para todos. */

const POR_HORA: { hasta: number; frases: string[] }[] = [
  {
    hasta: 5,
    frases: [
      '¿Trasnochando, {n}? El folder te lo agradece.',
      '{n}, a esta hora solo compilan los valientes.',
      'Modo nocturno activado, {n}. Un documento más y a dormir.',
      'Ni el servidor duerme tan tarde, {n}.'
    ]
  },
  {
    hasta: 12,
    frases: [
      '¡Buenos días, {n}! Café cargado, trámite en marcha.',
      'Buen día, {n}. Hoy es buen día para tachar un requisito.',
      '{n} madruga y el folder avanza.',
      'Buenos días, {n}. Las ventanillas ya abren: aprovecha.'
    ]
  },
  {
    hasta: 19,
    frases: [
      '¡Buenas tardes, {n}! ¿Tachamos otro documento?',
      'Buenas tardes, {n}. Tu folder te estaba esperando.',
      '{n}, un pasito esta tarde y mañana falta menos.',
      'Buenas tardes, {n}. Cero errores, cero advertencias.'
    ]
  },
  {
    hasta: 24,
    frases: [
      'Buenas noches, {n}. Revisemos qué falta para mañana.',
      '{n}, cierra el día con un requisito menos.',
      'Buenas noches, {n}. Deja listo el folder y descansa.',
      'Noche tranquila, {n}: ideal para ordenar papeles.'
    ]
  }
];
const SIEMPRE = [
  '¡Qué bueno verte de nuevo, {n}!',
  'Hola, {n}. while (falta > 0) avanzar();',
  '{n}, tu título está más cerca que ayer.',
  'Hola otra vez, {n}. Guardamos todo donde lo dejaste.',
  'git commit -m "{n} sigue avanzando"'
];
/** 0 = domingo. */
const POR_DIA: Record<number, string[]> = {
  0: ['¿Domingo de trámites, {n}? Eso es compromiso.'],
  1: ['Lunes, {n}: semana nueva, documento nuevo.'],
  5: ['¡Por fin viernes, {n}! Deja algo listo antes del descanso.'],
  6: ['Sábado productivo, {n}. Así se hace.']
};
const PRIMERA_VEZ = ['¡Hola, {n}! Tu cuenta está lista. Este es tu recorrido.', 'Hola, mundo. Hola, {n}. Empecemos tu trámite.'];

export function saludosPara(nombre: string, ahora: Date, primeraVez = false): string[] {
  const frases = primeraVez
    ? PRIMERA_VEZ
    : [...POR_HORA.find(x => ahora.getHours() < x.hasta)!.frases, ...SIEMPRE, ...(POR_DIA[ahora.getDay()] ?? [])];
  return frases.map(f => f.replaceAll('{n}', nombre));
}

/** Una frase al azar, distinta de la última que vio. */
export function elegirSaludo(frases: string[], ultima: string | null, azar = Math.random()): string {
  const nuevas = frases.filter(f => f !== ultima);
  const lista = nuevas.length ? nuevas : frases;
  return lista[Math.min(lista.length - 1, Math.floor(azar * lista.length))];
}
