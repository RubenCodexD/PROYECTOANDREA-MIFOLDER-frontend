import { Link } from 'react-router';

import { useUsuario } from '../api/consultas';
import { useEstado } from '../estado/almacen';
import { aplicables, clave, NIVELES } from '../nucleo/folder';

/** "Lo que me falta": lista corta para mostrarla en el celular o imprimirla. */
export function Faltan() {
  const estado = useEstado();
  const { usuario } = useUsuario();
  const l = NIVELES[estado.level],
    todos = aplicables(estado),
    faltan = todos.filter(r => !estado.progress[clave(estado, r.id)]);
  return (
    <>
      <Link className="back no-print" to={`/folder/${estado.level}`}>
        ← Volver a mi folder
      </Link>
      <span className="eyebrow">{l.folder}</span>
      <h1>Lo que me falta</h1>
      <p className="lead">
        {faltan.length ? (
          <>
            Te faltan{' '}
            <strong>
              {faltan.length} de {todos.length}
            </strong>{' '}
            documentos.
          </>
        ) : (
          `Tienes los ${todos.length} documentos.`
        )}
        {usuario && ` · ${usuario.nombre}`}
      </p>
      {faltan.length ? (
        <ol className="faltan-lista">
          {faltan.map(r => (
            <li key={r.id}>
              <strong>{r.title}</strong>
              <span>📍 {r.where}</span>
            </li>
          ))}
        </ol>
      ) : (
        <div className="empty">
          <h3>🎉 ¡No te falta nada!</h3>
          <p>Revisa el orden de tus documentos y lleva tu folder a Kardex.</p>
        </div>
      )}
      <div className="actions no-print">
        <button className="primary" onClick={() => window.print()}>
          🖨️ Imprimir
        </button>
        <Link className="button" to={`/folder/${estado.level}`}>
          Volver a mi folder
        </Link>
      </div>
    </>
  );
}
