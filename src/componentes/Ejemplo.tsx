import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { leerImagen, urlEjemplo } from '../utilidades/imagenes';

/** Imagen de ejemplo de un documento (si existe). Al tocarla se ve grande. */
export function Ejemplo({ id, titulo, vacio = null }: { id: string; titulo: string; vacio?: ReactNode }) {
  // undefined = buscando · null = no hay imagen
  const [src, setSrc] = useState<string | null | undefined>(undefined);
  const [grande, setGrande] = useState(false);

  useEffect(() => {
    let vigente = true;
    leerImagen(id).then(guardada => {
      if (!vigente) return;
      if (guardada) return setSrc(guardada);
      const prueba = new Image();
      prueba.onload = () => vigente && setSrc(prueba.src);
      prueba.onerror = () => vigente && setSrc(null);
      prueba.src = urlEjemplo(id);
    });
    return () => {
      vigente = false;
    };
  }, [id]);

  useEffect(() => {
    if (!grande) return;
    const conTecla = (e: KeyboardEvent) => e.key === 'Escape' && setGrande(false);
    document.addEventListener('keydown', conTecla);
    return () => document.removeEventListener('keydown', conTecla);
  }, [grande]);

  if (src === undefined) return null;
  if (src === null) return <>{vacio}</>;
  return (
    <figure className="example-fig">
      <figcaption>📷 Así se ve este documento</figcaption>
      <button type="button" className="example-open" onClick={() => setGrande(true)}>
        <img src={src} alt={`Ejemplo de ${titulo}`} loading="lazy" />
      </button>
      <small className="muted">Ejemplo referencial. Toca la imagen para verla grande.</small>
      {grande &&
        createPortal(
          <div className="lightbox" onClick={() => setGrande(false)}>
            <img src={src} alt={`Ejemplo de ${titulo}`} />
            <button type="button" aria-label="Cerrar">
              ✕
            </button>
          </div>,
          document.body
        )}
    </figure>
  );
}
