import { describe, expect, it } from 'vitest';

import type { Permiso } from '../api/tipos';
import { alternarPermiso } from './PanelPersonal';

const ORDEN: Permiso[] = ['ver_panel', 'notas', 'claves', 'guia', 'colacion'];

describe('casillas de permisos del personal', () => {
  it('marcar cualquier permiso también marca "ver el panel"', () => {
    expect(alternarPermiso([], 'guia', ORDEN)).toEqual(['ver_panel', 'guia']);
  });
  it('quitar "ver el panel" quita todos los permisos', () => {
    expect(alternarPermiso(['ver_panel', 'notas', 'claves'], 'ver_panel', ORDEN)).toEqual([]);
  });
  it('quitar otro permiso deja el resto en orden', () => {
    expect(alternarPermiso(['claves', 'ver_panel', 'notas'], 'notas', ORDEN)).toEqual(['ver_panel', 'claves']);
  });
});
