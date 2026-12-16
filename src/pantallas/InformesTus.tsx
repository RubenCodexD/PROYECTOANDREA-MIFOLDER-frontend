/* Informes técnicos de Kardex · Titulación Intermedia (TUS), para los becarios.
   Igual que el HTML original de Kardex, pero el récord del estudiante llena solo el nombre, C.I.,
   expedido, R.U., el tipo (1 o 2 planes) y la lista de gestiones de los correlativos.
   Todo se hace en esta computadora: el récord y el informe no se envían a ningún servidor. */
import { useState } from 'react';
import { Link } from 'react-router';

import { useCreditos, useUsuario } from '../api/consultas';
import plantilla1 from '../assets/plantillas/informe-tus-1-plan.docx?url';
import plantilla2 from '../assets/plantillas/informe-tus-2-planes.docx?url';
import {
  descargar,
  generaLista,
  generarDocx,
  nombreArchivoInforme,
  parseCorrelativos,
  rellenarInformeTus,
  renumera,
  TIPO_DOCX,
  type DatosInforme
} from '../nucleo/documentos';
import { EXPEDIDOS } from '../nucleo/record';
import { BuscarInscrito, CargarInscritos, useInscritos } from './Inscritos';
import { LeerRecord } from './Recepcion';

const guardado = (k: string, porDefecto = '') => {
  try {
    return localStorage.getItem('tus-' + k) ?? porDefecto;
  } catch {
    return porDefecto;
  }
};
const guardar = (k: string, v: string) => {
  try {
    localStorage.setItem('tus-' + k, v);
  } catch {
    /* sin almacenamiento */
  }
};
const hoyISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const VACIO = { nombre: '', ci: '', exp: 'LP.', ru: '', resInd: '', resConval: '', corr: '', convCorr: '', corrIni: '', corrCant: '' };

