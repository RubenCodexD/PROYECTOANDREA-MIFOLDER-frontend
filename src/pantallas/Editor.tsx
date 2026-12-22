import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router';

import { useUsuario } from '../api/consultas';
import { Cargando } from '../componentes/Comunes';
import { actualizar, leerEstado, reemplazar, useEstado } from '../estado/almacen';
import { avisar } from '../estado/avisos';
import { CLAVES_NIVEL, esNivel, hoy, validar, type Nivel, type Requisito } from '../nucleo/folder';
import { achicarImagen, descargar, guardarImagen, leerImagen } from '../utilidades/imagenes';

const NOMBRES: Record<Nivel, string> = {
  azul: 'Folder azul · Técnico Superior',
  naranja: 'Folder naranja · Licenciatura',
  crema_ts: 'Folder crema · Técnico Superior',
  crema_lic: 'Folder crema · Licenciatura'
};

/** Editor de la guía: solo con la cuenta de Kardex. Los cambios se guardan para todos. */
export function Editor() {
  const { usuario, esPersonal, puede, cargando } = useUsuario();
  if (cargando) return <Cargando />;
  if (!puede('guia'))
    return (
      <section className="lock">
        <div className="lock-icon">🔐</div>
        <span className="eyebrow">Solo personal autorizado</span>
        <h1>Editor de la guía</h1>
        {usuario ? (
          <>
            <p className="lead">
              {esPersonal
                ? 'Tu cuenta no tiene permiso para editar la guía. Pídelo al Técnico Académico de Kardex.'
                : 'Tu cuenta es de estudiante, así que no puede editar la guía.'}
            </p>
            <Link className="button primary big" to={esPersonal ? '/kardex' : '/folders'}>
              {esPersonal ? 'Volver a Kardex' : 'Volver a mis folders'}
            </Link>
          </>
        ) : (
          <>
            <p className="lead">Esta sección es para el personal de Kardex. Ingresa con tu cuenta para continuar.</p>
            <Link className="button primary big" to="/personal/ingresar?next=/editor">
              Ingresar
            </Link>
          </>
        )}
      </section>
    );
  return <EditorGuia nombre={usuario!.nombre} />;
}

