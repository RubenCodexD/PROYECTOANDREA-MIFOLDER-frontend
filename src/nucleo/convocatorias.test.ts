import { describe, expect, it } from 'vitest';

import { encajar, problemaDe } from './convocatorias';

const MB = 1024 * 1024;

describe('archivo de una convocatoria', () => {
  it('acepta PDF de hasta 3 MB e imágenes (que después se achican)', () => {
    expect(problemaDe({ type: 'application/pdf', size: 3 * MB })).toBeNull();
    expect(problemaDe({ type: 'image/jpeg', size: 12 * MB })).toBeNull();
  });
  it('explica qué está mal', () => {
    expect(problemaDe({ type: 'application/pdf', size: 3 * MB + 1 })).toMatch(/3 MB/);
    expect(problemaDe({ type: 'image/svg+xml', size: 10 })).toMatch(/PDF o una imagen/);
    expect(problemaDe({ type: 'image/png', size: 21 * MB })).toMatch(/20 MB/);
  });
  it('achica sin deformar y no agranda', () => {
    expect(encajar(4000, 3000, 2000)).toEqual({ ancho: 2000, alto: 1500 });
    expect(encajar(300, 200, 2000)).toEqual({ ancho: 300, alto: 200 });
  });
});
