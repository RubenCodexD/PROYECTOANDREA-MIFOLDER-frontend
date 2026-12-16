import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';

import { api } from '../api/cliente';
import { useUsuario } from '../api/consultas';
import { Anillo, ResultadoCompra } from '../componentes/Anillo';
import { NoEncontrado } from '../componentes/Comunes';
import { confeti } from '../componentes/efectos';
import { Ejemplo } from '../componentes/Ejemplo';
import { VentanaSeguir } from '../componentes/VentanaSeguir';
import { AvisoColacion, Banner, Modos } from '../componentes/Partes';
import { actualizar, leerEstado, pausa as almacenPausa, useEstado } from '../estado/almacen';
import { avisar } from '../estado/avisos';
import { CARTA_DE_REQUISITO } from '../nucleo/cartas';
import {
  aplicables,
  clave,
  esFecha,
  esNivel,
  estadoVigencia,
  fechaCorta,
  hoy,
  nivelBase,
  nivelCrema,
  NIVELES,
  requisitos,
  resumen,
  textoPlanes,
  type Estado,
  type Nivel,
  type NivelBase,
  type Requisito
} from '../nucleo/folder';

type Filtro = 'all' | 'pending' | 'done';

export function Folder() {
  const { nivel } = useParams();
  if (!esNivel(nivel)) return <NoEncontrado />;
  return <PantallaFolder key={nivel} nivel={nivel} />;
}

function PantallaFolder({ nivel }: { nivel: Nivel }) {
  const estado = useEstado();
  const base = nivelBase(nivel);
  const tramite = estado.workflow[base];

  // Entrar al folder lo deja como el folder actual; entrar al folder base marca la revisión inicial.
  // Se vuelve a revisar si cambia el estado (por ejemplo, cuando llega el avance guardado en la cuenta).
  useEffect(() => {
    const crema = nivel.startsWith('crema');
    if (estado.level !== nivel || (!crema && !tramite.screened))
      actualizar(b => {
        b.level = nivel;
        if (!crema) b.workflow[nivelBase(nivel)].screened = true;
      });
  }, [nivel, estado.level, tramite.screened]);

  if (nivel.startsWith('crema') && !tramite.returned) {
    return (
      <>
        <Link className="back" to="/folders">
          ← Mis folders
        </Link>
        <div className="panel">
          <h1>Primero completa la etapa anterior</h1>
          <p>
            El folder crema se prepara después de entregar el folder {base}, esperar su revisión y recibir la
            devolución de la documentación por Kardex.
          </p>
          <p>
            Estado declarado:{' '}
            {!tramite.screened
              ? 'revisión inicial pendiente'
              : !tramite.delivered
                ? 'folder inicial aún no entregado'
                : 'en espera de devolución'}
            .
          </p>
          <Link className="button primary" to={`/folder/${base}`}>
            Ir al folder {base}
          </Link>
        </div>
      </>
    );
  }
  return <ContenidoFolder estado={estado} nivel={nivel} />;
}

