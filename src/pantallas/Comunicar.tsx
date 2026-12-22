/* Pestaña "Comunicar" del personal. Tiene dos partes: la lista del Excel (ComunicarLista.tsx) y los folders en
   trámite: quién ya fue avisado (código, venir a recoger), quién ya volvió
   y las observaciones. WhatsApp se abre con el mensaje listo; la persona lo envía y aquí queda constancia. */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';

import { api } from '../api/cliente';
import { useComunicar, useUsuario } from '../api/consultas';
import type { FilaComunicar, FiltroComunicar } from '../api/tipos';
import { Cargando, ErrorConsulta, Errores } from '../componentes/Comunes';
import { enlaceWhatsApp, mensajeAviso, type MotivoAviso } from '../nucleo/avisos';
import { ComunicarLista } from './ComunicarLista';
import { horaRecepcion } from './Recepcion';

const FILTROS: { clave: FiltroComunicar; texto: string }[] = [
  { clave: 'por_avisar', texto: 'Por avisar' },
  { clave: 'avisados', texto: 'Avisados' },
  { clave: 'volvieron', texto: 'Ya volvieron' },
  { clave: 'todos', texto: 'Todos' }
];

type Motivo = MotivoAviso | 'volvio' | 'observacion';

export function Comunicar() {
  const [parte, setParte] = useState<'excel' | 'folders'>('excel');
  return (
    <>
      <span className="eyebrow">Kardex</span>
      <h1>Comunicar a estudiantes</h1>
      <p className="lead">
        Deja un mensaje en la página del estudiante, escríbele por WhatsApp, o las dos cosas. Queda anotado quién avisó.
      </p>
      <div className="filtros-chips partes-comunicar" role="group" aria-label="Parte de la pantalla">
        <button type="button" className={`button${parte === 'excel' ? ' primary' : ''}`} aria-pressed={parte === 'excel'} onClick={() => setParte('excel')}>
          📋 Lista del Excel
        </button>
        <button type="button" className={`button${parte === 'folders' ? ' primary' : ''}`} aria-pressed={parte === 'folders'} onClick={() => setParte('folders')}>
          📁 Folders en trámite
        </button>
      </div>
      {parte === 'excel' ? <ComunicarLista /> : <FoldersEnTramite />}
    </>
  );
}

