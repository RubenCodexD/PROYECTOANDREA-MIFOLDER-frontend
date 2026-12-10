import { useSyncExternalStore } from 'react';

/** Un valor compartido por toda la página: cualquier componente lo lee con usar() y se
    vuelve a pintar cuando cambia. (Es lo mismo que hacen librerías como Zustand, en 20 líneas.) */
export function crearAlmacen<T>(inicial: T) {
  let valor = inicial;
  const oyentes = new Set<() => void>();
  return {
    leer: () => valor,
    poner(nuevo: T) {
      if (Object.is(nuevo, valor)) return;
      valor = nuevo;
      oyentes.forEach(o => o());
    },
    suscribir(o: () => void) {
      oyentes.add(o);
      return () => oyentes.delete(o);
    },
    usar(): T {
      return useSyncExternalStore(this.suscribir, this.leer);
    }
  };
}
