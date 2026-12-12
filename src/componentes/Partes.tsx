/* Piezas pequeñas que se repiten en varias pantallas. */
import { useCatalogo, useUsuario } from '../api/consultas';
import { actualizar, guardadoLocalOK, useEstado } from '../estado/almacen';
import { fechaCorta, hoy, type Modo } from '../nucleo/folder';

/** Aviso del origen de la información (y si no se puede guardar en el navegador). */
export function Banner() {
  const estado = useEstado();
  const ok = guardadoLocalOK.usar();
  return (
    <div className={`callout compact ${estado.mode === 'real' ? 'info' : ''}`}>
      {estado.mode === 'demo' ? (
        <>
          <strong>Modo demostración:</strong> ejemplos ficticios, no realices pagos con ellos.
        </>
      ) : (
        <>
          Según avisos de Kardex de 2026. <strong>Confirma que sigan vigentes.</strong>
        </>
      )}
      {!ok && ' No se puede guardar en este navegador: exporta un respaldo.'}
    </div>
  );
}

/** Cambio entre la guía real y la demostración (solo si hay demostración cargada). */
export function Modos({ alCambiar }: { alCambiar?: () => void }) {
  const estado = useEstado();
  if (!Object.values(estado.demo).some(a => a.length))
    return <span className="tag">Fuentes facilitadas · octubre 2026</span>;
  const elegir = (m: Modo) => {
    actualizar(b => {
      b.mode = m;
    });
    alCambiar?.();
  };
  return (
    <div className="segmented" aria-label="Origen de la información">
      <button className={estado.mode === 'demo' ? 'active' : ''} aria-pressed={estado.mode === 'demo'} onClick={() => elegir('demo')}>
        Demostración
      </button>
      <button className={estado.mode === 'real' ? 'active' : ''} aria-pressed={estado.mode === 'real'} onClick={() => elegir('real')}>
        Mi guía real
      </button>
    </div>
  );
}

/** Días que faltan para el acto de colación (lo pone Kardex en el panel). */
export function AvisoColacion() {
  const { data } = useCatalogo();
  const { esPersonal } = useUsuario();
  const c = data?.colacion;
  const hoyTexto = hoy();
  if (!c?.fecha || esPersonal || c.fecha < hoyTexto) return null;
  const dias = Math.round((Date.parse(c.fecha) - Date.parse(hoyTexto)) / 86400000);
  return (
    <div className="aviso-colacion">
      🎓 {c.texto || 'Acto de colación'}: presenta tus documentos hasta el {fechaCorta(c.fecha)} (
      {dias === 0 ? (
        <strong>¡Hoy es el último día!</strong>
      ) : (
        <>
          faltan <strong>{`${dias} ${dias === 1 ? 'día' : 'días'}`}</strong>
        </>
      )}
      ).
    </div>
  );
}
