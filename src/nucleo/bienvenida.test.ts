import { describe, expect, it } from 'vitest';

import type { MiTramite } from '../api/tipos';
import { estadoInicial, type Requisito } from './folder';
import { calcularRecorrido, paradas } from './recorrido';
import { elegirSaludo, saludosPara } from './saludos';

const requisito = (id: string) => ({ id, title: 'Doc ' + id, condition: '' }) as Requisito;
const estado = () => {
  const e = estadoInicial();
  e.catalog.azul = ['a', 'b', 'c', 'd'].map(requisito);
  return e;
};
const recepcion = (tipo: string, etapa: string) => ({ tipo, etapa, codigo: 'RA-1' }) as MiTramite['recepciones'][number];

describe('saludos', () => {
  it('siempre hay frases, con el nombre puesto, a cualquier hora y día', () => {
    for (let d = 20; d < 27; d++)
      for (let h = 0; h < 24; h++) {
        const frases = saludosPara('Ana', new Date(2026, 11, d, h));
        expect(frases.length).toBeGreaterThan(5);
        expect(frases.every(f => f.includes('Ana') || /Cero errores|avanzar/.test(f)) && !frases.join().includes('{n}')).toBe(true);
      }
  });
  it('cambia con la hora y no repite la última', () => {
    expect(saludosPara('Ana', new Date(2026, 11, 22, 2)).join()).toMatch(/Trasnochando, Ana/);
    expect(saludosPara('Ana', new Date(2026, 11, 22, 10)).join()).not.toMatch(/Trasnochando/);
    for (const azar of [0, 0.5, 0.999, 1]) expect(elegirSaludo(['x', 'y'], 'x', azar)).toBe('y');
    expect(elegirSaludo(['x'], 'x', 0)).toBe('x');
  });
});

describe('recorrido del trámite', () => {
  it('sin entregar, avanza con los documentos marcados', () => {
    const e = estado();
    expect(calcularRecorrido(e)).toMatchObject({ actual: 0, posicion: 0, siguiente: 'Doc a', sinEmpezar: true });
    e.progress['real:azul:a'] = e.progress['real:azul:b'] = true;
    const r = calcularRecorrido(e);
    expect(r).toMatchObject({ actual: 0, hechos: 2, total: 4, siguiente: 'Doc c', sinEmpezar: false, oficial: false });
    expect(r.posicion).toBeCloseTo(0.08);
  });
  it('sigue el folder que tiene avance aunque no sea el elegido', () => {
    const e = estado();
    e.catalog.naranja = [requisito('n'), requisito('m')];
    e.progress['real:naranja:n'] = true;
    expect(calcularRecorrido(e)).toMatchObject({ nivel: 'naranja', hechos: 1 });
  });
  it('usa lo que marcó el estudiante si Kardex aún no lo registró', () => {
    const e = estado();
    e.workflow.azul.delivered = true;
    expect(calcularRecorrido(e, { sinRu: false, recepciones: [] })).toMatchObject({ actual: 1, oficial: false });
    e.workflow.azul.returned = true;
    expect(calcularRecorrido(e).actual).toBe(5);
  });
  it('manda lo que registró Kardex, y primero el folder en camino', () => {
    const e = estado();
    e.workflow.azul.returned = true;
    const etapas = ['kardex', 'registros', 'vicerrectorado', 'listo', 'entregado'];
    etapas.forEach((x, i) =>
      expect(calcularRecorrido(e, { sinRu: false, recepciones: [recepcion('azul', x)] })).toMatchObject({ actual: i + 1, oficial: true, codigo: 'RA-1' })
    );
    const dos = { sinRu: false, recepciones: [recepcion('azul', 'entregado'), recepcion('crema_ts', 'registros')] };
    expect(calcularRecorrido(e, dos)).toMatchObject({ nivel: 'crema_ts', actual: 2 });
  });
  it('al preparar el folder crema empieza un recorrido nuevo', () => {
    const e = estado();
    e.catalog.crema_ts = [requisito('y'), requisito('z')];
    e.progress['real:crema_ts:y'] = true; // el nivel elegido sigue siendo azul
    expect(calcularRecorrido(e, { sinRu: false, recepciones: [recepcion('azul', 'entregado')] })).toMatchObject({ nivel: 'crema_ts', actual: 0 });
    expect(paradas('crema_ts')).toHaveLength(6);
    expect(paradas('azul')[5].titulo).toBe('Folder crema');
  });
});