function ContenidoFolder({ estado, nivel }: { estado: Estado; nivel: Nivel }) {
  const [buscar, setBuscar] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('all');
  const [abiertos, setAbiertos] = useState<Set<string>>(new Set());
  const l = NIVELES[nivel],
    s = resumen(estado, nivel),
    todos = requisitos(estado, nivel),
    compra = !nivel.startsWith('crema') ? estado.workflow[nivel as NivelBase].purchase : null;
  const visibles = todos.filter(
    r =>
      r.title.toLocaleLowerCase().includes(buscar.toLocaleLowerCase()) &&
      (filtro === 'all' || !!estado.progress[clave(estado, r.id, nivel)] === (filtro === 'done'))
  );
  const siguiente = aplicables(estado, nivel).find(r => !estado.progress[clave(estado, r.id, nivel)]);

  const reiniciarModo = () => {
    setBuscar('');
    setFiltro('all');
    setAbiertos(new Set());
  };
  const marcar = (r: Requisito, marcado: boolean) => {
    const k = clave(estado, r.id, nivel);
    if (marcado && estadoVigencia(estado.dates[k], r.validity)?.status === 'vencido')
      return avisar('No puedes marcarlo: ya venció. Vuelve a hacer el depósito y anota la nueva fecha.');
    const antes = resumen(estado, nivel).percent;
    actualizar(b => {
      b.progress[k] = marcado;
    });
    if (antes < 100 && resumen(leerEstado(), nivel).percent >= 100) confeti();
  };
  const reiniciar = () => {
    if (!confirm('¿Reiniciar las marcas de este folder y modo? Se conservan los requisitos.')) return;
    actualizar(b => requisitos(b, nivel).forEach(r => delete b.progress[clave(b, r.id, nivel)]));
  };

  return (
    <>
      <Link className="back" to="/folders">
        ← Mis folders
      </Link>
      {compra && (
        <section className="panel purchase-card no-print">
          <div className="purchase-head">
            <span className="eyebrow">Tus certificados de calificaciones</span>
          </div>
          <ResultadoCompra cantidad={compra.quantity} />
        </section>
      )}
      <AvisoColacion />
      <div className="page-title">
        <div>
          <span className="eyebrow">{l.folder}</span>
          <h1>{l.name}</h1>
        </div>
      </div>
      <p className="print-head">
        Lista personal · {new Date().toLocaleDateString('es-BO')} · {s.done} de {s.total} marcados
      </p>
      <Banner />
      <div className="section-head no-print">
        <h2>Mis documentos</h2>
        <Modos alCambiar={reiniciarModo} />
      </div>
      <div className="workspace">
        <section>
          <div className="toolbar no-print">
            <input
              type="search"
              aria-label="Buscar documento"
              placeholder="Buscar un documento…"
              value={buscar}
              onChange={e => setBuscar(e.target.value)}
            />
            <select aria-label="Filtrar documentos" value={filtro} onChange={e => setFiltro(e.target.value as Filtro)}>
              <option value="all">Todos</option>
              <option value="pending">Pendientes</option>
              <option value="done">Reunidos</option>
            </select>
          </div>
          <div id="requirements">
            {!todos.length ? (
              <div className="empty">
                <h3>Tu guía real está por comenzar</h3>
                <p>Agrega los requisitos de la lista oficial y dónde obtenerlos.</p>
                <Link className="button primary" to="/editor">
                  Cargar requisitos
                </Link>
              </div>
            ) : !visibles.length ? (
              <div className="empty">
                <h3>No hay documentos en este filtro</h3>
                <p>Prueba otra búsqueda o selecciona Todos.</p>
              </div>
            ) : (
              visibles.map(r => (
                <TarjetaRequisito
                  key={r.id}
                  r={r}
                  estado={estado}
                  nivel={nivel}
                  abierto={abiertos.has(r.id)}
                  alAbrir={() => {
                    const n = new Set(abiertos);
                    if (n.has(r.id)) n.delete(r.id);
                    else n.add(r.id);
                    setAbiertos(n);
                  }}
                  alMarcar={m => marcar(r, m)}
                />
              ))
            )}
          </div>
        </section>
        <aside>
          <div className="panel">
            <span className="eyebrow">Tu avance</span>
            <div className="aside-ring">
              <Anillo porcentaje={s.percent} tamano="lg" />
              <p className="muted">
                <strong>
                  {s.done} de {s.total}
                </strong>{' '}
                reunidos
                {s.excluded > 0 && (
                  <>
                    <br />
                    {s.excluded} no aplican a tu caso
                  </>
                )}
              </p>
            </div>
            <h3>👉 Tu siguiente paso</h3>
            <p className="next-step">
              {!s.total
                ? 'Incorpora los requisitos contrastados con Kardex desde el editor.'
                : s.done === s.total
                  ? '¡Todo marcado! Revisa el orden y llévalo a Kardex.'
                  : siguiente?.title}
            </p>
            <Link className="button small primary faltan-boton" to="/faltan">
              📋 Ver lo que me falta
            </Link>
            <button className="small" onClick={reiniciar}>
              Reiniciar avance
            </button>
          </div>
          <div className="panel">
            <h3>Después de preparar</h3>
            <p style={{ whiteSpace: 'pre-line' }}>
              {estado.mode === 'demo'
                ? '1. Revisar la carpeta.\n2. Consultar el lugar de recepción.\n3. Atender observaciones.'
                : estado.process[nivel] ||
                  'Pendiente de confirmar con Kardex. No se han informado oficinas, plazos ni etapas oficiales.'}
            </p>
          </div>
          <PausaTramite modo={estado.mode} />
        </aside>
      </div>
      {!nivel.startsWith('crema') && <LineaTiempo base={nivel as NivelBase} estado={estado} />}
    </>
  );
}

