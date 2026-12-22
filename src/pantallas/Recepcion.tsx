/* Recepción de folders (auxiliar de Kardex; el técnico ve todas).
   1) Se registra al estudiante: nombre, C.I., expedido, R.U. y el tipo de folder. Se puede leer del récord.
   2) Se revisa con checks cada documento del folder (según la guía): entregado, no aplica o falta.
   La hora de recepción queda guardada, junto con quién registró y quién revisó. */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';

import { api } from '../api/cliente';
import { claves, useCatalogo, useCreditos, useRecepcion, useRecepciones, useUsuario } from '../api/consultas';
import type { EstadoDocumento, Etapa, ListaRecepciones, Recepcion as DatosRecepcion, RequisitoAcademico, TipoFolder } from '../api/tipos';
import { CuentasDeRecepcion } from '../componentes/CuentaVinculada';
import { Ejemplo } from '../componentes/Ejemplo';
import { enlaceWhatsApp, ETAPAS, mensajeAviso, type MotivoAviso } from '../nucleo/avisos';
import { crearExcel, descargar, TIPO_XLSX } from '../nucleo/documentos';
import { pdfConformidad } from '../nucleo/conformidad';
import { BuscarInscrito, CargarInscritos, useInscritos } from './Inscritos';
import { Cargando, ErrorConsulta, Errores } from '../componentes/Comunes';
import { EXPEDIDOS, leerDatosRecord } from '../nucleo/record';

const TIPOS: { clave: TipoFolder; titulo: string; detalle: string }[] = [
  { clave: 'azul', titulo: 'Técnico Superior', detalle: 'Folder azul' },
  { clave: 'naranja', titulo: 'Licenciatura', detalle: 'Folder naranja' },
  { clave: 'crema_ts', titulo: 'Modalidad · Técnico Superior', detalle: 'Folder crema' },
  { clave: 'crema_lic', titulo: 'Modalidad · Licenciatura', detalle: 'Folder crema' }
];

export const horaRecepcion = (iso: string) =>
  new Date(iso).toLocaleString('es-BO', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** Botón para llenar nombre, C.I., expedido y R.U. leyendo el récord (en este equipo). */
export function LeerRecord({ alLeer }: { alLeer: (d: Awaited<ReturnType<typeof leerDatosRecord>>) => void }) {
  const [estado, setEstado] = useState<{ leyendo?: boolean; error?: string; ok?: string }>({});
  return (
    <div className="leer-record">
      <label className="button" htmlFor="leer-record-pdf">
        📄 {estado.leyendo ? 'Leyendo el récord…' : 'Llenar con el récord (PDF)'}
      </label>
      <input
        id="leer-record-pdf"
        type="file"
        accept="application/pdf,.pdf"
        hidden
        onChange={async e => {
          const archivo = e.target.files?.[0];
          e.target.value = '';
          if (!archivo) return;
          setEstado({ leyendo: true });
          try {
            const d = await leerDatosRecord(await archivo.arrayBuffer());
            alLeer(d);
            setEstado({ ok: `Datos leídos del récord. Revísalos antes de seguir.` });
          } catch (err) {
            setEstado({ error: (err as Error).message });
          }
        }}
      />
      <small className="muted">El PDF se lee en esta computadora; no se envía ni se guarda.</small>
      {estado.error && <p className="aviso-error">{estado.error}</p>}
      {estado.ok && <p className="aviso-ok">✓ {estado.ok}</p>}
    </div>
  );
}

/** Opciones de la ventana emergente según el tipo de folder. */
const CASOS: Record<'ts' | 'lic', { valor: RequisitoAcademico; titulo: string; detalle: string }[]> = {
  ts: [
    {
      valor: 'ts_monografia',
      titulo: 'Venció TODAS las materias de 6º semestre',
      detalle: 'Puede hacer Técnico Superior, pero CON monografía.'
    },
    {
      valor: 'ts_directo',
      titulo: 'Venció TODAS las materias de 8º semestre',
      detalle: 'Técnico Superior SIN monografía: trámite directo.'
    }
  ],
  lic: [
    {
      valor: 'licenciatura',
      titulo: 'Venció TODO, incluido Taller de Grado II',
      detalle: 'Puede hacer el trámite de Licenciatura.'
    }
  ]
};

/** Exporta las recepciones (con los filtros puestos) a un Excel. */
async function exportarExcel(filtro: URLSearchParams) {
  const q = new URLSearchParams(filtro);
  q.delete('pagina');
  q.set('todas', '1');
  const { filas } = await api<{ filas: DatosRecepcion[] }>('GET', `recepciones?${q}`);
  if (!filas.length) throw Error('No hay recepciones con esos filtros.');
  const fecha = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('es-BO') : '');
  const hora = (iso: string | null) =>
    iso ? new Date(iso).toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' }) : '';
  const cabecera = ['N°', 'C.I.', 'EXPEDIDO', 'R.U.', 'NOMBRE', 'FECHA DE RECEPCIÓN', 'HORA', 'RECIBIDO POR', 'TRÁMITE QUE DEJA', 'REQUISITO ACADÉMICO', 'ESTADO', 'ETAPA DEL TRÁMITE', 'CÓDIGO R. Y A.', 'FECHA DE DESPACHO', 'DESPACHADO POR'];
  const cuerpo = filas.map((r, i) => [
    i + 1, r.ci, r.expedido, r.ru, r.nombre, fecha(r.recibido), hora(r.recibido), r.registradoPor, r.tipoNombre,
    r.requisitoTexto ?? '', r.completo ? 'Completo' : `Faltan ${r.faltan} de ${r.total}`,
    r.etapaTexto, r.codigo, fecha(r.despachado), r.despachadoPor ?? ''
  ]);
  descargar(
    await crearExcel([{ nombre: 'Recepciones', filas: [cabecera, ...cuerpo] }]),
    `Recepcion_de_folders_${new Date().toISOString().slice(0, 10)}.xlsx`,
    TIPO_XLSX
  );
}

