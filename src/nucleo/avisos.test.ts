import { describe, expect, it } from 'vitest';

import { celularValido, enlaceWhatsApp, ETAPAS, mensajeAviso, mensajeComunicado, motivosPara } from './avisos';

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

describe('pestaña Comunicar', () => {
  const folder = { etapa: 'kardex' as const, codigo: '', faltan: Array.from({ length: 10 }, (_, i) => `Documento ${i + 1}`) };
  it('ofrece solo los mensajes que corresponden', () => {
    const claves = (f: Parameters<typeof motivosPara>[0]) => motivosPara(f).map(m => m.clave);
    expect(claves(null)).toEqual(['libre']);
    expect(claves(folder)).toEqual(['faltan', 'libre']);
    expect(claves({ etapa: 'listo', codigo: 'RA-1', faltan: [] })).toEqual(['recoger', 'codigo', 'libre']);
    expect(claves({ etapa: 'entregado', codigo: 'RA-1', faltan: [] })).toEqual(['libre']);
  });
  it('escribe los documentos que faltan sin alargarse', () => {
    const m = mensajeComunicado('faltan', 'PEREZ ANA', folder, 'https://x.test');
    expect(m).toContain('- Documento 8\n- y 2 más');
    expect(m).not.toContain('Documento 9');
  });
  it('acepta el celular con o sin +591', () => {
    expect([celularValido('+591 700-12345'), celularValido('70012345'), celularValido('2221111'), celularValido('')]).toEqual([true, true, false, false]);
    expect(enlaceWhatsApp('+591 70012345', 'a')).toBe('https://wa.me/59170012345?text=a');
  });
});
