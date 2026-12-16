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
  `https://wa.me/591${celular.replace(/\D/g, '')}?text=${encodeURIComponent(mensaje)}`;