export function RecepcionLista() {
  const [params, setParams] = useSearchParams();
  const { esTecnico } = useUsuario();
  const inscritos = useInscritos().data;
  const [exportacion, setExportacion] = useState('');
  const filtro = params.toString();
  const { data, error, isPending, isFetching } = useRecepciones(filtro);
  if (isPending) return <Cargando />;
  if (error) return <ErrorConsulta error={error} />;
  const cambiar = (clave: string, valor: string) => {
    const n = new URLSearchParams(params);
    if (valor) n.set(clave, valor);
    else n.delete(clave);
    if (clave !== 'pagina') n.delete('pagina');
    setParams(n);
  };
  const r = data.resumen;
  return (
    <>
      <Link to="/kardex">← Kardex</Link>
      <span className="eyebrow" style={{ display: 'block', marginTop: 12 }}>
        Auxiliar de Kardex
      </span>
      <h1>Recepción de folders</h1>
      <div className="panel-grid">
        <div className="panel"><b>{r.hoy}</b>recibidos hoy</div>
        <div className="panel"><b>{r.completos}</b>completos</div>
        <div className="panel alerta"><b>{r.pendientes}</b>con documentos pendientes</div>
        <div className="panel"><b>{r.despachados}</b>despachados</div>
        <div className="panel"><b>{r.total}</b>recepciones en total</div>
      </div>

      {esTecnico ? (
        <CargarInscritos />
      ) : (
        !!inscritos && !inscritos.total && (
          <p className="aviso-error">El técnico todavía no cargó la lista de inscritos: escribe los datos a mano.</p>
        )
      )}

      <NuevaRecepcion datos={data} />

      <div className="panel" style={{ marginTop: 24 }}>
        <h2>Folders recibidos</h2>
        <form
          className="buscador recepcion-filtros"
          onSubmit={e => {
            e.preventDefault();
            cambiar('buscar', String(new FormData(e.currentTarget).get('buscar') || '').trim());
          }}
        >
          <input type="search" name="buscar" defaultValue={params.get('buscar') || ''} placeholder="Nombre, C.I. o R.U.…" aria-label="Buscar recepción" />
          <select aria-label="Tipo de folder" value={params.get('tipo') || ''} onChange={e => cambiar('tipo', e.target.value)}>
            <option value="">Todos los tipos</option>
            {data.tipos.map(t => (
              <option key={t.clave} value={t.clave}>{t.texto}</option>
            ))}
          </select>
          <select aria-label="Etapa del trámite" value={params.get('etapa') || ''} onChange={e => cambiar('etapa', e.target.value)}>
            <option value="">Todas las etapas</option>
            {ETAPAS.map(e => (
              <option key={e.clave} value={e.clave}>{e.texto}</option>
            ))}
          </select>
          <select aria-label="Estado" value={params.get('estado') || ''} onChange={e => cambiar('estado', e.target.value)}>
            <option value="">Todos</option>
            <option value="pendiente">Con pendientes</option>
            <option value="completo">Completos</option>
            <option value="despachado">Despachados</option>
          </select>
          <button>Buscar</button>
        </form>
        <div className="actions exportar-recepciones">
          <label htmlFor="desde">
            Desde <input id="desde" type="date" value={params.get('desde') || ''} onChange={e => cambiar('desde', e.target.value)} />
          </label>
          <label htmlFor="hasta">
            Hasta <input id="hasta" type="date" value={params.get('hasta') || ''} onChange={e => cambiar('hasta', e.target.value)} />
          </label>
          <button
            type="button"
            className="button primary"
            onClick={() => {
              setExportacion('');
              exportarExcel(params).catch((e: Error) => setExportacion(e.message));
            }}
          >
            📊 Descargar en Excel
          </button>
        </div>
        {exportacion && <p className="aviso-error">{exportacion}</p>}
        {!data.filas.length ? (
          <p className="muted">Todavía no hay recepciones{filtro ? ' con ese filtro' : ''}.</p>
        ) : (
          <div className="tabla-scroll" style={{ opacity: isFetching ? 0.6 : 1 }}>
            <table className="tabla">
              <thead>
                <tr>
                  <th>Hora de recepción</th>
                  <th>Estudiante</th>
                  <th>Trámite</th>
                  <th>Estado</th>
                  <th>Registró</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {data.filas.map(f => (
                  <tr key={f.id} className={f.completo || f.despachado ? undefined : 'fila-atencion'}>
                    <td>{horaRecepcion(f.recibido)}</td>
                    <td>
                      {f.nombre}
                      <br />
                      <small className="muted">C.I. {f.ci} {f.expedido} · R.U. {f.ru}</small>
                    </td>
                    <td>{f.tipoNombre}</td>
                    <td>
                      {f.despachado ? (
                        <>
                          <span className="etiqueta ok">📤 Despachado</span>
                          <br />
                          <small className="muted">{horaRecepcion(f.despachado)}</small>
                        </>
                      ) : f.completo ? (
                        <span className="etiqueta ok">✓ Completo</span>
                      ) : (
                        <span className="etiqueta pausa">Faltan {f.faltan} de {f.total}</span>
                      )}
                      {f.etapa !== 'kardex' && f.etapa !== 'entregado' && (
                        <>
                          <br />
                          <small className="muted">
                            {f.etapaTexto}
                            {f.codigo && ` · ${f.codigo}`}
                          </small>
                        </>
                      )}
                    </td>
                    <td>
                      <small>{f.registradoPor}</small>
                    </td>
                    <td>
                      <Link to={`/kardex/recepcion/${f.id}`}>Revisar</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data.paginas > 1 && (
          <div className="actions" style={{ marginTop: 14, alignItems: 'center' }}>
            <button disabled={data.pagina <= 1} onClick={() => cambiar('pagina', String(data.pagina - 1))}>← Anterior</button>
            <span className="muted">Página {data.pagina} de {data.paginas} · {data.encontrados} recepciones</span>
            <button disabled={data.pagina >= data.paginas} onClick={() => cambiar('pagina', String(data.pagina + 1))}>Siguiente →</button>
          </div>
        )}
      </div>
    </>
  );
}

function NuevaRecepcion({ datos }: { datos: ListaRecepciones }) {
  const cliente = useQueryClient();
  const navegar = useNavigate();
  const vacio = { nombre: '', ci: '', expedido: 'LP', ru: '', telefono: '' };
  const [campos, setCampos] = useState(vacio);
  const [tipo, setTipo] = useState<TipoFolder>('azul');
  const [confirmando, setConfirmando] = useState(false);
  const crear = useMutation({
    mutationFn: (requisito: RequisitoAcademico | undefined) =>
      api<{ recepcion: DatosRecepcion }>('POST', 'recepciones', { ...campos, tipo, requisito }),
    onSuccess: r => {
      cliente.invalidateQueries({ queryKey: ['panel', 'recepciones'] });
      navegar(`/kardex/recepcion/${r.recepcion.id}`);
    }
  });
  const poner = (c: keyof typeof vacio, v: string) => setCampos(a => ({ ...a, [c]: v }));
  const esModalidad = tipo === 'crema_ts' || tipo === 'crema_lic';
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    // Las modalidades se registran directo; los demás confirman primero qué venció el estudiante.
    if (esModalidad) crear.mutate(undefined);
    else setConfirmando(true);
  };
  return (
    <details className="panel nueva-persona" open>
      <summary>📥 Recibir un folder</summary>
      <BuscarInscrito alEncontrar={i => setCampos(a => ({ ...a, nombre: i.nombre, ci: i.ci, ru: i.ru }))} />
      <LeerRecord alLeer={d => setCampos(a => ({ nombre: d.nombre, ci: d.ci, expedido: d.expedido || 'LP', ru: d.ru, telefono: a.telefono }))} />
      {crear.error && (
        <div className="aviso-error">
          <Errores error={crear.error} />
        </div>
      )}
      <form onSubmit={enviar}>
        <div className="nueva-persona-campos">
          <div style={{ gridColumn: '1 / -1' }}>
            <label htmlFor="rc-nombre">Apellidos y nombres</label>
            <input id="rc-nombre" required maxLength={160} value={campos.nombre} onChange={e => poner('nombre', e.target.value)} placeholder="PEREZ QUISPE JUAN" autoComplete="off" />
          </div>
          <div>
            <label htmlFor="rc-ci">C.I.</label>
            <input id="rc-ci" required inputMode="numeric" maxLength={20} value={campos.ci} onChange={e => poner('ci', e.target.value)} autoComplete="off" />
          </div>
          <div>
            <label htmlFor="rc-exp">Expedido</label>
            <select id="rc-exp" value={campos.expedido} onChange={e => poner('expedido', e.target.value)}>
              {(datos.expedidos.length ? datos.expedidos : EXPEDIDOS).map(x => (
                <option key={x} value={x}>{x}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="rc-ru">R.U.</label>
            <input id="rc-ru" required inputMode="numeric" maxLength={20} value={campos.ru} onChange={e => poner('ru', e.target.value)} autoComplete="off" />
          </div>
          <div>
            <label htmlFor="rc-tel">Celular (opcional)</label>
            <input id="rc-tel" type="tel" inputMode="tel" maxLength={20} value={campos.telefono} onChange={e => poner('telefono', e.target.value)} placeholder="70012345" autoComplete="off" />
          </div>
        </div>
        <fieldset className="tipos-folder">
          <legend>¿Qué folder entrega?</legend>
          {TIPOS.map(t => (
            <label key={t.clave} className={`tipo-folder tipo-${t.clave}${tipo === t.clave ? ' elegido' : ''}`}>
              <input type="radio" name="tipo" value={t.clave} checked={tipo === t.clave} onChange={() => setTipo(t.clave)} />
              <b>{t.titulo}</b>
              <small>{t.detalle}</small>
            </label>
          ))}
        </fieldset>
        <button className="primary" disabled={crear.isPending}>
          Registrar recepción (hora: ahora) y revisar documentos →
        </button>
      </form>
      {confirmando && (
        <VentanaRequisito
          grupo={tipo === 'azul' ? 'ts' : 'lic'}
          nombre={campos.nombre}
          alCancelar={() => setConfirmando(false)}
          alConfirmar={r => {
            setConfirmando(false);
            crear.mutate(r);
          }}
        />
      )}
    </details>
  );
}

const ESTADOS: { clave: EstadoDocumento; texto: string }[] = [
  { clave: 'entregado', texto: '✓ Entregó' },
  { clave: 'no_aplica', texto: 'No aplica' },
  { clave: 'falta', texto: 'Falta' }
];

export function RecepcionDetalle() {
  const id = Number(useParams().id);
  const { data, error, isPending } = useRecepcion(id);
  if (isPending) return <Cargando />;
  if (error) return <ErrorConsulta error={error} />;
  return <Revision key={data.recepcion.id} r={data.recepcion} />;
}

function Revision({ r }: { r: DatosRecepcion }) {
  const cliente = useQueryClient();
  const navegar = useNavigate();
  const { esTecnico } = useUsuario();
  const catalogo = useCatalogo().data;
  const [estados, setEstados] = useState<Record<string, EstadoDocumento>>(
    Object.fromEntries((r.documentos ?? []).map(d => [d.codigo, d.estado]))
  );
  const [obs, setObs] = useState(r.observaciones ?? '');
  // Versión con la que se abrió esta pantalla (sube solo con lo que guarda esta persona): si otra guardó en medio, el
  // servidor avisa en lugar de borrar sus cambios. No se usa r.version porque se refresca sola.
  const [version, setVersion] = useState(r.version);
  const [ejemplo, setEjemplo] = useState<string | null>(null);
  const [hecho, setHecho] = useState('');
  const [pidiendoGestion, setPidiendoGestion] = useState(false);
  const condicion = (codigo: string) => catalogo?.catalog[r.tipo]?.find(q => q.id === codigo)?.condition;
  const guardar = useMutation({
    mutationFn: () => api<{ recepcion: DatosRecepcion }>('PATCH', `recepciones/${r.id}`, { documentos: estados, observaciones: obs, version }),
    onSuccess: res => {
      setVersion(res.recepcion.version);
      cliente.setQueryData(claves.recepcion(r.id), res);
      cliente.invalidateQueries({ queryKey: ['panel', 'recepciones'] });
      setHecho(res.recepcion.completo ? 'Guardado. El folder está completo.' : `Guardado. Faltan ${res.recepcion.faltan} documento(s).`);
    }
  });
  const despacho = useMutation({
    mutationFn: (despachado: boolean) => api<{ recepcion: DatosRecepcion }>('PATCH', `recepciones/${r.id}`, { despachado, version }),
    onSuccess: res => {
      setVersion(res.recepcion.version);
      cliente.setQueryData(claves.recepcion(r.id), res);
      cliente.invalidateQueries({ queryKey: ['panel', 'recepciones'] });
    }
  });
  const borrar = useMutation({
    mutationFn: () => api('DELETE', `recepciones/${r.id}`),
    onSuccess: () => {
      cliente.invalidateQueries({ queryKey: ['panel', 'recepciones'] });
      navegar('/kardex/recepcion', { replace: true });
    }
  });
  const carta = async (gestion: number, despachar: boolean) => {
    setPidiendoGestion(false);
    const url = URL.createObjectURL(await pdfConformidad(r, gestion));
    const a = document.createElement('a');
    a.href = url;
    a.download = `Conformidad_${r.ci}_${r.tipo}.pdf`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    if (despachar) despacho.mutate(true);
  };
  const docs = r.documentos ?? [];
  const faltan = docs.filter(d => estados[d.codigo] === 'falta').length;
  return (
    <>
      <Link to="/kardex/recepcion">← Recepción de folders</Link>
      <span className="eyebrow" style={{ display: 'block', marginTop: 12 }}>
        {r.tipoNombre}
      </span>
      <h1>{r.nombre}</h1>
      {r.despachado && (
        <p className="aviso-ok">📤 DESPACHADO · Trámite: {r.tipoNombre} · {horaRecepcion(r.despachado)}</p>
      )}
      <dl className="datos-lista panel">
        <dt>C.I.</dt>
        <dd>{r.ci} {r.expedido}</dd>
        <dt>R.U.</dt>
        <dd>{r.ru}</dd>
        <dt>Hora de recepción</dt>
        <dd>{horaRecepcion(r.recibido)} · registró {r.registradoPor}</dd>
        {r.requisitoTexto && (
          <>
            <dt>Requisito académico</dt>
            <dd>{r.requisitoTexto}</dd>
          </>
        )}
        {r.despachado && (
          <>
            <dt>Despachado</dt>
            <dd>{horaRecepcion(r.despachado)} · entregó {r.despachadoPor}</dd>
          </>
        )}
        {r.revisadoPor && (
          <>
            <dt>Última revisión</dt>
            <dd>{horaRecepcion(r.actualizado)} · {r.revisadoPor}</dd>
          </>
        )}
        {r.completoDesde && (
          <>
            <dt>Completo desde</dt>
            <dd>{horaRecepcion(r.completoDesde)}</dd>
          </>
        )}
      </dl>

      {r.cuentas && <CuentasDeRecepcion cuentas={r.cuentas} />}

      <div className="panel" style={{ marginTop: 20 }}>
        <div className="section-head">
          <h2>Documentos del folder ({docs.length - faltan} de {docs.length} revisados)</h2>
          <button type="button" className="button" onClick={() => setEstados(Object.fromEntries(docs.map(d => [d.codigo, estados[d.codigo] === 'no_aplica' ? 'no_aplica' : 'entregado'])))}>
            Marcar todo como entregado
          </button>
        </div>
        <p className="muted">Revisa cada documento con el estudiante presente. "No aplica" es para los que no le corresponden según su caso.</p>
        <ol className="revision-lista">
          {docs.map(d => (
            <li key={d.codigo} className={`revision-${estados[d.codigo]}`}>
              <div>
                <strong>{d.titulo}</strong>
                {condicion(d.codigo) && <small className="muted">Caso: {condicion(d.codigo)}</small>}
                <button type="button" className="ver-ejemplo" aria-expanded={ejemplo === d.codigo} onClick={() => setEjemplo(ejemplo === d.codigo ? null : d.codigo)}>
                  📷 {ejemplo === d.codigo ? 'Ocultar ejemplo' : 'Ver ejemplo'}
                </button>
              </div>
              <div className="revision-opciones" role="radiogroup" aria-label={d.titulo}>
                {ESTADOS.map(e => (
                  <label key={e.clave} className={estados[d.codigo] === e.clave ? 'elegido' : ''}>
                    <input
                      type="radio"
                      name={`doc-${d.codigo}`}
                      checked={estados[d.codigo] === e.clave}
                      onChange={() => setEstados(a => ({ ...a, [d.codigo]: e.clave }))}
                    />
                    {e.texto}
                  </label>
                ))}
              </div>
              {ejemplo === d.codigo && (
                <div className="revision-ejemplo">
                  <Ejemplo id={d.codigo} titulo={d.titulo} vacio={<p className="muted">Todavía no hay imagen de ejemplo para este documento.</p>} />
                </div>
              )}
            </li>
          ))}
        </ol>
        <label htmlFor="obs">Observaciones</label>
        <textarea id="obs" rows={3} maxLength={2000} value={obs} onChange={e => setObs(e.target.value)} placeholder="Por ejemplo: la fotocopia de C.I. está vencida, vuelve el lunes." />
        {hecho && <p className="aviso-ok">✓ {hecho}</p>}
        {guardar.error && (
          <div className="aviso-error">
            <Errores error={guardar.error} />
          </div>
        )}
        <div className="actions" style={{ marginTop: 12 }}>
          <button className="primary" disabled={guardar.isPending} onClick={() => { setHecho(''); guardar.mutate(); }}>
            Guardar revisión
          </button>
          {esTecnico && (
            <button className="danger" disabled={borrar.isPending} onClick={() => confirm('¿Borrar esta recepción? No se puede deshacer.') && borrar.mutate()}>
              Borrar recepción
            </button>
          )}
        </div>
      </div>

      <SeguimientoTramite r={r} version={version} alGuardar={setVersion} />

      <div className="panel" style={{ marginTop: 20 }}>
        <h2>📝 Carta de conformidad y despacho</h2>
        <p className="muted">
          Para entregar el folder: genera la carta de conformidad (lleva los datos del estudiante, su trámite y la hora de
          recepción) y que el estudiante la firme. Guarda la revisión antes de generarla.
        </p>
        <div className="actions">
          <button type="button" className="button primary" onClick={() => setPidiendoGestion(true)}>
            📄 Carta de conformidad (PDF)
          </button>
          {!r.despachado ? (
            <button type="button" className="button" disabled={despacho.isPending} onClick={() => confirm('¿Marcar el folder como despachado (entregado al estudiante)?') && despacho.mutate(true)}>
              ✅ Marcar como despachado
            </button>
          ) : (
            esTecnico && (
              <button type="button" className="button" disabled={despacho.isPending} onClick={() => despacho.mutate(false)}>
                Anular despacho
              </button>
            )
          )}
        </div>
        {pidiendoGestion && (
          <VentanaGestion
            despachado={!!r.despachado}
            alGenerar={carta}
            alCancelar={() => setPidiendoGestion(false)}
          />
        )}
        {despacho.error && (
          <div className="aviso-error">
            <Errores error={despacho.error} />
          </div>
        )}
      </div>
    </>
  );
}

/** Después de recibir el folder: etapa, código de Registros y Admisiones, celular y avisos al estudiante. */
function SeguimientoTramite({
  r,
  version,
  alGuardar
}: {
  r: DatosRecepcion;
  version: number | undefined;
  alGuardar: (version: number | undefined) => void;
}) {
  const cliente = useQueryClient();
  const [etapa, setEtapa] = useState<Etapa>(r.etapa);
  const [codigo, setCodigo] = useState(r.codigo);
  const [nota, setNota] = useState('');
  const [celular, setCelular] = useState(r.telefonoPropio ?? '');
  const [hecho, setHecho] = useState('');
  const [errorAviso, setErrorAviso] = useState('');
  const guardar = useMutation({
    mutationFn: () => api<{ recepcion: DatosRecepcion }>('PATCH', `recepciones/${r.id}`, { etapa, codigo, nota, telefono: celular, version }),
    onSuccess: res => {
      alGuardar(res.recepcion.version);
      cliente.setQueryData(claves.recepcion(r.id), res);
      cliente.invalidateQueries({ queryKey: ['panel', 'recepciones'] });
      setNota('');
      setHecho('Seguimiento guardado.');
    }
  });
  const numero = (celular || r.telefono || '').replace(/\D/g, '').replace(/^591(?=\d{8}$)/, '');
  const valido = /^[67]\d{7}$/.test(numero);
  const entregado = r.etapa === 'entregado';
  const avisar = (motivo: MotivoAviso) => {
    setErrorAviso('');
    // WhatsApp se abre con el mensaje listo; quien avisa solo lo envía. Después queda constancia.
    window.open(enlaceWhatsApp(numero, mensajeAviso(motivo, r.nombre, r.codigo, window.location.origin)), '_blank', 'noopener,noreferrer');
    api<{ recepcion: DatosRecepcion }>('POST', `recepciones/${r.id}/avisos`, { canal: 'whatsapp', motivo })
      .then(res => cliente.setQueryData(claves.recepcion(r.id), res))
      .catch((e: Error) => setErrorAviso('No se pudo dejar constancia del aviso: ' + e.message));
  };
  return (
    <div className="panel" style={{ marginTop: 20 }}>
      <h2>🔄 Seguimiento del trámite</h2>
      <p className="muted">
        Anota dónde está el folder y el código que da Registros y Admisiones. El estudiante lo ve en su cuenta y puede
        avisársele por WhatsApp.
      </p>
      <div className="nueva-persona-campos">
        <div>
          <label htmlFor="seg-etapa">Etapa</label>
          <select id="seg-etapa" value={etapa} disabled={entregado} onChange={e => setEtapa(e.target.value as Etapa)}>
            {ETAPAS.filter(e => e.clave !== 'entregado' || entregado).map(e => (
              <option key={e.clave} value={e.clave}>{e.texto}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="seg-codigo">Código de Registros y Admisiones</label>
          <input id="seg-codigo" value={codigo} maxLength={40} onChange={e => setCodigo(e.target.value)} placeholder="RA-2026/0457" autoComplete="off" />
        </div>
        <div>
          <label htmlFor="seg-nota">Nota (opcional)</label>
          <input id="seg-nota" value={nota} maxLength={200} onChange={e => setNota(e.target.value)} placeholder="Se envió con la lista de la mañana" autoComplete="off" />
        </div>
        <div>
          <label htmlFor="seg-celular">Celular del estudiante</label>
          <input id="seg-celular" type="tel" inputMode="tel" value={celular} maxLength={20} onChange={e => setCelular(e.target.value)} placeholder={r.telefono && !r.telefonoPropio ? `${r.telefono} (de su cuenta)` : '70012345'} />
        </div>
      </div>
      {guardar.error && (
        <div className="aviso-error">
          <Errores error={guardar.error} />
        </div>
      )}
      {hecho && <p className="aviso-ok">✓ {hecho}</p>}
      <div className="actions" style={{ marginTop: 12 }}>
        <button className="primary" disabled={guardar.isPending} onClick={() => { setHecho(''); guardar.mutate(); }}>
          Guardar seguimiento
        </button>
      </div>

      <h3>Avisar al estudiante</h3>
      <div className="actions">
        <button type="button" className="button" disabled={!valido || !r.codigo || r.codigo !== codigo} onClick={() => avisar('codigo')}>
          💬 WhatsApp: su código
        </button>
        <button type="button" className="button" disabled={!valido || r.etapa !== 'listo'} onClick={() => avisar('recoger')}>
          💬 WhatsApp: venir a recoger
        </button>
      </div>
      <small className="muted">
        {valido
          ? 'Se abre WhatsApp con el mensaje listo; solo falta enviarlo. Guarda antes el código o la etapa.'
          : 'Anota el celular de 8 dígitos del estudiante (o pídele que lo agregue en su cuenta) para avisarle por WhatsApp.'}
      </small>
      {errorAviso && <p className="aviso-error">{errorAviso}</p>}
      {!!r.avisos?.length && (
        <details>
          <summary>Avisos enviados ({r.avisos.length})</summary>
          <ul className="historial">
            {r.avisos.map((a, i) => (
              <li key={i}><small>{horaRecepcion(a.creado)} · {a.canal} · {a.motivo} · {a.nombre}</small></li>
            ))}
          </ul>
        </details>
      )}
      {!!r.movimientos?.length && (
        <details>
          <summary>Historial del trámite</summary>
          <ul className="historial">
            {r.movimientos.map((m, i) => (
              <li key={i}>
                <small>{horaRecepcion(m.creado)} · {m.nombre}</small>
                <span>{m.etapa}{m.codigo && ` · código ${m.codigo}`}{m.nota && ` · ${m.nota}`}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

/** Antes de generar la carta de conformidad: pregunta el año de gestión del estudiante. */
function VentanaGestion({
  despachado,
  alGenerar,
  alCancelar
}: {
  despachado: boolean;
  alGenerar: (gestion: number, despachar: boolean) => void;
  alCancelar: () => void;
}) {
  const ventana = useRef<HTMLDialogElement>(null);
  const actual = useCreditos().data?.gestion ?? new Date().getFullYear();
  const [gestion, setGestion] = useState(String(actual));
  const anio = Number(gestion);
  const valido = Number.isInteger(anio) && anio >= 1990 && anio <= 2100;
  useEffect(() => {
    ventana.current?.showModal();
  }, []);
  return (
    <dialog ref={ventana} className="ventana-requisito" onClose={alCancelar}>
      <form
        onSubmit={e => {
          e.preventDefault();
          if (valido) alGenerar(anio, !despachado);
        }}
      >
        <h2>¿De qué año es su gestión?</h2>
        <label htmlFor="carta-gestion" className="solo-texto">Año de gestión del estudiante</label>
        <input id="carta-gestion" type="number" min={1990} max={2100} required autoFocus value={gestion} onChange={e => setGestion(e.target.value)} />
        <div className="actions">
          <button className="primary">{despachado ? 'Generar carta' : 'Generar carta y marcar despachado'}</button>
          {!despachado && (
            <button type="button" className="button" disabled={!valido} onClick={() => alGenerar(anio, false)}>
              Solo generar la carta
            </button>
          )}
          <button type="button" className="button" onClick={alCancelar}>
            Cancelar
          </button>
        </div>
      </form>
    </dialog>
  );
}

/** Ventana emergente antes de recibir: confirma hasta qué semestre venció el estudiante. */
function VentanaRequisito({
  grupo,
  nombre,
  alConfirmar,
  alCancelar
}: {
  grupo: 'ts' | 'lic';
  nombre: string;
  alConfirmar: (r: RequisitoAcademico) => void;
  alCancelar: () => void;
}) {
  const ventana = useRef<HTMLDialogElement>(null);
  const [elegido, setElegido] = useState<RequisitoAcademico | ''>('');
  useEffect(() => {
    ventana.current?.showModal();
  }, []);
  return (
    <dialog ref={ventana} className="ventana-requisito" onClose={alCancelar}>
      <h2>Antes de recibir: ¿qué ya venció?</h2>
      <p className="muted">{nombre}. Revisa en su récord y marca el caso.</p>
      {CASOS[grupo].map(c => (
        <label key={c.valor} className={elegido === c.valor ? 'elegido' : ''}>
          <input type="radio" name="requisito" checked={elegido === c.valor} onChange={() => setElegido(c.valor)} />
          <span>
            <b>{c.titulo}</b>
            <small>{c.detalle}</small>
          </span>
        </label>
      ))}
      <div className="actions">
        <button type="button" className="primary" disabled={!elegido} onClick={() => elegido && alConfirmar(elegido)}>
          Sí, confirmado: registrar recepción
        </button>
        <button type="button" className="button" onClick={alCancelar}>
          Cancelar
        </button>
      </div>
    </dialog>
  );
}
