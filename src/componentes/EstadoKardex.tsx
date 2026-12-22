/* "Estado de tu folder en Kardex": lo que el personal registra (recepción, documentos, etapa del trámite,
   código de Registros y Admisiones y entrega). Lo actualiza Kardex; el estudiante solo lo mira. */
import { Link } from 'react-router';

import { useMiTramite, useUsuario } from '../api/consultas';
import './seguir.css';

const fecha = (iso: string) =>
  new Date(iso).toLocaleString('es-BO', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const MARCA = { entregado: '✓', no_aplica: '—', falta: '✗' } as const;
const TEXTO = { entregado: 'Entregado', no_aplica: 'No aplica', falta: 'Falta' } as const;

export function EstadoKardex() {
  const { usuario, esPersonal } = useUsuario();
  const { data } = useMiTramite(!!usuario && !esPersonal);
  if (!usuario || esPersonal || !data) return null;
  if (data.sinRu)
    return (
      <section className="panel estado-kardex no-print">
        <h2>Estado de tu folder en Kardex</h2>
        <p className="muted">
          Agrega tu <strong>registro universitario (R.U.)</strong> en <Link to="/cuenta">Mi cuenta</Link> para ver aquí
          cuándo Kardex recibe tu folder y cómo avanza tu trámite.
        </p>
      </section>
    );
  if (data.sinVincular)
    return (
      <section className="panel estado-kardex no-print">
        <h2>Estado de tu folder en Kardex</h2>
        <p>
          🪪 <strong>Falta un paso:</strong> lleva tu <strong>carnet</strong> a Kardex y pide que vinculen tu cuenta
          ({usuario.email}). Se hace una sola vez, por ejemplo al entregar tu folder.
        </p>
        <p className="muted">
          Así nadie puede ver tu trámite escribiendo tu R.U. Después verás aquí en qué oficina está tu folder, tu código y
          los mensajes de Kardex. Si cambias tu R.U. en <Link to="/cuenta">Mi cuenta</Link>, hay que vincularla otra vez.
        </p>
      </section>
    );
  return (
    <section className="panel estado-kardex no-print">
      <h2>Estado de tu folder en Kardex</h2>
      {!data.recepciones.length ? (
        <p className="muted">
          Kardex todavía no registró la recepción de tu folder. Cuando lo entregues, aquí verás cómo avanza tu trámite.
        </p>
      ) : (
        data.recepciones.map(r => {
          return (
            <div key={r.id} className="estado-folder">
              <div className="estado-cabecera">
                <strong>{r.tipoNombre}</strong>
                <span className={`etiqueta ${r.etapa === 'listo' || r.etapa === 'entregado' ? 'ok' : 'pausa'}`}>
                  {r.etapaTexto}
                </span>
              </div>
              <p className="muted">Recibido el {fecha(r.recibido)}</p>

              {r.etapa === 'listo' && (
                <p className="aviso-ok">
                  📬 <strong>Tu folder ya volvió a Kardex.</strong> Pasa a recogerlo para continuar con tu siguiente
                  trámite.
                </p>
              )}

              {r.codigo && (
                <p className="codigo-seguimiento">
                  Tu código de seguimiento: <b>{r.codigo}</b>
                </p>
              )}

              <details>
                <summary>Ver documentos ({r.total - r.faltan} de {r.total} revisados)</summary>
                <ul className="estado-documentos">
                  {r.documentos.map(d => (
                    <li key={d.titulo} className={`doc-${d.estado}`}>
                      <span aria-hidden="true">{MARCA[d.estado]}</span> {d.titulo} <small>({TEXTO[d.estado]})</small>
                    </li>
                  ))}
                </ul>
              </details>
              {r.movimientos.length > 1 && (
                <details>
                  <summary>Historial de mi trámite</summary>
                  <ul className="estado-documentos">
                    {r.movimientos.map((m, i) => (
                      <li key={i}>
                        {fecha(m.creado)} · {m.etapa}
                        {m.codigo && <small> (código {m.codigo})</small>}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              {r.observaciones && <p className="muted">Observaciones de Kardex: {r.observaciones}</p>}
            </div>
          );
        })
      )}
      <small className="muted">Lo actualiza el personal de Kardex. Se renueva solo cada minuto.</small>
    </section>
  );
}