function FoldersEnTramite() {
  const [filtro, setFiltro] = useState<FiltroComunicar>('por_avisar');
  const [texto, setTexto] = useState('');
  const [buscar, setBuscar] = useState('');
  const { data, error, isPending, isFetching } = useComunicar(filtro, buscar);
  return (
    <>
      <div className="panel">
        <p className="muted" style={{ marginBottom: 12 }}>
          Folders que ya se recibieron: avisa el código o que pueden recogerlo, y anota si el estudiante volvió.
        </p>
        <div className="filtros-chips" role="tablist" aria-label="Qué estudiantes ver">
          {FILTROS.map(f => (
            <button
              key={f.clave}
              type="button"
              role="tab"
              aria-selected={filtro === f.clave}
              className={`button${filtro === f.clave ? ' primary' : ''}`}
              onClick={() => setFiltro(f.clave)}
            >
              {f.texto}
              {data && <> ({data.cuentas[f.clave]})</>}
            </button>
          ))}
        </div>
        <form
          className="buscador"
          onSubmit={e => {
            e.preventDefault();
            setBuscar(texto.trim());
          }}
        >
          <label htmlFor="com-buscar" className="solo-texto">Buscar por nombre, R.U., C.I. o código</label>
          <input id="com-buscar" type="search" value={texto} maxLength={100} onChange={e => setTexto(e.target.value)} placeholder="Buscar por nombre, R.U., C.I. o código…" autoComplete="off" />
          <button className="button">Buscar</button>
        </form>

        {isPending && <Cargando />}
        {error && <ErrorConsulta error={error} />}
        {data && (
          <div style={{ opacity: isFetching ? 0.6 : 1 }}>
            {data.filas.length === 0 ? (
              <p className="muted">
                {filtro === 'por_avisar'
                  ? 'No hay nadie por avisar. Aparecen aquí cuando un folder tiene código de seguimiento o ya está listo para recoger.'
                  : 'No hay estudiantes en esta lista.'}
              </p>
            ) : (
              <ul className="lista-comunicar">
                {data.filas.map(f => (
                  <Fila key={f.id} f={f} />
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </>
  );
}

function Fila({ f }: { f: FilaComunicar }) {
  const cliente = useQueryClient();
  const { puede } = useUsuario();
  const [abierto, setAbierto] = useState(false);
  const [canal, setCanal] = useState('llamada');
  const [nota, setNota] = useState('');
  const [aviso, setAviso] = useState('');
  const numero = f.telefono.replace(/\D/g, '').replace(/^591(?=\d{8}$)/, '');
  const valido = /^[67]\d{7}$/.test(numero);
  const registrar = useMutation({
    mutationFn: (d: { motivo: Motivo; canal?: string; nota?: string }) => api('POST', `recepciones/${f.id}/avisos`, d),
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['panel'] })
  });
  const whatsapp = (motivo: MotivoAviso) => {
    // Se abre WhatsApp con el mensaje listo; después queda constancia de quién avisó.
    window.open(enlaceWhatsApp(numero, mensajeAviso(motivo, f.nombre, f.codigo, window.location.origin)), '_blank', 'noopener,noreferrer');
    registrar.mutate({ motivo, canal: 'whatsapp' });
  };
  const anotar = (e: FormEvent) => {
    e.preventDefault();
    if (!nota.trim()) return;
    registrar.mutate({ motivo: 'observacion', nota }, { onSuccess: () => setNota('') });
  };
  const puedeCodigo = valido && !!f.codigo;
  const puedeRecoger = valido && f.etapa === 'listo';
  return (
    <li className="fila-comunicar">
      <div className="fila-comunicar-cab">
        <div>
          <b>{f.nombre}</b>
          <br />
          <small className="muted">
            R.U. {f.ru} · {f.tipoNombre} · {f.etapaTexto}
            {f.codigo && <> · código <b>{f.codigo}</b></>}
          </small>
        </div>
        <div className="fila-comunicar-estado">
          {(f.codigo || f.comunicoCodigo) && (
            <span className={`etiqueta${f.comunicoCodigo ? '' : ' pausa'}`}>{f.comunicoCodigo ? '✓ Código comunicado' : 'Código sin comunicar'}</span>
          )}
          {(f.etapa === 'listo' || f.comunicoRecoger) && (
            <span className={`etiqueta${f.comunicoRecoger ? '' : ' pausa'}`}>{f.comunicoRecoger ? '✓ Aviso de recoger' : 'Recoger sin avisar'}</span>
          )}
          {f.volvio && <span className="etiqueta">↩ Ya volvió</span>}
          {f.entregado && <span className="etiqueta">Entregado</span>}
        </div>
      </div>

      <div className="actions">
        <button type="button" className="button" disabled={!puedeCodigo || registrar.isPending} onClick={() => whatsapp('codigo')} title={!f.codigo ? 'Primero anota el código en el seguimiento del trámite' : undefined}>
          💬 WhatsApp: su código
        </button>
        <button type="button" className="button" disabled={!puedeRecoger || registrar.isPending} onClick={() => whatsapp('recoger')} title={f.etapa !== 'listo' ? 'Disponible cuando el folder está listo para recoger' : undefined}>
          💬 WhatsApp: venir a recoger
        </button>
        <button type="button" className="button" disabled={f.volvio || registrar.isPending} onClick={() => registrar.mutate({ motivo: 'volvio' })}>
          ↩ Ya volvió
        </button>
        <button type="button" className="button" aria-expanded={abierto} onClick={() => setAbierto(a => !a)}>
          {abierto ? 'Cerrar' : 'Más…'}
        </button>
      </div>
      <small className="muted">
        {valido ? `Celular: ${numero}` : <>Sin celular. {puede('recepcion') ? <><Link to={`/kardex/recepcion/${f.id}`}>Anótalo aquí</Link> o avisa</> : 'Avisa'} de otra forma (en “Más…”).</>}
      </small>
      {registrar.error && (
        <div className="aviso-error">
          <Errores error={registrar.error} />
        </div>
      )}
      {aviso && <p className="aviso-ok">✓ {aviso}</p>}

      {abierto && (
        <div className="fila-comunicar-mas">
          <p className="muted" style={{ marginBottom: 6 }}>Si le avisaste de otra forma (sin WhatsApp), anótalo:</p>
          <div className="actions">
            <label htmlFor={`canal-${f.id}`} className="solo-texto">Cómo le avisaste</label>
            <select id={`canal-${f.id}`} value={canal} onChange={e => setCanal(e.target.value)}>
              <option value="llamada">Por llamada</option>
              <option value="presencial">En persona</option>
              <option value="correo">Por correo</option>
            </select>
            <button type="button" className="button" disabled={!f.codigo || registrar.isPending} onClick={() => registrar.mutate({ motivo: 'codigo', canal }, { onSuccess: () => setAviso('Se anotó que se le comunicó el código.') })}>
              Ya le avisé su código
            </button>
            <button type="button" className="button" disabled={f.etapa !== 'listo' || registrar.isPending} onClick={() => registrar.mutate({ motivo: 'recoger', canal }, { onSuccess: () => setAviso('Se anotó que se le avisó que venga a recoger.') })}>
              Ya le avisé que venga a recoger
            </button>
          </div>
          <form onSubmit={anotar} className="buscador" style={{ marginTop: 10 }}>
            <label htmlFor={`obs-${f.id}`} className="solo-texto">Observación</label>
            <input id={`obs-${f.id}`} value={nota} maxLength={300} onChange={e => setNota(e.target.value)} placeholder="Ej.: no contesta, vendrá el lunes, número equivocado…" autoComplete="off" />
            <button className="button" disabled={!nota.trim() || registrar.isPending}>Guardar observación</button>
          </form>
          {puede('recepcion') && <p style={{ marginTop: 10 }}><Link to={`/kardex/recepcion/${f.id}`}>Abrir el folder y su seguimiento →</Link></p>}
        </div>
      )}

      {f.avisos.length > 0 && (
        <details>
          <summary>Historial ({f.avisos.length})</summary>
          <ul className="historial">
            {f.avisos.map(a => (
              <li key={a.id}>
                <small>{horaRecepcion(a.creado)} · {a.nombre}</small>
                <span>
                  {a.motivoTexto}
                  {a.motivo !== 'volvio' && a.motivo !== 'observacion' && <> · {a.canal}</>}
                  {a.nota && <> · “{a.nota}”</>}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </li>
  );
}
