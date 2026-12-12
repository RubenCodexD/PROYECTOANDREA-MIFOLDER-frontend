import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  combinarCampos,
  crearExcel,
  evaluarCampo,
  generaLista,
  generarDocx,
  leerExcel,
  parseCorrelativos,
  rellenarInformeTus,
  renumera,
  type DatosInforme
} from './documentos';
import { gestionDe } from './record';

const PLANTILLAS = path.resolve(__dirname, '../assets/plantillas');
const leer = (n: string) => {
  const b = fs.readFileSync(path.join(PLANTILLAS, n));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};
const textoDocx = async (datos: Uint8Array) => {
  const JSZip = (await import('jszip')).default;
  const xml = await (await JSZip.loadAsync(datos)).file('word/document.xml')!.async('string');
  return [...xml.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map(m => m[1]).join('');
};

// Un campo de Word tal como lo guarda: inicio, instrucción, separador, resultado y fin.
const campo = (instr: string, resultado = '«X»') =>
  `<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> ${instr} </w:instrText></w:r>` +
  `<w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:rPr><w:b/></w:rPr><w:t>${resultado}</w:t></w:r>` +
  `<w:r><w:fldChar w:fldCharType="end"/></w:r>`;

describe('combinar correspondencia', () => {
  const datos = { POSTULANTE: 'PEREZ QUISPE ANA', GENERO: 'f', FECHA_DEFENSA: 46357, HORA: '10:00:00 am' };

  it('cambia cada campo por su valor y conserva el formato', () => {
    const xml = `<w:p><w:r><w:t>Univ. </w:t></w:r>${campo('MERGEFIELD POSTULANTE \\* Caps')}</w:p>`;
    const r = combinarCampos(xml, datos);
    expect(r).toContain('<w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">Perez Quispe Ana</w:t></w:r>');
    expect(r).not.toContain('fldChar');
  });

  it('IF con un campo adentro (género)', () => {
    const si = `<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText> IF </w:instrText></w:r>${campo('MERGEFIELD GENERO \\* Upper', '«GENERO»')}<w:r><w:instrText> = "F" "a" "o" </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>o</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>`;
    expect(combinarCampos(`<w:p><w:r><w:t>Licenciad</w:t></w:r>${si}</w:p>`, datos)).toMatch(/Licenciad<\/w:t><\/w:r><w:r><w:t xml:space="preserve">a<\/w:t>/);
    expect(combinarCampos(si, { ...datos, GENERO: 'M' })).toContain('>o</w:t>');
  });

  it('fechas de Excel en español y campos que no son de combinación', () => {
    expect(evaluarCampo('MERGEFIELD FECHA_DEFENSA \\@ "dddd" \\* FirstCap', datos)).toBe('Martes');
    expect(evaluarCampo('MERGEFIELD FECHA_DEFENSA \\@ "d \'de\' MMMM \'de\' yyyy"', datos)).toBe('1 de diciembre de 2026');
    expect(evaluarCampo('PAGE', datos)).toBeNull();
    const pagina = campo('PAGE', '3');
    expect(combinarCampos(pagina, datos)).toBe(pagina);
  });

  it('llena el acta real y no deja campos', async () => {
    const r = await generarDocx(leer('acta-defensa.docx'), xml => combinarCampos(xml, {
      ACTA_DEFENSA: 810, MODALIDAD: 'PROYECTO DE GRADO', HORA: '10:00:00 am', FECHA_DEFENSA: 46357, GENERO: 'F',
      POSTULANTE: 'PEREZ QUISPE ANA', CEDULA_IDENTIDAD: '1234567', REG_UNIV: '200012345', PRESIDENTE: 'Lic. Uno',
      SECRETARIO: 'Lic. Dos', VOCAL: 'Lic. Tres', RESOLUCION_HCC: 548, TITULO: 'SISTEMA DE PRUEBA'
    }));
    const t = await textoDocx(r);
    expect(t).not.toContain('«');
    expect(t).toContain('Perez Quispe Ana');
    expect(t).toContain('Martes');
    expect(t).toContain('diciembre');
    expect(t).toContain('Licenciada');
  });
});

describe('informe técnico TUS', () => {
  const base: DatosInforme = {
    plan: 1, informe: '085', fecha: '2026-10-28', nombre: 'PEREZ QUISPE ANA', ci: '1234567', exp: 'LP.',
    ru: '200012345', resConv: '347/2026', resInd: '478/2026', resConval: '', correlativos: ['2256/II/2020', '2257/I/2021'],
    convalidaciones: [], jefeRegistros: 'M. Sc. Lic. Jefe', director: 'M. Sc. Ing. Director', tecnico: 'Lic. Técnica'
  };
  it('1 plan y 2 planes, con el personal de la gestión', async () => {
    const t1 = await textoDocx(await generarDocx(leer('informe-tus-1-plan.docx'), x => rellenarInformeTus(x, base)));
    expect(t1).toContain('085/2026');
    expect(t1).toContain('Lic. Técnica');
    expect(t1).toContain('28 de octubre de 2026');
    expect(t1).not.toMatch(/\{\{/);
    const d2 = { ...base, plan: 2 as const, resConval: '563/2025', convalidaciones: ['1037/2025'] };
    const t2 = await textoDocx(await generarDocx(leer('informe-tus-2-planes.docx'), x => rellenarInformeTus(x, d2)));
    expect(t2).toContain('1037/2025');
    expect(t2).toContain('563/2025');
    await expect(generarDocx(leer('informe-tus-2-planes.docx'), x => rellenarInformeTus(x, { ...d2, convalidaciones: [] }))).rejects.toThrow(/convalidación/);
  });
  it('correlativos', () => {
    expect(generaLista('2256/II/2020', 3)).toEqual(['2256/II/2020', '2257/I/2021', '2258/II/2021']);
    expect(renumera('2256/II/2020\nI/2021\n9999/III/2021 (VERANO)')).toBe('2256/II/2020\n2257/I/2021\n2258/III/2021 (VERANO)');
    expect(parseCorrelativos('II/2020\nI/2021', 100)).toEqual(['100/II/2020', '101/I/2021']);
    expect(gestionDe('III 2011-INVIERNO')).toEqual({ etiqueta: 'III/2011 (INVIERNO)', orden: 20112 });
    expect(gestionDe('APROBADO')).toBeNull();
  });
});

describe('Excel', () => {
  it('lo que se crea se vuelve a leer igual', async () => {
    const hojas = [{ nombre: 'DATOS', filas: [['POSTULANTE', 'ACTA_DEFENSA'], ['PEREZ & QUISPE <ANA>', 810]] }];
    const leido = await leerExcel((await crearExcel(hojas)).buffer as ArrayBuffer);
    expect(leido).toEqual(hojas);
  });
  it('un archivo que no es Excel da un mensaje claro', async () => {
    await expect(leerExcel(new TextEncoder().encode('hola').buffer as ArrayBuffer)).rejects.toThrow(/xlsx/);
  });
});
