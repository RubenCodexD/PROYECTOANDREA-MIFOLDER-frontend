import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';

import { api } from '../api/cliente';
import { claves, useEstudiante, useUsuario } from '../api/consultas';
import type { DetalleEstudiante } from '../api/tipos';
import { Cargando, ErrorConsulta, Errores } from '../componentes/Comunes';
import { BotonVincular } from '../componentes/CuentaVinculada';
import { fechaCorta } from '../nucleo/folder';
import { ESTADO_TENCIA, EstadoEstudiante } from './Panel';

const fechaHora = (iso: string) =>
  new Date(iso).toLocaleString('es-BO', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export function PanelEstudiante() {
  const id = Number(useParams().id);
  const { data, error, isPending } = useEstudiante(id);
  if (isPending) return <Cargando />;
  if (error) return <ErrorConsulta error={error} />;
  return <Detalle d={data} />;
}

function Detalle({ d }: { d: DetalleEstudiante }) {
  const cliente = useQueryClient();
  const { puede } = useUsuario();
  const e = d.estudiante,
    f = d.fila;
  const [claveNueva, setClaveNueva] = useState('');
  const [hecho, setHecho] = useState('');
  const recargar = () => {
    cliente.invalidateQueries({ queryKey: claves.estudiante(e.id) });
    cliente.invalidateQueries({ queryKey: ['panel'], exact: false });
  };
  const nota = useMutation({
    mutationFn: (detalle: string) => api('POST', `panel/estudiantes/${e.id}/notas`, { detalle }),
    onSuccess: () => {
      setHecho('Nota guardada.');
      recargar();
    }
  });
  const clave = useMutation({
    mutationFn: () => api<{ clave: string }>('POST', `panel/estudiantes/${e.id}/clave`),
    onSuccess: r => {
      setClaveNueva(r.clave);
      recargar();
    }
  });

  const enviarNota = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    setHecho('');
    const form = ev.currentTarget;
    nota.mutate(String(new FormData(form).get('detalle') || ''), { onSuccess: () => form.reset() });
  };

  return (
    <>
      <Link to="/panel">← Volver al panel</Link>
      <span className="eyebrow" style={{ display: 'block', marginTop: 12 }}>
        Seguimiento
      </span>
      <h1>{e.nombre}</h1>

      {claveNueva && (
        <div className="panel clave-nueva">
          <p>🔑 Nueva contraseña de {e.nombre}:</p>
          <b>{claveNueva}</b>
          <p className="muted">
            Díctasela o anótasela. No se volverá a mostrar. Al ingresar, la página le pedirá cambiarla.
          </p>
        </div>
      )}
      {hecho && <p className="aviso-ok">✓ {hecho}</p>}
      {(nota.error || clave.error) && (
        <div className="aviso-error">
          <Errores error={nota.error || clave.error} />
        </div>
      )}

      <div className="cards">
        <div className="panel">
          <h2>Datos</h2>
          <dl className="datos-lista">
            <dt>Correo</dt>
            <dd>{e.email}</dd>
            <dt>R.U.</dt>
            <dd>{e.registroUniversitario || '—'}</dd>
            <dt>Celular</dt>
            <dd>{e.celular || '—'}</dd>
            <dt>Cuenta</dt>
            <dd>
              <span className={`etiqueta ${e.vinculada ? 'ok' : 'pausa'}`}>{e.vinculada ? '✓ Vinculada' : 'Sin vincular'}</span>{' '}
              {e.vinculadaPor && <small className="muted">por {e.vinculadaPor} </small>}
              {(puede('recepcion') || puede('claves')) && !!e.registroUniversitario && (
                <BotonVincular id={e.id} nombre={e.nombre} vinculada={!!e.vinculada} />
              )}
            </dd>
            <dt>Folder</dt>
            <dd>{f.nivelNombre || 'Todavía no eligió'}</dd>
            <dt>En Kardex</dt>
            <dd>
              {e.recepciones.length === 0
                ? 'Aún no recibido en ventanilla'
                : e.recepciones.map(r => (
                    <div key={r.id}>
                      {r.tipoNombre}: <b>{r.despachado ? 'Despachado' : r.etapaTexto}</b>{' '}
                      {puede('recepcion') && <Link to={`/kardex/recepcion/${r.id}`}>Revisar</Link>}
                    </div>
                  ))}
            </dd>
            <dt>Avance</dt>
            <dd>{f.porcentaje}%</dd>
            <dt>Última actividad</dt>
            <dd>{f.diasTexto}</dd>
            <dt>Tenencia</dt>
            <dd>
              {f.tencia ? (
                <>
                  <span className={`etiqueta ${f.tencia.estado}`}>
                    {f.tencia.estado === 'vencida' ? 'Vencida: debe volver a hacer el depósito' : ESTADO_TENCIA[f.tencia.estado]}
                  </span>{' '}
                  <small className="muted">
                    sacada el {fechaCorta(f.tencia.sacada)}, vale hasta el {fechaCorta(f.tencia.vence)}
                  </small>
                </>
              ) : (
                '—'
              )}
            </dd>
            <dt>Estado</dt>
            <dd>
              <EstadoEstudiante f={f} largo />
            </dd>
          </dl>
        </div>

        {(puede('notas') || puede('claves')) && (
          <div className="panel">
            {puede('notas') && (
              <>
                <h2>Agregar una nota</h2>
                <p className="muted">
                  Por ejemplo: "Se le llamó el 3/11, dice que traerá el depósito la próxima semana". El estudiante no
                  ve estas notas.
                </p>
                <form onSubmit={enviarNota}>
                  <textarea name="detalle" rows={4} maxLength={1000} required></textarea>
                  <button style={{ marginTop: 10 }} disabled={nota.isPending}>
                    Guardar nota
                  </button>
                </form>
              </>
            )}
            {puede('claves') && (
              <>
                <h2 style={puede('notas') ? { marginTop: 24 } : undefined}>¿Olvidó su contraseña?</h2>
                <p className="muted">
                  Verifica su carnet antes. Se creará una contraseña nueva y la anterior dejará de funcionar.
                </p>
                <button
                  disabled={clave.isPending}
                  onClick={() => confirm('¿Darle una contraseña nueva a este estudiante?') && clave.mutate()}
                >
                  Darle una contraseña nueva
                </button>
              </>
            )}
          </div>
        )}
      </div>

      <div className="panel" style={{ marginTop: 24 }}>
        <h2>Historial</h2>
        {!d.historial.length ? (
          <p className="muted">Todavía no hay nada registrado.</p>
        ) : (
          <ul className="historial">
            {d.historial.map(s => (
              <li key={s.id}>
                <small className="muted">
                  {fechaHora(s.creado)} ·{' '}
                  {s.autor === 'kardex' ? (s.autorNombre ? `Kardex · ${s.autorNombre}` : 'Kardex') : 'Estudiante'}
                </small>
                <b>{s.texto}</b>
                {s.detalle && <span>{s.detalle}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
