/* Convocatorias de la carrera: las ve todo el mundo. El personal de Kardex (los cuatro cargos) también las publica. */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';

import { api } from '../api/cliente';
import { claves, useConvocatorias, useUsuario } from '../api/consultas';
import type { Convocatoria } from '../api/tipos';
import { Cargando, ErrorConsulta, Errores } from '../componentes/Comunes';
import { MAX_MB, prepararConvocatoria } from '../nucleo/convocatorias';
import './convocatorias.css';

/** "2026-12-22" o una fecha con hora → "22 de diciembre de 2026" (sin correrse de día por la zona horaria). */
const fechaLarga = (iso: string) =>
  new Date(iso.slice(0, 10) + 'T12:00:00').toLocaleDateString('es-BO', { day: 'numeric', month: 'long', year: 'numeric' });

export function Convocatorias() {
  const { esPersonal } = useUsuario();
  const { data, error, isPending } = useConvocatorias();
  return (
    <>
      <p className="eyebrow">Carrera de Ingeniería de Sistemas</p>
      <h1>Convocatorias</h1>
      <p className="muted">Convocatorias publicadas por Kardex. Toca una para verla completa.</p>
      {esPersonal && <Publicar />}
      {isPending && <Cargando />}
      {error && <ErrorConsulta error={error} />}
      {data &&
        (data.convocatorias.length ? (
          <div className="convocatorias">
            {data.convocatorias.map(c => (
              <Tarjeta key={c.id} c={c} />
            ))}
          </div>
        ) : (
          <div className="panel" style={{ marginTop: 24 }}>
            <p style={{ margin: 0 }}>Todavía no hay convocatorias publicadas.</p>
          </div>
        ))}
    </>
  );
}

function Tarjeta({ c }: { c: Convocatoria }) {
  const cliente = useQueryClient();
  const borrar = useMutation({
    mutationFn: () => api('DELETE', `convocatorias/${c.id}`),
    onSuccess: () => cliente.invalidateQueries({ queryKey: claves.convocatorias })
  });
  const url = `/api/convocatorias/${c.id}/archivo`;
  return (
    <article className="panel convocatoria">
      <a className="convocatoria-portada" href={url} target="_blank" rel="noopener noreferrer" aria-label={`Ver ${c.titulo}`}>
        <img src={`/api/convocatorias/${c.id}/portada`} alt="" loading="lazy" />
      </a>
      <div className="convocatoria-etiquetas">
        {c.cierre && (
          <span className={`etiqueta${c.cerrada ? ' vencida' : ''}`}>
            {c.cerrada ? 'Cerró' : 'Hasta'} el {fechaLarga(c.cierre)}
          </span>
        )}
      </div>
      <h2>{c.titulo}</h2>
      {c.descripcion && <p className="convocatoria-texto">{c.descripcion}</p>}
      <small className="muted">
        Publicada el {fechaLarga(c.publicado)}
        {c.publicadoPor && ` por ${c.publicadoPor}`}
      </small>
      {borrar.error && (
        <div className="aviso-error">
          <Errores error={borrar.error} />
        </div>
      )}
      <div className="actions">
        <a className="button primary" href={url} target="_blank" rel="noopener noreferrer">
          {c.esPdf ? 'Ver PDF' : 'Ver imagen'} ↗
        </a>
        {c.puedeBorrar && (
          <button
            type="button"
            className="button"
            disabled={borrar.isPending}
            onClick={() => confirm(`¿Borrar la convocatoria "${c.titulo}"? No se puede deshacer.`) && borrar.mutate()}
          >
            {borrar.isPending ? 'Borrando…' : 'Borrar'}
          </button>
        )}
      </div>
    </article>
  );
}

/** Formulario del personal: título, detalle, fecha de cierre y el archivo (PDF o imagen). */
function Publicar() {
  const cliente = useQueryClient();
  const [hecho, setHecho] = useState('');
  const publicar = useMutation({
    mutationFn: async (f: FormData) =>
      api<{ convocatoria: Convocatoria }>('POST', 'convocatorias/publicar', {
        titulo: f.get('titulo'),
        descripcion: f.get('descripcion'),
        cierre: f.get('cierre') || null,
        ...(await prepararConvocatoria(f.get('archivo') as File))
      }),
    onSuccess: r => {
      setHecho(`"${r.convocatoria.titulo}" ya está publicada.`);
      cliente.invalidateQueries({ queryKey: claves.convocatorias });
    }
  });
  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    setHecho('');
    publicar.mutate(new FormData(form), { onSuccess: () => form.reset() });
  };
  return (
    <details className="panel publicar-convocatoria" style={{ marginTop: 24 }}>
      <summary>📢 Publicar una convocatoria</summary>
      <form onSubmit={enviar}>
        <label htmlFor="conv-titulo">Título *</label>
        <input id="conv-titulo" name="titulo" required maxLength={160} autoComplete="off" />
        <label htmlFor="conv-descripcion">Detalle (opcional)</label>
        <textarea id="conv-descripcion" name="descripcion" maxLength={1500} />
        <label htmlFor="conv-cierre">Fecha de cierre (opcional)</label>
        <input id="conv-cierre" name="cierre" type="date" />
        <label htmlFor="conv-archivo">Archivo: PDF (hasta {MAX_MB} MB) o imagen *</label>
        <input id="conv-archivo" name="archivo" type="file" required accept="application/pdf,image/png,image/jpeg,image/webp" />
        <small className="muted">Lo verá todo el mundo: revisa que no tenga datos personales de estudiantes.</small>
        {publicar.error && (
          <div className="aviso-error">
            <Errores error={publicar.error} />
          </div>
        )}
        {hecho && <p className="aviso-ok">✓ {hecho}</p>}
        <div className="actions">
          <button className="button primary" disabled={publicar.isPending}>
            {publicar.isPending ? 'Publicando…' : 'Publicar'}
          </button>
        </div>
      </form>
    </details>
  );
}
