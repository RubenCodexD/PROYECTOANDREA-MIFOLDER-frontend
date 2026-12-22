import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import type { Recepcion } from '../api/tipos';
import { documentosEntregados, parrafoConformidad } from './conformidad';
import { crearExcel, generarDocxUnido, leerExcel, type Hoja } from './documentos';
import { comoNombre, cronogramaDeExcel, horaTexto, inscritosDeExcel, type ConfigDefensa } from './listas';

const leer = (n: string) => {
  const b = fs.readFileSync(path.resolve(__dirname, '../assets/plantillas', n));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};
const config: ConfigDefensa = {
  fechaMemo: '1 de diciembre de 2026', fechaResolucion: '24/11/2026', gestion: '2026', prefijoPresidente: 'P',
  prefijoSecretario: 'S', prefijoVocal: 'V', prefijoTutor: 'T', nroInicial: 14, nroInicialTutor: 4
};
const cronograma: Hoja = {
  nombre: '4TA DEFENSA GRADO',
  filas: [
    ['CRONOGRAMA'],
    [],
    ['N°', 'ACTA DEFENSA', 'RESOLUCION HCC', 'HORA', 'FECHA DEFENSA', 'CEDULA DE IDENTIDAD ', 'REG. UNIV.', 'APELLIDOS Y NOMBRES (POSTULANTE)', 'PRESIDENTE TRIBUNAL', 'SECRETARIO\r\nDOCENTE', 'VOCAL\r\nDOCENTE', 'TUTOR', 'MODALIDAD ', 'TITULO DE TRABAJO DE GRADO ', 'RES. HCC APR. PERFIL'],
    [1, 810, 548, 0.4166666666666667, 46357, 1234567, 200012345, 'PEREZ QUISPE ANA', 'M. SC. LIC. ING. UNO DOS', 'LIC. TRES CUATRO', 'LIC. CINCO SEIS', 'LIC. SIETE OCHO', 'PROYECTO DE GRADO', 'SISTEMA DE PRUEBA', '1/2025'],
    [2, 811, 549, 0.4444444444444444, 46357, 7654321, 200054321, 'MAMANI ROJAS JUAN', 'LIC. A', 'LIC. B', 'LIC. C', 'LIC. D', 'TESIS DE GRADO', 'OTRO SISTEMA', '2/2025']
  ]
};

describe('lista de inscritos', () => {
  it('lee carnet, R.U., nombres y materias', async () => {
    const x = await crearExcel([{ nombre: 'Sheet1', filas: [['LISTA'], ['#', 'CARNET', 'R.U.', 'NOMBRES', 'MATERIAS', 'GESTION'], [1, 1234567, 200012345, 'PEREZ QUISPE ANA', 'TGR-956 -', 'II 2026'], [2, '', '', '', '', '']] }]);
    expect(inscritosDeExcel(await leerExcel(x.buffer as ArrayBuffer))).toEqual([
      { ci: '1234567', ru: '200012345', nombre: 'PEREZ QUISPE ANA', materias: 'TGR-956 -', gestion: 'II 2026', telefono: '' }
    ]);
    const conCelular = [['CARNET', 'R.U.', 'NOMBRES', 'CELULAR'], ['1234567 LP', 200012345, 'PEREZ QUISPE ANA', 70012345]];
    expect(inscritosDeExcel([{ nombre: 'x', filas: conCelular }])[0]).toMatchObject({ ci: '1234567', telefono: '70012345' });
    expect(() => inscritosDeExcel([{ nombre: 'x', filas: [['otra cosa']] }])).toThrow('CARNET');
  });
});

