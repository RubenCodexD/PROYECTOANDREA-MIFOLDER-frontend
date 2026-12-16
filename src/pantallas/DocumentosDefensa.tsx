/* Actas y memorándums de defensa de grado, para el consultor(a) de Kardex.
   Se sube el Excel de la defensa (la hoja DATOS, con las mismas columnas que usa la combinación de
   correspondencia de Word) y se generan el acta y los memorándums de presidente, secretario, vocal y
   tutor en Word, más una planilla de control en Excel. Todo en esta computadora: el Excel no se envía. */
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';

import acta from '../assets/plantillas/acta-defensa.docx?url';
import memoPresidente from '../assets/plantillas/memo-presidente.docx?url';
import memoSecretario from '../assets/plantillas/memo-secretario.docx?url';
import memoTutor from '../assets/plantillas/memo-tutor.docx?url';
import memoVocal from '../assets/plantillas/memo-vocal.docx?url';
import {
  aFecha,
  camposDePlantilla,
  combinarCampos,
  crearExcel,
  crearZip,
  descargar,
  formatoFecha,
  generarDocx,
  generarDocxUnido,
  leerExcel,
  registrosDeExcel,
  sinAcentos,
  TIPO_DOCX,
  TIPO_XLSX,
  TIPO_ZIP,
  type Hoja,
  type Registro,
  type Valor
} from '../nucleo/documentos';
import { cronogramaDeExcel, type ConfigDefensa } from '../nucleo/listas';

interface Plantilla {
  clave: string;
  titulo: string;
  url: string;
  /** Columna con el número del documento (para el nombre del archivo). */
  numero: string;
}

const PLANTILLAS: Plantilla[] = [
  { clave: 'acta', titulo: 'Acta de defensa', url: acta, numero: 'ACTA_DEFENSA' },
  { clave: 'presidente', titulo: 'Memorándum · Presidente', url: memoPresidente, numero: 'MEMO_NRO_P' },
  { clave: 'secretario', titulo: 'Memorándum · Secretario', url: memoSecretario, numero: 'MEMO_NRO_S' },
  { clave: 'vocal', titulo: 'Memorándum · Vocal', url: memoVocal, numero: 'MEMO_NRO_V' },
  { clave: 'tutor', titulo: 'Memorándum · Tutor', url: memoTutor, numero: 'MEMO_NRO_T' }
];

/** Columnas del Excel de ejemplo (las de la hoja DATOS que ya usa Kardex). */
const COLUMNAS = [
  'N', 'MEMO_NRO_P', 'MEMO_NRO_S', 'MEMO_NRO_V', 'MEMO_NRO_T', 'FECHA_MEMO', 'RESOLUCION', 'FECHA_RESOLUCION',
  'FECHA_DEFENSA_TEXTO', 'HORA', 'POSTULANTE', 'PRESIDENTE', 'SECRETARIO', 'VOCAL', 'TUTOR', 'MODALIDAD', 'TITULO',
  'GENERO', 'CEDULA_IDENTIDAD', 'REG_UNIV', 'ACTA_DEFENSA', 'FECHA_DEFENSA', 'RESOLUCION_HCC'
];
const EJEMPLO = [
  1, 'P4-014', 'S14-014', 'V4-014', 'T4-004', '30 de noviembre de 2026', '548/2026', '24/11/2026',
  'martes 1 de diciembre de 2026', '10:00:00 am', 'APELLIDO APELLIDO NOMBRE', 'M. Sc. Lic. Ing. Nombre Apellido',
  'Lic. Nombre Apellido', 'Lic. Ing. Nombre Apellido', 'Lic. Ing. Nombre Apellido', 'PROYECTO DE GRADO',
  'TÍTULO DEL TRABAJO DE GRADO', 'F', '1234567', '200012345', 810, '2026-12-01', 548
];

