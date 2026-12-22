/* Comunicar → "Lista del Excel": los estudiantes salen del Excel de inscritos que sube el Técnico Académico.
   El mensaje se deja en la página del estudiante y/o se abre WhatsApp con el texto listo. */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';

import { api } from '../api/cliente';
import { useComunicados, useUsuario } from '../api/consultas';
import type { EstudianteComunicar, FiltroComunicados } from '../api/tipos';
import { Cargando, ErrorConsulta, Errores } from '../componentes/Comunes';
import { celularValido, enlaceWhatsApp, mensajeComunicado, motivosPara, type MotivoComunicado } from '../nucleo/avisos';
import { CargarInscritos, useInscritos } from './Inscritos';
import { horaRecepcion } from './Recepcion';

const FILTROS: { clave: FiltroComunicados; texto: string }[] = [
  { clave: 'todos', texto: 'Todos' },
  { clave: 'sin_comunicar', texto: 'Sin comunicar' },
  { clave: 'comunicados', texto: 'Ya comunicados' }
];
const MAX_MENSAJE = 1500;

export function ComunicarLista() {
  const { esTecnico } = useUsuario();
  const { data: excel } = useInscritos();
  const [filtro, setFiltro] = useState<FiltroComunicados>('todos');
  const [texto, setTexto] = useState('');
  const [buscar, setBuscar] = useState('');
  const [pagina, setPagina] = useState(1);
  const { data, error, isPending, isFetching } = useComunicados(filtro, buscar, pagina);
  const vacia = excel?.total === 0;
  return (
    <>
      <div className="panel">
        {excel && (
          <p className="muted" style={{ marginBottom: 12 }}>
            {vacia
              ? esTecnico
                ? 'Todavía no hay lista. Súbela aquí abajo y los estudiantes aparecerán solos.'
                : 'Todavía no hay lista. La sube el Técnico Académico de Kardex y los estudiantes aparecen solos.'
              : `📋 ${excel.total} estudiantes de “${excel.archivo}”, subido por ${excel.cargadoPor} el ${new Date(excel.cargado!).toLocaleDateString('es-BO')}.`}
          </p>
        )}
        {!vacia && (
          <>
            <div className="filtros-chips" role="group" aria-label="Qué estudiantes ver">
              {FILTROS.map(f => (
                <button
                  key={f.clave}
                  type="button"
                  aria-pressed={filtro === f.clave}
                  className={`button${filtro === f.clave ? ' primary' : ''}`}
                  onClick={() => {
                    setFiltro(f.clave);
                    setPagina(1);
                  }}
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
                setPagina(1);
              }}
            >
              <input
                type="search"
                aria-label="Buscar por nombre, C.I. o R.U."
                value={texto}
                maxLength={100}
                onChange={e => {
                  setTexto(e.target.value);
                  if (!e.target.value) {
                    setBuscar('');
                    setPagina(1);
                  }
                }}
                placeholder="Buscar por nombre, C.I. o R.U.…"
                autoComplete="off"
              />
              <button className="button">Buscar</button>
            </form>
            {isPending && <Cargando />}
            {error && <ErrorConsulta error={error} />}
            {data && (
              <div style={{ opacity: isFetching ? 0.6 : 1 }}>
                {data.filas.length === 0 ? (
                  <p className="muted">No hay estudiantes en esta lista.</p>
                ) : (
                  <ul className="lista-comunicar">
                    {data.filas.map(e => (
                      <Estudiante key={e.ci} e={e} />
                    ))}
                  </ul>
                )}
                {data.paginas > 1 && (
                  <div className="actions" style={{ marginTop: 14 }}>
                    <button type="button" className="button" disabled={data.pagina <= 1} onClick={() => setPagina(data.pagina - 1)}>
                      ← Anterior
                    </button>
                    <span className="muted">
                      Página {data.pagina} de {data.paginas}
                    </span>
                    <button type="button" className="button" disabled={data.pagina >= data.paginas} onClick={() => setPagina(data.pagina + 1)}>
                      Siguiente →
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
      {esTecnico && <CargarInscritos />}
    </>
  );
}

function Estudiante({ e }: { e: EstudianteComunicar }) {
  const [abierto, setAbierto] = useState(false);
  const [hecho, setHecho] = useState('');
  return (
    <li className="fila-comunicar">
      <div className="fila-comunicar-cab">
        <div>
          <b>{e.nombre}</b>
          <br />
          <small className="muted">
            C.I. {e.ci} · R.U. {e.ru}
            {e.folder && (
              <>
                {' '}· {e.folder.tipoNombre} · {e.folder.etapaTexto}
                {e.folder.codigo && <> · código <b>{e.folder.codigo}</b></>}
              </>
            )}
          </small>
        </div>
        <div className="fila-comunicar-estado">
          {e.comunicados.length > 0 && <span className="etiqueta">✓ Comunicado</span>}
          {e.comunicados.some(c => c.leido) && <span className="etiqueta">👁 Leído</span>}
          {!e.tieneCuenta && <span className="etiqueta pausa">{e.cuentaSinVincular ? 'Cuenta sin vincular' : 'Sin cuenta'}</span>}
          {!celularValido(e.telefono) && <span className="etiqueta pausa">Sin celular</span>}
        </div>
      </div>
      <div className="actions">
        <button
          type="button"
          className={`button${abierto ? '' : ' primary'}`}
          aria-expanded={abierto}
          onClick={() => {
            setAbierto(a => !a);
            setHecho('');
          }}
        >
          {abierto ? 'Cancelar' : '✉️ Escribirle'}
        </button>
      </div>
      {hecho && <p className="aviso-ok" role="status">✓ {hecho}</p>}
      {abierto && (
        <Redactar
          e={e}
          alEnviar={t => {
            setAbierto(false);
            setHecho(t);
          }}
        />
      )}
      {e.comunicados.length > 0 && (
        <details>
          <summary>Mensajes enviados ({e.comunicados.length})</summary>
          <ul className="historial">
            {e.comunicados.map(c => (
              <li key={c.id}>
                <small>
                  {horaRecepcion(c.creado)} · {c.nombre} ·{' '}
                  {[c.enPagina && 'En su página', c.porWhatsapp && 'WhatsApp'].filter(Boolean).join(' y ')}
                  {c.enPagina && (c.leido ? ` · leído ${horaRecepcion(c.leido)}` : ' · sin leer')}
                </small>
                <span className="mensaje-kardex">{c.mensaje}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </li>
  );
}

function Redactar({ e, alEnviar }: { e: EstudianteComunicar; alEnviar: (texto: string) => void }) {
  const cliente = useQueryClient();
  const motivos = motivosPara(e.folder);
  const pagina = window.location.origin;
  const [motivo, setMotivo] = useState<MotivoComunicado>(motivos[0].clave);
  const [mensaje, setMensaje] = useState(() => mensajeComunicado(motivos[0].clave, e.nombre, e.folder, pagina));
  const [telefono, setTelefono] = useState(e.telefono);
  const [enPagina, setEnPagina] = useState(e.tieneCuenta);
  const [porWhatsapp, setPorWhatsapp] = useState(celularValido(e.telefono));
  const enviar = useMutation({
    mutationFn: () =>
      api('POST', 'comunicados/enviar', { ci: e.ci, motivo, mensaje, enPagina, porWhatsapp, telefono: porWhatsapp ? telefono : '' }),
    onSuccess: () => {
      cliente.invalidateQueries({ queryKey: ['panel'] });
      alEnviar(
        porWhatsapp
          ? `${enPagina ? 'Quedó en su página. ' : ''}Se abrió WhatsApp con el mensaje: pulsa enviar allí.`
          : 'El mensaje ya está en su página.'
      );
    }
  });
  const id = (x: string) => `com-${x}-${e.ci}`;
  // En "otro mensaje" el saludo solo no dice nada: hay que escribir algo más.
  const soloSaludo = motivo === 'libre' && mensaje.trim() === mensajeComunicado('libre', e.nombre, e.folder, pagina).trim();
  const falta = !mensaje.trim() || soloSaludo || (!enPagina && !porWhatsapp) || (porWhatsapp && !celularValido(telefono));
  const alGuardar = (ev: FormEvent) => {
    ev.preventDefault();
    if (falta || enviar.isPending) return;
    // WhatsApp se abre en el mismo clic: si se espera al servidor, el navegador lo bloquea.
    if (porWhatsapp) window.open(enlaceWhatsApp(telefono, mensaje), '_blank', 'noopener,noreferrer');
    enviar.mutate();
  };
  return (
    <form className="fila-comunicar-mas redactar" onSubmit={alGuardar}>
      <label htmlFor={id('motivo')}>Mensaje</label>
      <select
        id={id('motivo')}
        value={motivo}
        onChange={ev => {
          const nuevo = ev.target.value as MotivoComunicado;
          setMotivo(nuevo);
          setMensaje(mensajeComunicado(nuevo, e.nombre, e.folder, pagina));
        }}
      >
        {motivos.map(m => (
          <option key={m.clave} value={m.clave}>{m.texto}</option>
        ))}
      </select>
      <label htmlFor={id('texto')}>Texto (puedes cambiarlo)</label>
      <textarea id={id('texto')} rows={5} maxLength={MAX_MENSAJE} value={mensaje} onChange={ev => setMensaje(ev.target.value)} required />
      <label className="redactar-canal">
        <input type="checkbox" checked={enPagina} onChange={ev => setEnPagina(ev.target.checked)} />
        <span>
          🖥️ En su página
          {!e.tieneCuenta && (
            <small className="muted">
              {e.cuentaSinVincular
                ? ' · tiene cuenta, pero lo verá cuando la vincules con su carnet (en su folder)'
                : ' · aún no tiene cuenta: lo verá cuando se registre y la vinculen con su carnet'}
            </small>
          )}
        </span>
      </label>
      <label className="redactar-canal">
        <input type="checkbox" checked={porWhatsapp} onChange={ev => setPorWhatsapp(ev.target.checked)} />
        <span>💬 Por WhatsApp</span>
      </label>
      {porWhatsapp && (
        <>
          <label htmlFor={id('cel')}>Celular</label>
          <input id={id('cel')} type="tel" inputMode="numeric" value={telefono} maxLength={20} onChange={ev => setTelefono(ev.target.value)} placeholder="70012345" autoComplete="off" />
          <small className="muted">Si lo corriges, queda guardado para la próxima vez.</small>
        </>
      )}
      {enviar.error && (
        <div className="aviso-error">
          <Errores error={enviar.error} />
          {porWhatsapp && <p>No quedó anotado. Si ya lo enviaste por WhatsApp, vuelve a intentarlo sin enviarlo otra vez.</p>}
        </div>
      )}
      <div className="actions">
        <button className="button primary" disabled={falta || enviar.isPending}>
          {enviar.isPending ? 'Enviando…' : porWhatsapp ? (enPagina ? 'Enviar por los dos' : 'Abrir WhatsApp') : 'Enviar a su página'}
        </button>
      </div>
    </form>
  );
}
