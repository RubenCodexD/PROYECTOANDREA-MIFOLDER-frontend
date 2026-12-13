import { useEffect, useState, type CSSProperties } from 'react';

import { calcularCertificados } from '../nucleo/folder';

const sinMovimiento = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Número que "corre" desde 0 hasta su valor. */
export function Contador({ valor }: { valor: number }) {
  const [mostrado, setMostrado] = useState(() => (sinMovimiento() || !valor ? valor : 0));
  useEffect(() => {
    if (sinMovimiento() || !valor) {
      setMostrado(valor);
      return;
    }
    const dur = Math.min(1400, 500 + valor * 12),
      t0 = performance.now();
    let id = 0;
    const paso = (t: number) => {
      const k = Math.min(1, (t - t0) / dur);
      setMostrado(Math.round(valor * (1 - Math.pow(1 - k, 3))));
      if (k < 1) id = requestAnimationFrame(paso);
    };
    id = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(id);
  }, [valor]);
  return <b>{mostrado.toLocaleString('es-BO')}</b>;
}

/** Anillo de progreso con el porcentaje en el centro. */
export function Anillo({ porcentaje, tamano = '', etiqueta = '' }: { porcentaje: number; tamano?: '' | 'lg'; etiqueta?: string }) {
  const p = Math.max(0, Math.min(100, Number(porcentaje) || 0));
  return (
    <div
      className={`ring ${tamano}`}
      data-percent={p}
      style={{ '--p': p } as CSSProperties}
      role="img"
      aria-label={`${p}% ${etiqueta || 'completado'}`}
    >
      <svg viewBox="0 0 36 36" aria-hidden="true">
        <circle className="ring-bg" cx="18" cy="18" r="15.9" />
        <circle className="ring-fg" cx="18" cy="18" r="15.9" pathLength={100} />
      </svg>
      <span>
        <Contador valor={p} />%
      </span>
    </div>
  );
}

/** Cantidad de certificados a comprar y dónde. (La regla de cálculo vive en nucleo/folder.ts.) */
export function ResultadoCompra({
  cantidad,
  lineas,
  homologadas
}: {
  cantidad: number;
  lineas?: number;
  homologadas?: number;
}) {
  const v = lineas && homologadas ? calcularCertificados(lineas, homologadas) : null;
  return (
    <>
      <strong className="purchase-big">
        <Contador valor={cantidad} /> certificados de calificaciones
      </strong>
      {v && (
        <p className="muted">
          Récord con dos planes: {v.porLineas} por las {v.lines} líneas + {v.porHomologacion} por homologación (
          {v.homologadas} materias del plan anterior, de 8 en 8) + {v.extras} extras = {v.quantity}.
        </p>
      )}
      <p className="calc-where">
        📍 Cómpralos en la <strong>ventanilla de venta de valores</strong> (donde se compran timbres).
      </p>
    </>
  );
}