function TarjetaRequisito({
  r,
  estado,
  nivel,
  abierto,
  alAbrir,
  alMarcar
}: {
  r: Requisito;
  estado: Estado;
  nivel: Nivel;
  abierto: boolean;
  alAbrir: () => void;
  alMarcar: (marcado: boolean) => void;
}) {
  const k = clave(estado, r.id, nivel),
    excluido = !!(r.condition && estado.excluded[k]),
    base = nivel.startsWith('crema') ? null : (nivel as NivelBase),
    compra = base ? estado.workflow[base].purchase : null,
    carta = CARTA_DE_REQUISITO[r.id];

  return (
    <article className="requirement">
      <div className="requirement-head">
        <input
          type="checkbox"
          id={`check-${r.id}`}
          disabled={excluido}
          checked={!!estado.progress[k]}
          onChange={e => alMarcar(e.target.checked)}
        />
        <label htmlFor={`check-${r.id}`}>
          <strong>{r.title}</strong>
          <span className="chips">
            <span className="chip">📍 {r.where}</span>
            {estado.mode === 'demo' ? (
              <span className="tag">Ejemplo ficticio</span>
            ) : (
              r.verified && <span className="tag ok">✓ Contrastado</span>
            )}
          </span>
        </label>
        <button className="small" onClick={alAbrir} aria-expanded={abierto} aria-controls={`details-${r.id}`}>
          {abierto ? 'Ocultar' : 'Ver más'}
        </button>
      </div>

      {/^(azul|naranja)_notas$/.test(r.id) && base && (
        <div className="req-tool no-print">
          {compra ? (
            <>
              <span>
                ✅ Ya calculaste: <strong>{compra.quantity} certificados</strong> · cómpralos en venta de valores
              </span>
              <Link className="button small" to="/calculadora">
                Volver a calcular
              </Link>
            </>
          ) : (
            <>
              <span>🧮 ¿Cuántos certificados compras? Sube tu récord y te lo calculamos.</span>
              <Link className="button small primary" to="/calculadora">
                Calcular con mi récord →
              </Link>
            </>
          )}
        </div>
      )}

      {carta && (
        <div className="req-tool no-print">
          <span>✍️ Llena tus datos y descarga esta carta lista para firmar.</span>
          <Link className="button small primary" to={`/cartas/${carta}`}>
            Generar mi carta →
          </Link>
        </div>
      )}

      {/^(azul|naranja)_plan$/.test(r.id) && (
        <div className="req-tool no-print">
          {base && estado.workflow[base].purchase?.plans?.length ? (
            <span>📘 {textoPlanes(estado.workflow[base].purchase!.plans)}</span>
          ) : (
            <>
              <span>
                📘 ¿Qué plan te corresponde? Aparece en tu récord. Súbelo en{' '}
                <strong>Certificados de calificaciones</strong> y te lo mostramos.
              </span>
              <Link className="button small" to="/calculadora">
                Subir mi récord
              </Link>
            </>
          )}
        </div>
      )}

      {r.validity === 'gestion' && <Vigencia r={r} estado={estado} nivel={nivel} />}

      {r.condition && (
        <div className="condition">
          <strong>Solo si:</strong> {r.condition}
          <label className="inline">
            <input
              type="checkbox"
              checked={excluido}
              onChange={e =>
                actualizar(b => {
                  b.excluded[k] = e.target.checked;
                })
              }
            />{' '}
            No es mi caso <small className="muted">(si dudas, pregunta en Kardex)</small>
          </label>
        </div>
      )}

      {abierto && (
        <div className="details" id={`details-${r.id}`}>
          <div className="example">
            <Ejemplo id={r.id} titulo={r.title} />
          </div>
          <dl>
            <dt>📄 Para qué sirve</dt>
            <dd>{r.description}</dd>
            <dt>📍 Dónde conseguirlo</dt>
            <dd>{r.where}</dd>
            <dt>🛠️ Cómo hacerlo</dt>
            <dd>{r.how}</dd>
            <dt>⏱ Tiempo</dt>
            <dd>{r.time || 'Por confirmar'}</dd>
            <dt>⚠️ Ojo antes de incluirlo</dt>
            <dd>{r.check}</dd>
          </dl>
          <div className="source">
            Fuente: {r.source} · {r.date}
          </div>
        </div>
      )}
    </article>
  );
}