function EditorGuia({ nombre }: { nombre: string }) {
  const estado = useEstado();
  const nivel = estado.level;
  const items = estado.catalog[nivel];
  const [editando, setEditando] = useState<Requisito | 'nuevo' | null>(null);
  const [proceso, setProceso] = useState(estado.process[nivel]);
  const archivo = useRef<HTMLInputElement>(null);

  useEffect(() => setProceso(estado.process[nivel]), [nivel, estado.process]);

  const mover = (i: number, dir: -1 | 1) =>
    actualizar(b => {
      const l = b.catalog[b.level],
        j = i + dir;
      if (j >= 0 && j < l.length) [l[i], l[j]] = [l[j], l[i]];
    });
  const eliminar = (id: string) => {
    if (!confirm('¿Eliminar este requisito de la guía? Dejará de verse para todos.')) return;
    actualizar(b => {
      b.catalog[b.level] = b.catalog[b.level].filter(r => r.id !== id);
      delete b.progress['real:' + b.level + ':' + id];
    });
  };
  const imagen = async (id: string) => {
    if (
      (await leerImagen(id)) &&
      confirm('Este requisito ya tiene imagen. ¿Quieres QUITARLA? (Cancelar para reemplazarla)')
    ) {
      await guardarImagen(id, null);
      return avisar('Imagen quitada.');
    }
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/*';
    inp.onchange = async () => {
      try {
        const f = inp.files?.[0];
        if (!f) return;
        await guardarImagen(id, await achicarImagen(f));
        avisar(`Imagen guardada. Para otras computadoras copia el archivo en public/ejemplos/ del frontend como ${id}.jpg`);
      } catch (err) {
        avisar('No se guardó: ' + (err as Error).message);
      }
    };
    inp.click();
  };
  const exportar = () => {
    descargar(new Blob([JSON.stringify(leerEstado(), null, 2)], { type: 'application/json' }), 'mi-folder-respaldo.json');
    avisar('Respaldo preparado. Conserva el archivo descargado.');
  };
  const importar = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      if (f.size > 1_000_000) throw Error('El archivo supera 1 MB.');
      const nuevo = validar(JSON.parse(await f.text()));
      if (confirm('La importación reemplazará guía y avance locales. ¿Continuar?')) {
        reemplazar(nuevo);
        avisar('Respaldo importado.');
      }
    } catch (err) {
      avisar('No se importó: ' + (err as Error).message);
    }
  };
  const guardarProceso = (e: FormEvent) => {
    e.preventDefault();
    actualizar(b => {
      b.process[b.level] = proceso.trim();
    });
    avisar('Proceso guardado.');
  };

  return (
    <>
      <div className="admin-bar no-print">
        <span>🔓 Editando como {nombre}. Los cambios se guardan para todos.</span>
        <div className="actions">
          <Link className="button small" to="/kardex">
            Ir a Kardex
          </Link>
        </div>
      </div>
      <Link className="back" to="/folders">
        ← Volver
      </Link>
      <div className="page-title">
        <div>
          <span className="eyebrow">Solo personal de Kardex</span>
          <h1>Editor de la guía</h1>
        </div>
        <div className="actions">
          <button onClick={exportar}>Exportar respaldo</button>
          <button onClick={() => archivo.current?.click()}>Importar respaldo</button>
          <input ref={archivo} type="file" accept="application/json,.json" hidden onChange={importar} />
        </div>
      </div>
      <div className="callout info">
        <strong>Los cambios se guardan en la base de datos</strong> y todos los estudiantes ven la guía actualizada al abrir
        la página.
      </div>
      <div className="panel">
        <label htmlFor="editor-level">Folder que vas a editar</label>
        <select
          id="editor-level"
          value={nivel}
          onChange={e =>
            esNivel(e.target.value) &&
            actualizar(b => {
              b.level = e.target.value as Nivel;
            })
          }
        >
          {CLAVES_NIVEL.map(l => (
            <option key={l} value={l}>
              {NOMBRES[l]}
            </option>
          ))}
        </select>
        <div className="section-head">
          <h2>Requisitos reales ({items.length})</h2>
          <button
            className="primary"
            onClick={() => (items.length >= 100 ? avisar('Máximo 100 requisitos por folder.') : setEditando('nuevo'))}
          >
            + Agregar requisito
          </button>
        </div>
        <p className="muted">Usa la lista vigente. Incluye la fuente. Las flechas definen el orden de la carpeta.</p>
        <div className="callout info compact">
          📷 Usa <strong>Imagen</strong> para subir un ejemplo de cada documento. Usa documentos{' '}
          <strong>sin datos personales reales</strong> (tapa nombres y números). Se guardan en este navegador; para que se
          vean en todas las computadoras copia la imagen en la carpeta <code>public/ejemplos/</code> del repositorio del frontend
          con el nombre que indica cada requisito.
        </div>
        {items.length ? (
          items.map((r, i) => (
            <div className="editor-row" key={r.id}>
              <div>
                <strong>
                  {i + 1}. {r.title}
                </strong>
                <span className="tag">{r.verified ? 'Contrastado por editor local' : 'Fuente indicada · confirmar vigencia'}</span>{' '}
                <span className="tag">archivo: ejemplos/{r.id}.jpg</span>
              </div>
              <div className="actions">
                <button className="small" aria-label={`Subir ${r.title}`} disabled={i === 0} onClick={() => mover(i, -1)}>
                  ↑
                </button>
                <button
                  className="small"
                  aria-label={`Bajar ${r.title}`}
                  disabled={i === items.length - 1}
                  onClick={() => mover(i, 1)}
                >
                  ↓
                </button>
                <button className="small" onClick={() => imagen(r.id)}>
                  📷 Imagen
                </button>
                <button className="small" onClick={() => setEditando(r)}>
                  Editar
                </button>
                <button className="small danger" onClick={() => eliminar(r.id)}>
                  Eliminar
                </button>
              </div>
            </div>
          ))
        ) : (
          <div className="empty">
            <h3>Aún no hay requisitos reales</h3>
            <p>La demostración permanece separada de esta guía.</p>
          </div>
        )}
      </div>
      <form className="panel" onSubmit={guardarProceso}>
        <h2>¿Qué sigue después?</h2>
        <label htmlFor="process">Etapas, lugares, fuente y fecha de consulta</label>
        <textarea
          id="process"
          maxLength={6000}
          rows={6}
          placeholder="Completar solo con información confirmada por Kardex."
          value={proceso}
          onChange={e => setProceso(e.target.value)}
        />
        <p className="muted">Incluye fuente y fecha. Si desconoces el proceso, deja el campo vacío.</p>
        <button className="primary">Guardar proceso</button>
      </form>
      <Link
        className="button"
        to={`/folder/${nivel}`}
        onClick={() =>
          actualizar(b => {
            b.mode = 'real';
          })
        }
      >
        Ver mi guía real →
      </Link>
      {editando && <ModalRequisito requisito={editando === 'nuevo' ? null : editando} alCerrar={() => setEditando(null)} />}
    </>
  );
}

const CAMPOS_TEXTO = ['title', 'description', 'where', 'how', 'cost', 'time', 'check', 'condition', 'source', 'date'] as const;
const OBLIGATORIOS = ['title', 'description', 'where', 'how', 'check', 'source', 'date'] as const;

function ModalRequisito({ requisito, alCerrar }: { requisito: Requisito | null; alCerrar: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialogo.current?.showModal();
  }, []);

  const guardar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    const r = {} as Record<string, string>;
    for (const f of CAMPOS_TEXTO) r[f] = String(d.get(f) || '').trim();
    if (OBLIGATORIOS.some(f => !r[f])) return avisar('Completa los campos obligatorios.');
    const nuevo: Requisito = {
      ...(r as unknown as Requisito),
      id: requisito?.id || 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
      validity: d.get('validity') === 'gestion' ? 'gestion' : '',
      verified: d.get('verified') === 'on'
    };
    actualizar(b => {
      const l = b.catalog[b.level],
        i = l.findIndex(x => x.id === nuevo.id);
      if (i < 0) l.push(nuevo);
      else l.splice(i, 1, nuevo);
    });
    alCerrar();
    avisar('Requisito guardado.');
  };

  const v = (f: keyof Requisito) => (requisito ? String(requisito[f] ?? '') : f === 'date' ? hoy() : '');
  return (
    <dialog id="modal" ref={dialogo} onClose={alCerrar}>
      <form id="reqform" onSubmit={guardar}>
        <h2 id="mtitle">{requisito ? 'Editar requisito' : 'Nuevo requisito'}</h2>
        <label>
          Nombre
          <input name="title" required maxLength={160} defaultValue={v('title')} />
        </label>
        <label>
          Para qué sirve
          <textarea name="description" required maxLength={1200} defaultValue={v('description')} />
        </label>
        <label>
          Dónde conseguirlo
          <input name="where" required maxLength={400} defaultValue={v('where')} />
        </label>
        <label>
          Cómo obtenerlo
          <textarea name="how" required maxLength={1600} defaultValue={v('how')} />
        </label>
        <label>
          Costo informado
          <input name="cost" maxLength={150} placeholder="Por confirmar" defaultValue={v('cost')} />
        </label>
        <label>
          Tiempo u horario informado
          <input name="time" maxLength={150} placeholder="Por confirmar" defaultValue={v('time')} />
        </label>
        <label>
          Qué revisar
          <textarea name="check" required maxLength={1000} defaultValue={v('check')} />
        </label>
        <label>
          Condición de aplicabilidad
          <textarea name="condition" maxLength={2000} placeholder="Vacío para requisito general" defaultValue={v('condition')} />
        </label>
        <label>
          ¿Vence?
          <select name="validity" defaultValue={v('validity')}>
            <option value="">No vence</option>
            <option value="gestion">Sí, vale hasta el 31 de diciembre del año en que se saca</option>
          </select>
        </label>
        <label>
          Fuente consultada
          <input name="source" required maxLength={400} defaultValue={v('source')} />
        </label>
        <label>
          Fecha de consulta
          <input name="date" type="date" required defaultValue={v('date')} />
        </label>
        <label className="inline">
          <input type="checkbox" name="verified" defaultChecked={!!requisito?.verified} />
          Contrastado con la fuente por el editor local
        </label>
        <p className="muted">Esta marca no constituye certificación institucional.</p>
        <button className="primary">Guardar</button>
        <button type="button" onClick={() => dialogo.current?.close()}>
          Cancelar
        </button>
      </form>
    </dialog>
  );
}