const texto = (v: Valor) => (v === null || v === undefined ? '' : String(v).trim());
const fechaDefensa = (r: Registro) => {
  if (texto(r.FECHA_DEFENSA_TEXTO)) return texto(r.FECHA_DEFENSA_TEXTO);
  const f = aFecha(r.FECHA_DEFENSA ?? null);
  return f ? formatoFecha(f, "dddd d 'de' MMMM 'de' yyyy") : texto(r.FECHA_DEFENSA);
};

const hoyTexto = () => {
  const d = new Date();
  return formatoFecha(new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())), "d 'de' MMMM 'de' yyyy");
};

/** Datos que no están en el cronograma (la hoja CONFIG del Excel anterior). Se recuerdan. */
function configInicial(): ConfigDefensa {
  const porDefecto: ConfigDefensa = {
    fechaMemo: hoyTexto(), fechaResolucion: '', gestion: String(new Date().getFullYear()),
    prefijoPresidente: 'P', prefijoSecretario: 'S', prefijoVocal: 'V', prefijoTutor: 'T',
    nroInicial: 1, nroInicialTutor: 1, celdaInicio: '', modalidad: ''
  };
  try {
    return { ...porDefecto, ...JSON.parse(localStorage.getItem('defensa-config') || '{}'), fechaMemo: porDefecto.fechaMemo };
  } catch {
    return porDefecto;
  }
}

