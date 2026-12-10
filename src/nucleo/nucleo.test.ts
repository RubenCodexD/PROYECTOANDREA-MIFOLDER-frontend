/* Pruebas de la lógica central (sin navegador). Se corren con:  npm test */
import { describe, expect, it } from 'vitest';

import { cartaVacia, textoCarta } from './cartas';
import {
  aplicables,
  calcularCertificados,
  estadoInicial,
  estadoVigencia,
  resumen,
  textoPlanes,
  validar,
  venceEl,
  type Requisito
} from './folder';
import { elegibilidad, planesDe, resumir, type PaginaRecord } from './record';

const req = (id: string, extra: Partial<Requisito> = {}): Requisito => ({
  id,
  title: 'Doc ' + id,
  description: 'd',
  where: 'w',
  how: 'h',
  cost: '',
  time: '',
  check: 'c',
  condition: '',
  validity: '',
  source: 's',
  date: '2026-10-14',
  verified: false,
  ...extra
});

describe('certificados', () => {
  it('filas × 3 + 5, redondeado a la decena superior', () => {
    expect(calcularCertificados(1)).toMatchObject({ base: 8, quantity: 10, cost: 30, total: 40 });
    expect(calcularCertificados(10).quantity).toBe(40);
    expect(calcularCertificados(15).quantity).toBe(50);
  });
  it('rechaza cantidades fuera de rango', () => {
    expect(() => calcularCertificados(0)).toThrow();
    expect(() => calcularCertificados(1.5)).toThrow();
    expect(() => calcularCertificados(1001)).toThrow();
  });
});

describe('vigencia de la tencia', () => {
  it('vale hasta el 31 de diciembre del año en que se saca', () => {
    expect(venceEl('2026-03-15', 'gestion')).toBe('2026-12-31');
    expect(venceEl('2026-03-15', '')).toBeNull();
    expect(venceEl('mal', 'gestion')).toBeNull();
  });
  it('vigente, por vencer y vencido', () => {
    expect(estadoVigencia('2026-03-01', 'gestion', '2026-06-01')?.status).toBe('vigente');
    expect(estadoVigencia('2026-03-01', 'gestion', '2026-12-10')).toMatchObject({ status: 'por_vencer', days: 21 });
    expect(estadoVigencia('2025-03-01', 'gestion', '2026-01-02')?.status).toBe('vencido');
  });
});

describe('avance', () => {
  it('no cuenta los requisitos que "no aplican"', () => {
    const s = estadoInicial();
    s.catalog.azul = [req('a'), req('b', { condition: 'Solo si...' }), req('c')];
    s.progress['real:azul:a'] = true;
    s.excluded['real:azul:b'] = true;
    expect(aplicables(s).map(r => r.id)).toEqual(['a', 'c']);
    expect(resumen(s)).toEqual({ total: 2, done: 1, excluded: 1, percent: 50 });
  });
});

describe('validar lo guardado', () => {
  it('limpia marcas de requisitos que no existen y compras inventadas', () => {
    const s = estadoInicial();
    s.catalog.azul = [req('a')];
    const sucio = {
      ...s,
      progress: { 'real:azul:a': true, 'real:azul:no-existe': true },
      dates: { 'real:azul:a': '2026-01-01', 'real:azul:x': '2026-01-01' },
      workflow: {
        azul: { screened: true, delivered: true, returned: false, purchase: { quantity: 7, cost: 21, total: 31 } },
        naranja: { screened: false, delivered: true, returned: true, purchase: null }
      }
    };
    const limpio = validar(JSON.parse(JSON.stringify(sucio)));
    expect(limpio.progress).toEqual({ 'real:azul:a': true });
    expect(limpio.dates).toEqual({ 'real:azul:a': '2026-01-01' });
    expect(limpio.workflow.azul.purchase).toBeNull(); // 7 no es múltiplo de 10
    expect(limpio.workflow.naranja).toMatchObject({ delivered: false, returned: false }); // sin revisión no hay entrega
  });
  it('rechaza respaldos que no son de Mi Folder', () => {
    expect(() => validar({ hola: 1 })).toThrow('Formato de respaldo no compatible.');
    const s = estadoInicial();
    s.catalog.azul = [req('a'), req('a')];
    expect(() => validar(JSON.parse(JSON.stringify(s)))).toThrow('repetido');
  });
});

describe('récord académico', () => {
  it('lee el plan de estudios', () => {
    expect(planesDe('MATERIA P.E. N°4 OTRA P.E. Nº 5')).toEqual([4, 5]);
    expect(planesDe('PLAN DE ESTUDIOS N° 3')).toEqual([3]);
    expect(planesDe('PLAN DE ESTUDIOS 12 materias')).toEqual([]);
    expect(textoPlanes([3])).toContain('es el 3');
    expect(textoPlanes([3, 4])).toContain('planes 3 y 4');
  });
  it('exige que el total coincida y no falten filas', () => {
    const fila = (index: number, level = 8, folio = '1') => ({ index, code: 'SIS-' + index, level, folio, y: index });
    const pagina = (rows: ReturnType<typeof fila>[], total: number | null): PaginaRecord => ({ rows, bands: 3, total, plans: [] });
    const r = resumir([pagina([fila(1, 7), fila(2)], 2)]);
    expect(r).toMatchObject({ bands: 3, maxLevel: 8, total: 2 });
    expect(elegibilidad(r, 'azul').canConfirm).toBe(true);
    expect(elegibilidad(r, 'naranja').canConfirm).toBe(false); // no hay décimo
    expect(() => resumir([pagina([fila(1)], 2)])).toThrow('no coincide');
    expect(() => resumir([pagina([fila(1), fila(1)], 2)])).toThrow('repetidas');
    expect(elegibilidad(resumir([pagina([fila(1, 8, '')], 1)]), 'azul').missing).toBe(1);
  });
});

describe('cartas', () => {
  it('pone textos de reemplazo cuando faltan datos', () => {
    const t = textoCarta({ ...cartaVacia('cert_lic'), date: '1 de enero de 2027' });
    expect(t).toContain('[NOMBRES Y APELLIDOS]');
    expect(t).toContain('NIVEL LICENCIATURA');
    expect(t).toContain('El Alto, 1 de enero de 2027');
  });
});