describe('cronograma de defensa', () => {
  const r = cronogramaDeExcel([cronograma], config);
  it('arma los campos de la hoja DATOS', () => {
    expect(r.filas).toHaveLength(2);
    expect(r.filas[0]).toMatchObject({
      MEMO_NRO_P: 'P14-014', MEMO_NRO_S: 'S14-014', MEMO_NRO_V: 'V14-014', MEMO_NRO_T: 'T4-004',
      RESOLUCION: '548/2026', HORA: '10:00:00 am', FECHA_DEFENSA_TEXTO: 'martes 1 de diciembre de 2026',
      PRESIDENTE: 'M. Sc. Lic. Ing. Uno Dos', POSTULANTE: 'PEREZ QUISPE ANA', ACTA_DEFENSA: 810, GENERO: ''
    });
    expect(r.filas[1]).toMatchObject({ MEMO_NRO_P: 'P15-015', HORA: '10:40:00 am' });
  });
  it('horas y nombres', () => {
    expect(horaTexto(0.625)).toBe('15:00:00 pm');
    expect(comoNombre('LIC. ING. JUAN')).toBe('Lic. Ing. Juan');
  });
  it('un solo Word con todos, sin campos ni identificadores repetidos', async () => {
    const JSZip = (await import('jszip')).default;
    for (const p of ['acta-defensa', 'memo-presidente', 'memo-secretario', 'memo-tutor', 'memo-vocal']) {
      const d = await generarDocxUnido(leer(p + '.docx'), r.filas.map(f => ({ ...f, GENERO: 'F' })));
      const xml = await (await JSZip.loadAsync(d)).file('word/document.xml')!.async('string');
      expect(xml).not.toContain('«');
      expect(xml).not.toContain('fldChar');
      expect(xml).toContain(p === 'acta-defensa' ? 'Perez Quispe Ana' : 'PEREZ QUISPE ANA');
      expect(xml).toContain(p === 'acta-defensa' ? 'Mamani Rojas Juan' : 'MAMANI ROJAS JUAN');
      const ids = [...xml.matchAll(/<wp:docPr\b[^>]*?\sid="(\d+)"/g)].map(m => m[1]);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});

describe('carta de conformidad', () => {
  const r = {
    nombre: 'PEREZ QUISPE ANA', ci: '1234567', expedido: 'LP', ru: '200012345', tipoNombre: 'Técnico Superior',
    requisitoTexto: 'con monografía', recibido: '2026-12-13T14:05:00Z',
    documentos: [{ codigo: 'a', titulo: 'Carta', estado: 'entregado' }, { codigo: 'b', titulo: 'Otro', estado: 'no_aplica' }]
  } as unknown as Recepcion;
  it('lleva los datos y solo lo entregado', () => {
    expect(parrafoConformidad(r, 2026)).toContain('PEREZ QUISPE ANA, con C.I. N° 1234567 LP');
    expect(parrafoConformidad(r, 2026)).toContain('gestión 2026');
    expect(parrafoConformidad(r, 2026)).toContain('Técnico Superior (con monografía)');
    expect(documentosEntregados(r)).toEqual(['Carta']);
  });
});

describe('cronograma de diplomado (encabezados distintos, datos en otra fila)', () => {
  const diplomado: Hoja = {
    nombre: 'diplomado',
    filas: [
      [null, null, null, 'LECTURA MODALIDAD VIA DIPLOMADO'],
      [],
      [],
      ['N°', 'NUMERO ACTA', 'RESOLUCION HCC\r\n24/11/2026', 'APELLIDOS Y NOMBRES', 'REGISTRO UNIVERSITARIO', 'CEDULA IDENTIDAD', 'CELULAR', 'FECHA', 'HORAS', 'PRESIDENTE', 'DOCENTE TRIBUNAL EVALUADOR 1', 'DOCENTE TRIBUNAL EVALUADOR 2', 'TEMA', 'RESOLUCION HCC APROBACION TEMA PERFIL'],
      [1, 854, 611, 'PEREZ QUISPE ANA', 200012345, '1234567 LP', 70000000, 46373, 0.6666666666666666, 'M. SC. LIC. UNO DOS', 'M. SC. LIC. TRES CUATRO', 'M. SC. ING. CINCO SEIS', 'UN TEMA', '108/2026']
    ]
  };

  it('reconoce las variantes y deja fuera lo que no existe (tutor, modalidad)', () => {
    const r = cronogramaDeExcel([diplomado], config);
    expect(r.filas).toHaveLength(1);
    expect(r.columnas).toEqual(expect.arrayContaining(['POSTULANTE', 'PRESIDENTE', 'SECRETARIO', 'VOCAL', 'ACTA_DEFENSA', 'HORA']));
    expect(r.columnas).not.toContain('TUTOR');
    expect(r.columnas).not.toContain('MODALIDAD');
    const f = r.filas[0];
    expect([f.ACTA_DEFENSA, f.RESOLUCION, f.HORA, f.SECRETARIO, f.VOCAL, f.TITULO]).toEqual([854, '611/2026', '16:00:00 pm', 'M. Sc. Lic. Tres Cuatro', 'M. Sc. Ing. Cinco Seis', 'UN TEMA']);
    expect([r.filaEncabezados, r.filaDatos]).toEqual([4, 5]);
  });

  it('usa la celda de inicio que se indique', () => {
    expect(cronogramaDeExcel([diplomado], { ...config, celdaInicio: 'A5' }).filas).toHaveLength(1);
    expect(cronogramaDeExcel([diplomado], { ...config, celdaInicio: '5' }).filaDatos).toBe(5);
    expect(() => cronogramaDeExcel([diplomado], { ...config, celdaInicio: 'zzz' })).toThrow(/A5/);
    expect(() => cronogramaDeExcel([diplomado], { ...config, celdaInicio: 'A30' })).toThrow(/APELLIDOS/);
  });
});