export function DocumentosDefensa() {
  const [deDatos, setDatos] = useState<{ archivo: string; hoja: string; columnas: string[]; filas: Registro[] } | null>(null);
  // Cronograma (hoja "4TA DEFENSA GRADO"): se vuelve a armar cuando cambian los datos del memorándum.
  const [cronograma, setCronograma] = useState<{ archivo: string; hojas: Hoja[] } | null>(null);
  const [config, setConfig] = useState<ConfigDefensa>(configInicial);
  const [generos, setGeneros] = useState<Record<number, string>>({});
  const lectura = useMemo(() => {
    if (!cronograma) return null;
    try {
      const r = cronogramaDeExcel(cronograma.hojas, config);
      return { ok: { archivo: cronograma.archivo, ...r, filas: r.filas.map((f, i): Registro => ({ ...f, GENERO: generos[i] ?? f.GENERO })) } };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [cronograma, config, generos]);
  const armado = lectura && 'ok' in lectura ? lectura.ok : null;
  const datos = cronograma ? armado : deDatos;
  const cambiarConfig = (k: keyof ConfigDefensa, v: string) => {
    const n = { ...config, [k]: k.startsWith('nro') ? Math.max(1, Number(v) || 1) : v };
    setConfig(n);
    try {
      localStorage.setItem('defensa-config', JSON.stringify(n));
    } catch {
      /* sin almacenamiento */
    }
  };
  const [elegidas, setElegidas] = useState<Set<number>>(new Set());
  const [docs, setDocs] = useState<Set<string>>(new Set(PLANTILLAS.map(p => p.clave)));
  const [propias, setPropias] = useState<Record<string, { nombre: string; datos: ArrayBuffer }>>({});
  const [campos, setCampos] = useState<Record<string, string[]>>({});
  const [estado, setEstado] = useState<{ trabajando?: string; error?: string; ok?: string }>({});

  // Qué columnas usa cada plantilla (para avisar si al Excel le falta alguna).
  useEffect(() => {
    let vivo = true;
    (async () => {
      const r: Record<string, string[]> = {};
      for (const p of PLANTILLAS) {
        const buf = propias[p.clave]?.datos ?? (await (await fetch(p.url)).arrayBuffer());
        r[p.clave] = await camposDePlantilla(buf);
      }
      if (vivo) setCampos(r);
    })().catch(() => {});
    return () => {
      vivo = false;
    };
  }, [propias]);

  const subirExcel = async (archivo: File) => {
    setEstado({ trabajando: 'Leyendo el Excel…' });
    try {
      const hojas = await leerExcel(await archivo.arrayBuffer());
      setDatos(null);
      setCronograma(null);
      setGeneros({});
      let r: { hoja: string; filas: Registro[] };
      try {
        const deHojaDatos = registrosDeExcel(hojas); // hoja DATOS (si la tiene)
        setDatos({ archivo: archivo.name, ...deHojaDatos });
        r = deHojaDatos;
      } catch (e) {
        // Sin hoja DATOS se lee como cronograma. Se guarda el Excel aunque no se reconozca, para que se pueda
        // indicar la celda donde empiezan los datos sin volver a subirlo.
        setCronograma({ archivo: archivo.name, hojas });
        try {
          r = cronogramaDeExcel(hojas, config);
        } catch (e2) {
          throw Error(`${(e2 as Error).message} Escribe abajo la celda donde empiezan los datos (por ejemplo A5).`);
        }
        void e;
      }
      if (!r.filas.length) throw Error(`La hoja ${r.hoja} no tiene postulantes.`);
      setElegidas(new Set(r.filas.map((_, i) => i)));
      setEstado({ ok: `Hoja "${r.hoja}": ${r.filas.length} postulante(s).` });
    } catch (e) {
      setDatos(null);
      setEstado({ error: (e as Error).message });
    }
  };

  // Al cambiar la celda de inicio (o el Excel) se vuelven a elegir todos los postulantes leídos.
  const cuantos = armado?.filas.length ?? 0;
  const firma = armado ? armado.archivo + armado.columnas.join() : '';
  useEffect(() => {
    if (cuantos) setElegidas(new Set(Array.from({ length: cuantos }, (_, i) => i)));
  }, [cuantos, firma]);

  const faltan = (clave: string) => (datos ? (campos[clave] ?? []).filter(c => !datos.columnas.includes(c)) : []);

  // Se marcan solos los documentos que este Excel puede llenar completos (se pueden cambiar a mano).
  const columnasLeidas = datos?.columnas.join() ?? '';
  useEffect(() => {
    if (!columnasLeidas || !PLANTILLAS.every(p => campos[p.clave])) return;
    const cols = columnasLeidas.split(',');
    const faltantes = (clave: string) => (campos[clave] ?? []).filter(c => !cols.includes(c)).length;
    const menos = Math.min(...PLANTILLAS.map(p => faltantes(p.clave)));
    setDocs(new Set(PLANTILLAS.filter(p => faltantes(p.clave) === menos).map(p => p.clave)));
  }, [columnasLeidas, campos]);
  const filas = datos ? datos.filas.filter((_, i) => elegidas.has(i)) : [];

  // El acta usa el género (Licenciado / Licenciada): sin ese dato no se genera.
  const sinGenero = filas.filter(r => !/^[FM]/.test(texto(r.GENERO).toUpperCase())).length;
  const faltaGenero = (clave: string) => clave === 'acta' && sinGenero > 0;

  const generarUnido = async (p: Plantilla) => {
    if (!filas.length) return;
    setEstado({ trabajando: 'Generando los documentos…' });
    try {
      const plantilla = propias[p.clave]?.datos ?? (await (await fetch(p.url)).arrayBuffer());
      descargar(
        await generarDocxUnido(plantilla, filas),
        `TODOS_${p.clave.toUpperCase()}_${new Date().toISOString().slice(0, 10)}.docx`,
        TIPO_DOCX
      );
      setEstado({ ok: `Listo: un Word con ${filas.length} documento(s) de "${p.titulo}".` });
    } catch (e) {
      setEstado({ error: (e as Error).message });
    }
  };

  const generarWord = async () => {
    if (!datos || !filas.length || !docs.size) return;
    if (docs.has('acta') && sinGenero) return setEstado({ error: `Falta marcar F o M a ${sinGenero} postulante(s) para las actas.` });
    setEstado({ trabajando: 'Generando los documentos…' });
    try {
      const archivos: { nombre: string; datos: Uint8Array }[] = [];
      for (const p of PLANTILLAS.filter(x => docs.has(x.clave))) {
        const plantilla = propias[p.clave]?.datos ?? (await (await fetch(p.url)).arrayBuffer());
        for (const r of filas) {
          const docx = await generarDocx(plantilla, xml => combinarCampos(xml, r));
          const nro = sinAcentos(texto(r[p.numero]) || texto(r.N));
          archivos.push({ nombre: `${sinAcentos(texto(r.POSTULANTE))}/${p.clave.toUpperCase()}_${nro}.docx`, datos: docx });
        }
      }
      descargar(await crearZip(archivos), `Defensa_actas_y_memos_${new Date().toISOString().slice(0, 10)}.zip`, TIPO_ZIP);
      setEstado({ ok: `Listo: ${archivos.length} documento(s) Word en un .zip (una carpeta por postulante).` });
    } catch (e) {
      setEstado({ error: (e as Error).message });
    }
  };

  const generarExcel = async () => {
    if (!filas.length) return;
    const cab = ['N°', 'POSTULANTE', 'C.I.', 'R.U.', 'ACTA', 'MEMO PRESIDENTE', 'MEMO SECRETARIO', 'MEMO VOCAL', 'MEMO TUTOR',
      'FECHA DEFENSA', 'HORA', 'PRESIDENTE', 'SECRETARIO', 'VOCAL', 'TUTOR', 'MODALIDAD', 'TÍTULO', 'RES. H.C.C.'];
    const cuerpo = filas.map((r, i) => [
      typeof r.N === 'number' ? r.N : i + 1, texto(r.POSTULANTE), texto(r.CEDULA_IDENTIDAD), texto(r.REG_UNIV),
      texto(r.ACTA_DEFENSA), texto(r.MEMO_NRO_P), texto(r.MEMO_NRO_S), texto(r.MEMO_NRO_V), texto(r.MEMO_NRO_T),
      fechaDefensa(r), texto(r.HORA), texto(r.PRESIDENTE), texto(r.SECRETARIO), texto(r.VOCAL), texto(r.TUTOR),
      texto(r.MODALIDAD), texto(r.TITULO), texto(r.RESOLUCION) || texto(r.RESOLUCION_HCC)
    ]);
    descargar(await crearExcel([{ nombre: 'Control de defensa', filas: [cab, ...cuerpo] }]), `Control_defensa_${new Date().toISOString().slice(0, 10)}.xlsx`, TIPO_XLSX);
    setEstado({ ok: 'Listo: se descargó la planilla de control en Excel.' });
  };

  const alternar = <T,>(conjunto: Set<T>, valor: T) => {
    const n = new Set(conjunto);
    if (n.has(valor)) n.delete(valor);
    else n.add(valor);
    return n;
  };

  return (
    <>
      <Link to="/kardex">← Kardex</Link>
      <span className="eyebrow" style={{ display: 'block', marginTop: 12 }}>
        Consultor(a) de Kardex
      </span>
      <h1>Actas y memorándums de defensa</h1>
      <p className="lead">Sube el cronograma de la defensa y descarga las actas y memorándums en Word (un .zip por postulante, o un solo Word por tipo), o la planilla de control en Excel.</p>

      <div className="panel">
        <h2>1. Excel de la defensa</h2>
        <p className="muted">
          Sube el <b>cronograma de defensa</b> (la hoja "4TA DEFENSA GRADO", el de un diplomado, etc.). Si los datos no
          empiezan donde el sistema los busca, al subirlo podrás escribir la <b>celda donde empiezan</b>. También sirve un
          Excel con hoja <b>DATOS</b> como el de la combinación de correspondencia.
        </p>
        <div className="actions">
          <label className="button primary" htmlFor="excel-defensa">
            📊 {estado.trabajando === 'Leyendo el Excel…' ? 'Leyendo…' : 'Subir el Excel (.xlsx)'}
          </label>
          <input
            id="excel-defensa"
            type="file"
            hidden
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={e => {
              const a = e.target.files?.[0];
              e.target.value = '';
              if (a) subirExcel(a);
            }}
          />
          <button
            type="button"
            className="button"
            onClick={async () => descargar(await crearExcel([{ nombre: 'DATOS', filas: [COLUMNAS, EJEMPLO] }]), 'Excel_de_ejemplo_defensa.xlsx', TIPO_XLSX)}
          >
            Descargar Excel de ejemplo
          </button>
        </div>
        <small className="muted">El Excel se lee en esta computadora; no se envía a ningún servidor.</small>
        {datos && (
          <p className="muted">
            <b>{datos.archivo}</b> · hoja {datos.hoja} · {datos.filas.length} postulante(s)
          </p>
        )}
      </div>

      {cronograma && (
        <div className="panel" style={{ marginTop: 20 }}>
          <h2>Cómo leer el cronograma</h2>
          <div className="nueva-persona-campos">
            <div>
              <label htmlFor="cfg-celdaInicio">Celda donde empiezan los datos (opcional)</label>
              <input id="cfg-celdaInicio" type="text" value={config.celdaInicio ?? ''} placeholder="Ej.: A5 (vacío = detectar sola)" maxLength={8} onChange={e => cambiarConfig('celdaInicio', e.target.value)} />
            </div>
          </div>
          <p className="muted">
            Es la celda del <b>primer postulante</b>; los encabezados se leen de la fila de arriba. {armado && (
              <>Ahora se leen los encabezados de la fila <b>{armado.filaEncabezados}</b> y los datos desde la fila <b>{armado.filaDatos}</b>.</>
            )}
          </p>
          {lectura && 'error' in lectura && <p className="aviso-error">{lectura.error}</p>}
          <h2>Datos para los memorándums</h2>
          <p className="muted">El cronograma no trae estos datos. Se recuerdan para la próxima vez.</p>
          <div className="nueva-persona-campos">
            {(
              [
                ['fechaMemo', 'Fecha del memorándum', 'text'],
                ['fechaResolucion', 'Fecha de la resolución H.C.C.', 'text'],
                ['gestion', 'Gestión de la resolución', 'text'],
                ['nroInicial', 'N° inicial (presidente, secretario, vocal)', 'number'],
                ['nroInicialTutor', 'N° inicial del tutor', 'number'],
                ['prefijoPresidente', 'Prefijo presidente', 'text'],
                ['prefijoSecretario', 'Prefijo secretario', 'text'],
                ['prefijoVocal', 'Prefijo vocal', 'text'],
                ['prefijoTutor', 'Prefijo tutor', 'text'],
                ['modalidad', 'Modalidad (si el Excel no la trae)', 'text']
              ] as const
            ).map(([k, etiqueta, tipo]) => (
              <div key={k}>
                <label htmlFor={`cfg-${k}`}>{etiqueta}</label>
                <input id={`cfg-${k}`} type={tipo} min={tipo === 'number' ? 1 : undefined} value={config[k] ?? ''} placeholder={k === 'fechaResolucion' ? '24/11/2026' : k === 'modalidad' ? 'Ej.: Diplomado' : undefined} onChange={e => cambiarConfig(k, e.target.value)} />
              </div>
            ))}
          </div>
          {!config.fechaResolucion.trim() && <p className="aviso-error">Falta la fecha de la resolución H.C.C.: los memorándums saldrían con ese espacio vacío.</p>}
        </div>
      )}

      {datos && (
        <>
          <div className="panel" style={{ marginTop: 20 }}>
            <h2>2. Documentos a generar</h2>
            <p className="muted">Marca solo los que necesitas. Los que el Excel no puede llenar completos salen sin marcar y con aviso.</p>
            <div className="permisos-lista">
              {PLANTILLAS.map(p => {
                const f = faltan(p.clave);
                return (
                  <div key={p.clave} className="doc-fila">
                  <label htmlFor={`doc-${p.clave}`}>
                    <input id={`doc-${p.clave}`} type="checkbox" checked={docs.has(p.clave)} onChange={() => setDocs(alternar(docs, p.clave))} />
                    <span>
                      {p.titulo}
                      {propias[p.clave] && <small className="muted"> · plantilla propia: {propias[p.clave].nombre}</small>}
                      {f.length > 0 && <small className="error-texto"> · al Excel le faltan: {f.join(', ')}</small>}
                    </span>
                  </label>
                    <button type="button" className="button" disabled={!filas.length || !!estado.trabajando || faltaGenero(p.clave)} onClick={() => generarUnido(p)}>
                      📄 Un Word con todos
                    </button>
                  </div>
                );
              })}
            </div>
            <details>
              <summary>Usar otra plantilla de Word (si cambia el formato en otra gestión)</summary>
              <p className="muted">
                Una plantilla es un Word con campos de combinación «COLUMNA» (Correspondencia → Insertar campo combinado). Los
                nombres de los campos deben ser los de las columnas del Excel.
              </p>
              {PLANTILLAS.map(p => (
                <div key={p.clave} className="plantilla-propia">
                  <label htmlFor={`pl-${p.clave}`}>{p.titulo}</label>
                  <input
                    id={`pl-${p.clave}`}
                    type="file"
                    accept=".docx"
                    onChange={async e => {
                      const a = e.target.files?.[0];
                      if (!a) return;
                      const buf = await a.arrayBuffer();
                      setPropias(x => ({ ...x, [p.clave]: { nombre: a.name, datos: buf } }));
                    }}
                  />
                </div>
              ))}
            </details>
          </div>

          <div className="panel" style={{ marginTop: 20 }}>
            <div className="section-head">
              <h2>3. Postulantes ({filas.length} de {datos.filas.length} elegidos)</h2>
              <button
                type="button"
                className="button"
                onClick={() => setElegidas(elegidas.size === datos.filas.length ? new Set() : new Set(datos.filas.map((_, i) => i)))}
              >
                {elegidas.size === datos.filas.length ? 'Quitar todos' : 'Elegir todos'}
              </button>
            </div>
            <div className="tabla-scroll">
              <table className="tabla">
                <thead>
                  <tr>
                    <th></th>
                    <th>Acta</th>
                    <th>Postulante</th>
                    <th>Defensa</th>
                    <th>Modalidad</th>
                    <th>Género</th>
                  </tr>
                </thead>
                <tbody>
                  {datos.filas.map((r, i) => (
                    <tr key={i}>
                      <td>
                        <input type="checkbox" aria-label={`Elegir a ${texto(r.POSTULANTE)}`} checked={elegidas.has(i)} onChange={() => setElegidas(alternar(elegidas, i))} />
                      </td>
                      <td>{texto(r.ACTA_DEFENSA)}</td>
                      <td>
                        {texto(r.POSTULANTE)}
                        <br />
                        <small className="muted">C.I. {texto(r.CEDULA_IDENTIDAD)} · R.U. {texto(r.REG_UNIV)}</small>
                      </td>
                      <td>
                        {fechaDefensa(r)}
                        <br />
                        <small className="muted">{texto(r.HORA)}</small>
                      </td>
                      <td>{texto(r.MODALIDAD)}</td>
                      <td>
                        {cronograma ? (
                          <select aria-label={`Género de ${texto(r.POSTULANTE)}`} value={texto(r.GENERO).charAt(0)} onChange={e => setGeneros(g => ({ ...g, [i]: e.target.value }))}>
                            <option value="">—</option>
                            <option value="F">F</option>
                            <option value="M">M</option>
                          </select>
                        ) : (
                          texto(r.GENERO)
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {datos && sinGenero > 0 && <p className="aviso-error">Marca F o M a {sinGenero} postulante(s) para poder generar las actas.</p>}
      {estado.error && <p className="aviso-error">{estado.error}</p>}
      {estado.ok && <p className="aviso-ok">✓ {estado.ok}</p>}
      {datos && (
        <div className="actions" style={{ marginTop: 16 }}>
          <button className="primary big" disabled={!filas.length || !docs.size || !!estado.trabajando} onClick={generarWord}>
            {estado.trabajando === 'Generando los documentos…' ? 'Generando…' : `Descargar Word (${filas.length * docs.size} documentos en .zip)`}
          </button>
          <button className="button big" disabled={!filas.length} onClick={generarExcel}>
            Descargar planilla en Excel
          </button>
        </div>
      )}
    </>
  );
}