/** Documentos que vencen (tenencia de documentos): el estudiante anota cuándo lo sacó y ve hasta cuándo vale. */
function Vigencia({ r, estado, nivel }: { r: Requisito; estado: Estado; nivel: Nivel }) {
  const k = clave(estado, r.id, nivel),
    fecha = estado.dates[k] || '',
    v = estadoVigencia(fecha, r.validity);
  const cambiarFecha = (valor: string) => {
    const vence = estadoVigencia(valor, r.validity);
    actualizar(b => {
      if (esFecha(valor)) b.dates[k] = valor;
      else delete b.dates[k];
      if (vence?.status === 'vencido' && b.progress[k]) b.progress[k] = false;
    });
    if (vence?.status === 'vencido' && estado.progress[k])
      avisar('Este documento ya venció: lo desmarcamos. Vuelve a hacer el depósito y sácalo de nuevo.');
  };
  return (
    <div className={`req-tool no-print validez ${v ? v.status : ''}`}>
      <span>
        {!v ? (
          '📅 Vale solo hasta el 31 de diciembre del año en que la sacas. Anota la fecha para avisarte.'
        ) : v.status === 'vencido' ? (
          <>
            ⚠️ <strong>Venció el {fechaCorta(v.end)}.</strong> Tienes que volver a hacer el depósito y sacarla de nuevo.
          </>
        ) : v.status === 'por_vencer' ? (
          <>
            ⏳ <strong>Vence pronto:</strong> vale hasta el {fechaCorta(v.end)} (
            {v.days === 0 ? 'hoy es el último día' : 'faltan ' + v.days + (v.days === 1 ? ' día' : ' días')}). Entrega
            tu folder antes.
          </>
        ) : (
          `✅ Vale hasta el ${fechaCorta(v.end)}.`
        )}
      </span>
      <label className="inline">
        ¿Cuándo la sacaste?{' '}
        <input type="date" value={fecha} max={hoy()} onChange={e => cambiarFecha(e.target.value)} />
      </label>
    </div>
  );
}