export function InformesTus() {
  const tecnicoActual = useCreditos().data?.kardex[0]?.nombre ?? '';
  const { esTecnico } = useUsuario();
  const inscritos = useInscritos().data;
  const [plan, setPlan] = useState<1 | 2>(1);
  const [f, setF] = useState({
    ...VACIO,
    informe: guardado('informe'),
    fecha: guardado('fecha', hoyISO()),
    resConv: guardado('resConv'),
    jefeRegistros: guardado('jefe', 'M. Sc. Lic. Félix Mamani Calle'),
    director: guardado('director', 'M. Sc. Ing. William Roque Roque'),
    tecnico: guardado('tecnico')
  });
  const [gestiones, setGestiones] = useState<string[]>([]);
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({});
  const [faltan, setFaltan] = useState<string[]>([]);
  const [hist, setHist] = useState<string[]>([]);
  const poner = (k: keyof typeof f, v: string) => setF(a => ({ ...a, [k]: v }));
  const tecnico = f.tecnico || tecnicoActual;

  let lista: string[] | null = null;
  try {
    lista = parseCorrelativos(f.corr);
  } catch {
    lista = null;
  }
  const conv = plan === 2 ? f.convCorr.split(/[\n;,]+/).map(s => s.replace(/\s+/g, '')).filter(Boolean) : [];
  const n = lista?.length ?? 0;

  const numerarGestiones = () => {
    const inicio = parseInt(f.corrIni, 10);
    if (!gestiones.length) return setMsg({ error: 'Primero sube el récord del estudiante.' });
    if (!inicio) return setMsg({ error: 'Escribe el número del primer correlativo (por ejemplo 2256).' });
    poner('corr', gestiones.map((g, i) => `${inicio + i}/${g}`).join('\n'));
    setMsg({});
  };
  const generarLista = () => {
    try {
      const cant = parseInt(f.corrCant, 10);
      if (!cant || cant < 1 || cant > 60) throw Error('Indica la cantidad de certificados (entre 1 y 60).');
      if (f.corr.trim() && !confirm('Ya hay una lista escrita. ¿Reemplazarla por la lista generada?')) return;
      poner('corr', generaLista(f.corrIni, cant).join('\n'));
      setMsg({});
    } catch (e) {
      setMsg({ error: (e as Error).message });
    }
  };

  const generar = async () => {
    setMsg({});
    const obligatorios: (keyof typeof f)[] = ['informe', 'fecha', 'nombre', 'ci', 'ru', 'resConv', 'resInd'];
    if (plan === 2) obligatorios.push('resConval', 'convCorr');
    const vacios: string[] = obligatorios.filter(k => !String(f[k]).trim());
    if (!n) vacios.push('corr');
    if (!tecnico.trim()) vacios.push('tecnico');
    setFaltan(vacios);
    if (vacios.length) return setMsg({ error: 'Faltan datos obligatorios (campos marcados en rojo).' });
    try {
      const d: DatosInforme = {
        plan,
        informe: f.informe.trim(),
        fecha: f.fecha,
        nombre: f.nombre.replace(/\s+/g, ' ').trim().toUpperCase(),
        ci: f.ci.replace(/\s+/g, ''),
        exp: f.exp,
        ru: f.ru.replace(/\s+/g, ''),
        resConv: f.resConv.replace(/\s+/g, ''),
        resInd: f.resInd.replace(/\s+/g, ''),
        resConval: f.resConval.replace(/\s+/g, ''),
        correlativos: parseCorrelativos(f.corr),
        convalidaciones: conv,
        jefeRegistros: f.jefeRegistros.trim(),
        director: f.director.trim(),
        tecnico: tecnico.trim()
      };
      const plantilla = await (await fetch(plan === 2 ? plantilla2 : plantilla1)).arrayBuffer();
      const docx = await generarDocx(plantilla, xml => (xml.includes('{{') ? rellenarInformeTus(xml, d) : xml));
      const nombre = nombreArchivoInforme(d);
      descargar(docx, nombre, TIPO_DOCX);
      setHist(h => [nombre, ...h]);
      setMsg({ ok: 'Listo: se descargó ' + nombre });
      guardar('resConv', d.resConv);
      guardar('fecha', d.fecha);
      guardar('jefe', d.jefeRegistros);
      guardar('director', d.director);
      if (f.tecnico) guardar('tecnico', f.tecnico);
      // Siguiente estudiante: el N° de informe sube en 1 y se limpian sus datos.
      const num = parseInt(d.informe, 10);
      const sig = isNaN(num) ? d.informe : String(num + 1).padStart(d.informe.length, '0');
      guardar('informe', sig);
      setF(a => ({ ...a, ...VACIO, informe: sig }));
      setGestiones([]);
    } catch (e) {
      setMsg({ error: (e as Error).message });
    }
  };

  const campo = (k: keyof typeof f, etiqueta: string, extra: Record<string, unknown> = {}) => (
    <div>
      <label htmlFor={`tus-${k}`}>{etiqueta}</label>
      <input id={`tus-${k}`} className={faltan.includes(k) ? 'campo-error' : undefined} value={f[k]} onChange={e => poner(k, e.target.value)} autoComplete="off" {...extra} />
    </div>
  );

  return (
    <>
      <Link to="/kardex">← Kardex</Link>
      <span className="eyebrow" style={{ display: 'block', marginTop: 12 }}>
        Becarios de Kardex
      </span>
      <h1>Informes técnicos · Titulación Intermedia (TUS)</h1>
      <p className="lead">Busca al estudiante, sube su récord, revisa los datos y descarga el informe en Word.</p>
      {esTecnico && <CargarInscritos />}

      <div className="informe-grid">
        <section>
          <div className="panel">
            <h2>1. Estudiante y récord</h2>
            {inscritos && !inscritos.total && (
              <p className="aviso-error">El técnico todavía no cargó el Excel de inscritos: llena los datos a mano.</p>
            )}
            <BuscarInscrito
              alEncontrar={i => {
                // Otro estudiante: no se arrastran los correlativos ni el récord del anterior.
                if (i.ci !== f.ci) setGestiones([]);
                setF(a => ({ ...a, ...(i.ci !== a.ci ? { corr: '', convCorr: '', corrIni: '', corrCant: '' } : {}), nombre: i.nombre, ci: i.ci, ru: i.ru }));
              }}
            />
            <LeerRecord
              alLeer={d => {
                setF(a => ({ ...a, nombre: d.nombre, ci: d.ci, exp: d.expedido ? d.expedido + '.' : a.exp, ru: d.ru, corrCant: String(d.gestiones.length) }));
                setGestiones(d.gestiones);
                if (d.planes.length > 1) setPlan(2);
                else if (d.planes.length === 1) setPlan(1);
              }}
            />
            {gestiones.length > 0 && (
              <p className="muted">
                {gestiones.length} gestiones en el récord · plan{plan === 2 ? 'es' : ''} de estudios:{' '}
                {plan === 2 ? '2 planes (convalidación)' : '1 plan'}.
              </p>
            )}
          </div>

          <div className="panel">
            <h2>2. Tipo de informe</h2>
            <div className="tipos-folder">
              {([1, 2] as const).map(p => (
                <label key={p} className={`tipo-folder${plan === p ? ' elegido' : ''}`}>
                  <input type="radio" name="plan" checked={plan === p} onChange={() => setPlan(p)} />
                  <b>{p === 1 ? '1 plan' : '2 planes'}</b>
                  <small>{p === 1 ? 'Solo Plan 4 (P.E. 4)' : 'Plan 3 y Plan 4, con convalidación/homologación'}</small>
                </label>
              ))}
            </div>
          </div>

          <div className="panel">
            <h2>3. Datos del informe y del estudiante</h2>
            <div className="nueva-persona-campos">
              {campo('informe', 'N° informe técnico KARDEX', { placeholder: '085', inputMode: 'numeric' })}
              {campo('fecha', 'Fecha del informe', { type: 'date' })}
            </div>
            {campo('nombre', 'Nombre completo (apellidos y nombres)', { placeholder: 'PEREZ QUISPE JUAN' })}
            <div className="nueva-persona-campos">
              {campo('ci', 'C.I.', { inputMode: 'numeric' })}
              <div>
                <label htmlFor="tus-exp">Expedido</label>
                <select id="tus-exp" value={f.exp} onChange={e => poner('exp', e.target.value)}>
                  {EXPEDIDOS.map(x => (
                    <option key={x}>{x}.</option>
                  ))}
                </select>
              </div>
              {campo('ru', 'R.U.', { inputMode: 'numeric' })}
            </div>
          </div>

          <div className="panel">
            <h2>4. Resoluciones H.C.C.</h2>
            <div className="nueva-persona-campos">
              {campo('resConv', 'Convocatoria', { placeholder: '347/2026' })}
              {campo('resInd', 'Resolución individual', { placeholder: '478/2026' })}
              {plan === 2 && campo('resConval', 'Convalidación / homologación', { placeholder: '563/2025' })}
            </div>
          </div>

          <div className="panel">
            <h2>5. Correlativos (certificados de calificaciones)</h2>
            <div className="nueva-persona-campos">
              {campo('corrIni', gestiones.length ? 'N° del primer correlativo' : 'Correlativo de inicio', {
                placeholder: gestiones.length ? '2256' : '2256/II/2020'
              })}
              {!gestiones.length && campo('corrCant', 'Cantidad de certificados', { type: 'number', min: 1, max: 60 })}
              <div style={{ alignSelf: 'end' }}>
                {gestiones.length ? (
                  <button type="button" className="primary" onClick={numerarGestiones}>
                    Numerar las {gestiones.length} gestiones del récord
                  </button>
                ) : (
                  <button type="button" className="primary" onClick={generarLista}>
                    Generar lista
                  </button>
                )}
              </div>
            </div>
            <label htmlFor="tus-corr">Lista de correlativos (un correlativo por línea; puedes editarla)</label>
            <textarea
              id="tus-corr"
              className={faltan.includes('corr') ? 'campo-error codigo' : 'codigo'}
              rows={8}
              spellCheck={false}
              value={f.corr}
              onChange={e => poner('corr', e.target.value)}
              placeholder={'2256/II/2020\n2257/I/2021\n2258/II/2021'}
            />
            <small className="muted">
              Revisa la lista con el récord. Para un verano o invierno edita la línea (por ejemplo 2259/III/2021 (VERANO)) y pulsa
              «Renumerar» para que los números sigan seguidos.
            </small>
            <div className="actions" style={{ marginTop: 8 }}>
              <button
                type="button"
                className="button"
                onClick={() => {
                  try {
                    poner('corr', renumera(f.corr));
                  } catch (e) {
                    setMsg({ error: (e as Error).message });
                  }
                }}
              >
                Renumerar desde la primera línea
              </button>
            </div>
            {plan === 2 && (
              <>
                <label htmlFor="tus-convCorr">Correlativo(s) de convalidación / homologación</label>
                <textarea id="tus-convCorr" className={faltan.includes('convCorr') ? 'campo-error codigo' : 'codigo'} rows={2} value={f.convCorr} onChange={e => poner('convCorr', e.target.value)} placeholder="1037/2025" />
                <small className="muted">Uno por línea (normalmente solo uno). Cada uno cuenta 1 juego = 3 certificados.</small>
              </>
            )}
          </div>

          <details className="panel">
            <summary>Firmas del informe (cambian con la gestión)</summary>
            {campo('jefeRegistros', 'A: Jefe de Registros y Admisiones')}
            {campo('director', 'VIA: Director de Carrera')}
            {campo('tecnico', 'DE: Técnico en Kardex Académico Universitario', { placeholder: tecnicoActual })}
            <small className="muted">El técnico sale de la cuenta del personal de Kardex; escribe aquí solo si quieres otro nombre.</small>
          </details>

          {msg.error && <p className="aviso-error">{msg.error}</p>}
          {msg.ok && <p className="aviso-ok">✓ {msg.ok}</p>}
          <div className="actions">
            <button className="primary big" onClick={generar}>
              Generar y descargar .docx
            </button>
            <button className="button" onClick={() => { setF(a => ({ ...a, ...VACIO })); setGestiones([]); setFaltan([]); setMsg({}); }}>
              Limpiar estudiante
            </button>
          </div>
        </section>

        <aside>
          <div className="panel resumen-informe">
            <h2>Resumen</h2>
            <div><span>Juegos de calificaciones</span><b>{n}</b></div>
            <div><span>Certificados (×3)</span><b>{n * 3}</b></div>
            {plan === 2 && <div><span>Certificados convalidación</span><b>{conv.length * 3}</b></div>}
            <div><span>Total de certificados</span><b>{(n + conv.length) * 3}</b></div>
          </div>
          <div className="panel">
            <h2>Generados ahora</h2>
            {hist.length ? (
              <ul className="historial">{hist.map(h => <li key={h}><small>{h}</small></li>)}</ul>
            ) : (
              <p className="muted">Aún no hay documentos.</p>
            )}
          </div>
          <p className="muted small">
            Funciona en esta computadora: el récord y los datos no se envían. Después de generar, el N° de informe sube en 1 y se
            limpian los datos del estudiante (la convocatoria y la fecha se conservan).
          </p>
        </aside>
      </div>
    </>
  );
}
