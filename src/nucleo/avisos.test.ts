import { describe, expect, it } from 'vitest';

import { enlaceWhatsApp, ETAPAS, mensajeAviso } from './avisos';

describe('avisos al estudiante', () => {
  it('el mensaje del código lleva el código y la página', () => {
    const m = mensajeAviso('codigo', 'PEREZ QUISPE ANA', 'RA-2026/0457', 'https://mi-folder.test');
    expect(m).toContain('Hola Perez Quispe Ana');
    expect(m).toContain('RA-2026/0457');
    expect(m).toContain('https://mi-folder.test');
    expect(mensajeAviso('recoger', 'ANA', '', 'https://x.test')).toContain('pase a recogerlo');
  });
  it('WhatsApp se abre con el 591 y el texto codificado', () => {
    const url = enlaceWhatsApp('7001 2345', 'Hola, ¿qué tal?');
    expect(url).toBe('https://wa.me/59170012345?text=' + encodeURIComponent('Hola, ¿qué tal?'));
  });
  it('las etapas van en el orden del trámite', () => {
    expect(ETAPAS.map(e => e.clave)).toEqual(['kardex', 'registros', 'vicerrectorado', 'listo', 'entregado']);
  });
});
