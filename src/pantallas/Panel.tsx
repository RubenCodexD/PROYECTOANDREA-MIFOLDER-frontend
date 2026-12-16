import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';

import { api } from '../api/cliente';
import { claves, usePanel, useUsuario } from '../api/consultas';
import type { Catalogo, Colacion, FilaEstudiante, Panel as DatosPanel } from '../api/tipos';
import { Cargando, ErrorConsulta, Errores } from '../componentes/Comunes';
import { fechaCorta } from '../nucleo/folder';

export const ESTADO_TENCIA = { vigente: 'Vigente', por_vencer: 'Por vencer', vencida: 'Vencida' } as const;

export function Panel() {
  const [params, setParams] = useSearchParams();
  const buscar = params.get('buscar') || '';
  const pagina = Number(params.get('pagina')) || 1;
  const { data, error, isPending, isFetching } = usePanel(buscar, pagina);
  const { usuario, esTecnico, puede } = useUsuario();
  if (isPending) return <Cargando />;
  if (error) return <ErrorConsulta error={error} />;
  const r = data.resumen;

  const irA = (b: string, p = 1) => {
    const n = new URLSearchParams();
    if (b) n.set('buscar', b);
    if (p > 1) n.set('pagina', String(p));
    setParams(n);
  };

  return (
    <>
      <span className="eyebrow">{usuario?.cargo ?? 'Personal de Kardex'}</span>
      <h1>Panel</h1>
      {(puede('guia') || esTecnico) && (
        <div className="actions">
          {puede('guia') && (
            <Link className="button primary" to="/editor">
              Editar la guía de requisitos
            </Link>
          )}
          {esTecnico && (
            <Link className="button" to="/panel/personal">
              👥 Personal y permisos
            </Link>
          )}
        </div>
      )}

      {data.claveInicial && (
        <p className="aviso-error">
          ⚠️ {usuario?.debeCambiarClave
            ? 'Todavía usas la contraseña que te dieron.'
            : 'Tu cuenta todavía usa la contraseña de ejemplo.'}{' '}
          <Link to="/cuenta">Cámbiala en Mi cuenta</Link> para que solo tú la conozcas.
        </p>
      )}

      <div className="panel-grid">
        <div className="panel"><b>{r.estudiantes}</b>estudiantes con cuenta</div>
        <div className="panel"><b>{r.entregados}</b>folders entregados</div>
        <div className="panel alerta"><b>{r.enPausa}</b>pausaron su trámite</div>
        <div className="panel alerta"><b>{r.inactivos}</b>sin avanzar hace {r.diasInactivo}+ días</div>
        <div className="panel alerta"><b>{r.vencidas}</b>tenencias vencidas</div>
        <div className="panel"><b>{r.porVencer}</b>tenencias por vencer</div>
        <div className="panel"><b>{r.totalCartas}</b>cartas generadas</div>
        <div className="panel"><b>{r.requisitos}</b>requisitos en la guía</div>
      </div>

      {puede('colacion') && <FormColacion inicial={data.colacion} />}

      <div className="panel" style={{ marginTop: 24 }}>
        <h2>Seguimiento de estudiantes</h2>
        <p className="muted">
          Primero aparecen quienes necesitan atención: pausaron su trámite, no avanzan hace tiempo o se les venció la
          tenencia.
        </p>
        <form
          className="buscador"
          onSubmit={e => {
            e.preventDefault();
            irA(String(new FormData(e.currentTarget).get('buscar') || '').trim());
          }}
        >
          <input type="search" name="buscar" key={buscar} defaultValue={buscar} placeholder="Buscar por nombre, R.U. o correo…" aria-label="Buscar estudiante" />
          <button>Buscar</button>
          {buscar && (
            <button type="button" className="button" onClick={() => irA('')}>
              Ver todos
            </button>
          )}
        </form>
        {!data.filas.length ? (
          <p className="muted">
            {buscar ? `Nadie coincide con "${buscar}".` : 'Todavía no hay estudiantes registrados.'}
          </p>
        ) : (
          <>
            <div className="tabla-scroll" style={{ opacity: isFetching ? 0.6 : 1 }}>
              <table className="tabla">
                <thead>
                  <tr>
                    <th>Estudiante</th>
                    <th>Folder</th>
                    <th>Avance</th>
                    <th>Última actividad</th>
                    <th>Estado</th>
                    <th>Tenencia</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {data.filas.map(f => (
                    <FilaTabla key={f.id} f={f} />
                  ))}
                </tbody>
              </table>
            </div>
            {data.paginas > 1 && (
              <div className="actions" style={{ marginTop: 14, alignItems: 'center' }}>
                <button disabled={data.pagina <= 1} onClick={() => irA(buscar, data.pagina - 1)}>
                  ← Anterior
                </button>
                <span className="muted">
                  Página {data.pagina} de {data.paginas} · {data.encontrados} estudiantes
                </span>
                <button disabled={data.pagina >= data.paginas} onClick={() => irA(buscar, data.pagina + 1)}>
                  Siguiente →
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <div className="cards" style={{ marginTop: 24 }}>
        <TablaConteo titulo="¿Por qué pausan su trámite?" columna="Motivo" filas={data.motivos} unidad="Estudiantes" />
        <TablaConteo titulo="¿En qué folder está cada estudiante?" columna="Folder" filas={data.etapas} unidad="Estudiantes" />
        <TablaConteo titulo="Cartas generadas" columna="Tipo" filas={data.cartas} unidad="Cantidad" />
        <div className="panel">
          <h2>Folders recibidos en Kardex</h2>
          <p className="muted">Los registra el auxiliar en recepción; no dependen de las cuentas de estudiantes.</p>
          <table className="tabla">
            <thead>
              <tr>
                <th>Trámite</th>
                <th>Recibidos</th>
                <th>Despachados</th>
              </tr>
            </thead>
            <tbody>
              {data.recepciones.map(x => (
                <tr key={x.clave}>
                  <td>{x.texto}</td>
                  <td>{x.recibidos}</td>
                  <td>{x.despachados}</td>
                </tr>
              ))}
              <tr>
                <td><b>Total</b></td>
                <td><b>{data.recepciones.reduce((s, x) => s + x.recibidos, 0)}</b></td>
                <td><b>{data.recepciones.reduce((s, x) => s + x.despachados, 0)}</b></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="panel" style={{ marginTop: 24 }}>
        <h2>Últimos cambios en la guía</h2>
        <p className="muted">Quién cambió cada folder, cuándo y qué cambió.</p>
        {!data.cambiosGuia.length ? (
          <p className="muted">Todavía nadie editó la guía.</p>
        ) : (
          <ul className="historial">
            {data.cambiosGuia.map(c => (
              <li key={c.id}>
                <small className="muted">
                  {new Date(c.creado).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' })} · {c.nombre} ·
                  versión {c.version}
                </small>
                <b>{c.nivel}</b>
                <span>{c.resumen}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

export function EstadoEstudiante({ f, largo = false }: { f: FilaEstudiante; largo?: boolean }) {
  if (f.pausa)
    return <span className="etiqueta pausa">⏸️ {largo ? 'En pausa: ' : ''}{f.pausa.motivo}</span>;
  if (f.inactivo) return <span className="etiqueta inactivo">💤 Sin avanzar</span>;
  if (f.entregado && !largo) return <span className="etiqueta ok">📦 Entregó folder</span>;
  return <span className="etiqueta ok">Avanzando</span>;
}

function FilaTabla({ f }: { f: FilaEstudiante }) {
  return (
    <tr className={f.atencion ? 'fila-atencion' : undefined}>
      <td>
        {f.nombre}
        <br />
        <small className="muted">{f.registroUniversitario || 'Sin R.U.'}</small>
      </td>
      <td>{f.nivelNombre || '—'}</td>
      <td>{f.porcentaje}%</td>
      <td>{f.diasTexto}</td>
      <td>
        <EstadoEstudiante f={f} />
      </td>
      <td>
        {f.tencia ? (
          <>
            <span className={`etiqueta ${f.tencia.estado}`}>{ESTADO_TENCIA[f.tencia.estado]}</span>
            <br />
            <small className="muted">hasta {fechaCorta(f.tencia.vence)}</small>
          </>
        ) : (
          <span className="muted">—</span>
        )}
      </td>
      <td>
        <Link to={`/panel/estudiantes/${f.id}`}>Ver</Link>
      </td>
    </tr>
  );
}

function TablaConteo({
  titulo,
  columna,
  unidad,
  filas
}: {
  titulo: string;
  columna: string;
  unidad: string;
  filas: DatosPanel['motivos'];
}) {
  return (
    <div className="panel">
      <h2>{titulo}</h2>
      <table className="tabla">
        <thead>
          <tr>
            <th>{columna}</th>
            <th>{unidad}</th>
          </tr>
        </thead>
        <tbody>
          {filas.map(x => (
            <tr key={x.clave}>
              <td>{x.texto}</td>
              <td>{x.total}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Fecha límite del acto de colación: los estudiantes ven cuántos días les quedan. */
function FormColacion({ inicial }: { inicial: Colacion }) {
  const cliente = useQueryClient();
  const [fecha, setFecha] = useState(inicial.fecha || '');
  const [texto, setTexto] = useState(inicial.texto || '');
  const [hecho, setHecho] = useState('');
  const guardar = useMutation({
    mutationFn: () => api<Colacion>('PUT', 'panel/colacion', { fecha: fecha || null, texto }),
    onSuccess: c => {
      setHecho(c.fecha ? 'Fecha de colación guardada.' : 'Fecha de colación quitada.');
      cliente.setQueryData<Catalogo>(claves.catalogo, a => a && { ...a, colacion: c });
      cliente.invalidateQueries({ queryKey: ['panel'] });
    }
  });
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    setHecho('');
    guardar.mutate();
  };
  return (
    <div className="panel colacion-form">
      <h2>🎓 Acto de colación</h2>
      <p className="muted">
        Los estudiantes verán cuántos días les quedan para presentar sus documentos. Deja la fecha vacía para quitar el
        aviso.
      </p>
      {hecho && <p className="aviso-ok">✓ {hecho}</p>}
      {guardar.error && (
        <div className="aviso-error">
          <Errores error={guardar.error} />
        </div>
      )}
      <form onSubmit={enviar}>
        <div>
          <label htmlFor="fecha">Fecha límite para presentar documentos</label>
          <input type="date" id="fecha" value={fecha} onChange={e => setFecha(e.target.value)} />
        </div>
        <div>
          <label htmlFor="texto">Nombre del acto (opcional)</label>
          <input
            id="texto"
            maxLength={150}
            placeholder="Acto de colación de diciembre"
            value={texto}
            onChange={e => setTexto(e.target.value)}
          />
        </div>
        <button disabled={guardar.isPending}>Guardar</button>
      </form>
    </div>
  );
}