/** Entrega del folder base y devolución por Kardex (lo marca el estudiante). */
function LineaTiempo({ base, estado }: { base: NivelBase; estado: Estado }) {
  const w = estado.workflow[base];
  const { usuario } = useUsuario();
  const [seguir, setSeguir] = useState(false); // ventana "¿Quieres seguir tu trámite?" (sin cuenta)
  const entregar = () => {
    if (!usuario) return setSeguir(true); // sin cuenta no se guarda el avance: primero se registra
    if (!w.screened) return;
    if (confirm('¿Confirmas que ya entregaste físicamente este folder a Kardex?'))
      actualizar(b => {
        b.workflow[base].delivered = true;
      });
  };
  const devuelto = () => {
    if (!w.delivered) return;
    if (confirm('¿Confirmas que Kardex ya te devolvió la documentación después de revisar el folder inicial?'))
      actualizar(b => {
        b.workflow[base].returned = true;
      });
  };
  return (
    <section className="panel no-print timeline-panel">
      <h2>Entrega y devolución</h2>
      <ol className="timeline">
        <li className="done">Trámite iniciado</li>
        <li className={w.delivered ? 'done' : 'current'}>Entregar folder {base}</li>
        <li className={w.returned ? 'done' : w.delivered ? 'current' : ''}>Kardex lo devuelve</li>
        <li className={w.returned ? 'current' : ''}>Folder crema</li>
      </ol>
      <div className="actions">
        <button onClick={entregar} disabled={w.delivered}>
          {w.delivered ? '✓ Entregado' : '📦 Ya entregué mi folder'}
        </button>
        <button onClick={devuelto} disabled={!w.delivered || w.returned}>
          {w.returned ? '✓ Devuelto' : '📬 Kardex ya me lo devolvió'}
        </button>
        {w.returned && (
          <Link className="button primary" to={`/folder/${nivelCrema(base)}`}>
            Preparar folder crema →
          </Link>
        )}
      </div>
      <p className="muted">
        {usuario
          ? 'Lo marcas tú; el estado oficial lo ves en "Estado de tu folder en Kardex" (en Mis folders).'
          : 'Si deseas seguir tu trámite, regístrate gratis: tu progreso se guarda en tu cuenta.'}
      </p>
      {seguir && <VentanaSeguir alCerrar={() => setSeguir(false)} />}
    </section>
  );
}

/** "¿Pausaste tu trámite?": el estudiante con cuenta le avisa a Kardex por qué. */
function PausaTramite({ modo }: { modo: Estado['mode'] }) {
  const { usuario, esPersonal, motivos } = useUsuario();
  const pausa = almacenPausa.usar();
  const [enviando, setEnviando] = useState(false);
  if (!usuario || esPersonal || modo !== 'real') return null;

  const registrar = async (datos: { motivo: string; detalle?: string | null }) => {
    setEnviando(true);
    try {
      const r = await api<{ pausa: typeof pausa }>('POST', 'seguimiento', datos);
      almacenPausa.poner(r.pausa);
      avisar(r.pausa ? 'Gracias por avisar. Cuando quieras seguir, presiona "Retomar".' : '¡Bien! Tu trámite sigue en marcha.');
    } catch (e) {
      avisar('No se pudo enviar: ' + (e as Error).message);
    } finally {
      setEnviando(false);
    }
  };
  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    registrar({ motivo: String(d.get('motivo')), detalle: String(d.get('detalle') || '').trim() || null });
  };

  if (pausa)
    return (
      <div className="panel pausa-tramite no-print">
        <h3>⏸️ Trámite en pausa</h3>
        <p className="muted">
          Motivo: {pausa.motivo}
          <br />
          Desde el {fechaCorta(pausa.desde)}
        </p>
        <button className="small primary" disabled={enviando} onClick={() => registrar({ motivo: 'retomado' })}>
          Retomar mi trámite
        </button>
      </div>
    );
  return (
    <details className="panel pausa-tramite no-print">
      <summary>
        <strong>¿Pausaste tu trámite?</strong>
      </summary>
      <p className="muted">Cuéntale a Kardex por qué. Así pueden ayudarte o mejorar el proceso.</p>
      <form onSubmit={enviar}>
        <select name="motivo" required defaultValue="">
          <option value="">Elige un motivo…</option>
          {Object.entries(motivos).map(([k, t]) => (
            <option key={k} value={k}>
              {t}
            </option>
          ))}
        </select>
        <textarea name="detalle" maxLength={500} rows={3} placeholder="Detalle (opcional)"></textarea>
        <button className="small" disabled={enviando}>
          Avisar a Kardex
        </button>
      </form>
    </details>
  );
}
