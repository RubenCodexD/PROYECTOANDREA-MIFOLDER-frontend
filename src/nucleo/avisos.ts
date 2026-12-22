/* Mensajes que el personal de Kardex envía al estudiante y la dirección de WhatsApp que los abre.
   El mensaje lo envía la persona (WhatsApp se abre con el texto listo); el sistema solo deja constancia. */
import type { Etapa } from '../api/tipos';

export const ETAPAS: { clave: Etapa; corta: string; texto: string }[] = [
  { clave: 'kardex', corta: 'En Kardex', texto: 'En Kardex' },
  { clave: 'registros', corta: 'Registros y Admisiones', texto: 'En Registros y Admisiones' },
  { clave: 'vicerrectorado', corta: 'Vicerrectorado u otra oficina', texto: 'En Vicerrectorado u otra oficina' },
  { clave: 'listo', corta: 'Listo para recoger', texto: 'Volvió a Kardex: puede recogerlo' },
  { clave: 'entregado', corta: 'Entregado', texto: 'Entregado al estudiante' }
];

export type MotivoAviso = 'codigo' | 'recoger';

const primerNombre = (nombre: string) => {
  // El nombre del récord va "APELLIDO APELLIDO NOMBRES": se saluda con el nombre completo para no equivocarse.
  const limpio = nombre.trim().toLowerCase().replace(/\b\p{L}/gu, c => c.toUpperCase());
  return limpio || 'estudiante';
};

export function mensajeAviso(motivo: MotivoAviso, nombre: string, codigo: string, pagina: string): string {
  const saludo = `Hola ${primerNombre(nombre)}, le escribimos de Kardex de la Carrera de Ingeniería de Sistemas (UPEA).`;
  const final = ` Puede ver el estado de su trámite en ${pagina}`;
  return motivo === 'codigo'
    ? `${saludo} Su folder fue enviado a Registros y Admisiones. Su código de seguimiento es ${codigo}.${final}`
    : `${saludo} Su folder ya volvió a Kardex. Por favor pase a recogerlo para continuar con su siguiente trámite.${final}`;
}

/** Dirección que abre WhatsApp con el mensaje listo. `celular` son los 8 dígitos (Bolivia, +591). */
export const enlaceWhatsApp = (celular: string, mensaje: string) =>
  `https://wa.me/591${celular.replace(/\D/g, '').replace(/^591(?=\d{8}$)/, '')}?text=${encodeURIComponent(mensaje)}`;

/** ¿Es un celular boliviano? 8 dígitos que empiezan con 6 o 7 (con o sin +591). */
export const celularValido = (t: string) => /^(591)?[67]\d{7}$/.test(t.replace(/\D/g, ''));

/* ---------- Pestaña "Comunicar": mensajes listos para los estudiantes del Excel ---------- */
export type MotivoComunicado = MotivoAviso | 'faltan' | 'libre';
type FolderComunicar = { etapa: Etapa; codigo: string; faltan: string[] } | null;

/** Los mensajes que tienen sentido para este estudiante; el primero es el más útil ahora. */
export function motivosPara(folder: FolderComunicar): { clave: MotivoComunicado; texto: string }[] {
  const lista: { clave: MotivoComunicado; texto: string }[] = [];
  if (folder?.etapa === 'listo') lista.push({ clave: 'recoger', texto: 'Que venga a recoger su folder' });
  if (folder?.codigo && folder.etapa !== 'entregado') lista.push({ clave: 'codigo', texto: 'Su código de seguimiento' });
  if (folder?.faltan.length && folder.etapa === 'kardex') lista.push({ clave: 'faltan', texto: 'Los documentos que le faltan' });
  return [...lista, { clave: 'libre', texto: 'Escribir otro mensaje' }];
}

export function mensajeComunicado(motivo: MotivoComunicado, nombre: string, folder: FolderComunicar, pagina: string): string {
  if (motivo === 'codigo' || motivo === 'recoger') return mensajeAviso(motivo, nombre, folder?.codigo ?? '', pagina);
  const saludo = `Hola ${primerNombre(nombre)}, le escribimos de Kardex de la Carrera de Ingeniería de Sistemas (UPEA).`;
  if (motivo === 'libre') return `${saludo} `;
  const faltan = folder?.faltan ?? [];
  const lista = faltan.slice(0, 8).map(d => `- ${d}`);
  if (faltan.length > 8) lista.push(`- y ${faltan.length - 8} más`);
  return `${saludo} Para completar su folder todavía falta:\n${lista.join('\n')}\nPuede ver el detalle en ${pagina}`;
}
