import { describe, expect, it } from 'vitest';

import type { Permiso } from '../api/tipos';
import { alternarPermiso } from './PanelPersonal';

const ORDEN: Permiso[] = ['ver_panel', 'notas', 'claves', 'guia', 'colacion', 'recepcion', 'comunicar', 'informes', 'documentos'];

describe('casillas de permisos del personal', () => {
  it.each(['notas', 'claves', 'colacion'] as const)('marcar "%s" también marca "ver el panel" (está dentro del panel)', p => {
    expect(alternarPermiso([], p, ORDEN)).toEqual(ORDEN.filter(x => x === 'ver_panel' || x === p));
  });
  it.each(['guia', 'recepcion', 'comunicar', 'informes', 'documentos'] as const)('marcar "%s" no da acceso al panel', p => {
    expect(alternarPermiso([], p, ORDEN)).toEqual([p]);
  });
  it('quitar "ver el panel" quita solo lo que está dentro del panel', () => {
    expect(alternarPermiso(['ver_panel', 'notas', 'claves', 'recepcion', 'comunicar'], 'ver_panel', ORDEN)).toEqual(['recepcion', 'comunicar']);
  });
  it('quitar otro permiso deja el resto en orden', () => {
    expect(alternarPermiso(['claves', 'ver_panel', 'notas'], 'notas', ORDEN)).toEqual(['ver_panel', 'claves']);
  });
});
