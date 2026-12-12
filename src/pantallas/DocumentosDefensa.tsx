/* Actas y memorándums de defensa de grado, para el consultor(a) de Kardex.
   Se sube el Excel de la defensa (la hoja DATOS, con las mismas columnas que usa la combinación de
   correspondencia de Word) y se generan el acta y los memorándums de presidente, secretario, vocal y
   tutor en Word, más una planilla de control en Excel. Todo en esta computadora: el Excel no se envía. */
import { useEffect, useState } from 'react';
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
  leerExcel,
  registrosDeExcel,
  sinAcentos,
  TIPO_XLSX,
  TIPO_ZIP,
  type Registro,
  type Valor
} from '../nucleo/documentos';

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

export function DocumentosDefensa() {
  const [datos, setDatos] = useState<{ archivo: string; hoja: string; columnas: string[]; filas: Registro[] } | null>(null);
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
      const r = registrosDeExcel(await leerExcel(await archivo.arrayBuffer()));
      if (!r.filas.length) throw Error(`La hoja ${r.hoja} no tiene postulantes.`);
      setDatos({ archivo: archivo.name, ...r });
      setElegidas(new Set(r.filas.map((_, i) => i)));
      setEstado({ ok: `Hoja "${r.hoja}": ${r.filas.length} postulante(s).` });
    } catch (e) {
      setDatos(null);
      setEstado({ error: (e as Error).message });
    }
  };

  const faltan = (clave: string) => (datos ? (campos[clave] ?? []).filter(c => !datos.columnas.includes(c)) : []);
  const filas = datos ? datos.filas.filter((_, i) => elegidas.has(i)) : [];

  const generarWord = async () => {
    if (!datos || !filas.length || !docs.size) return;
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
      <p className="lead">Sube el Excel de la defensa y descarga el acta y los memorándums en Word, o la planilla de control en Excel.</p>

      <div className="panel">
        <h2>1. Excel de la defensa</h2>
        <p className="muted">
          Usa la hoja <b>DATOS</b> de tu Excel (la misma que usaba la combinación de correspondencia de Word): una fila por
          postulante y estas columnas en la primera fila. Guarda el archivo en Excel antes de subirlo para que las fórmulas
          tengan su valor.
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

      {datos && (
        <>
          <div className="panel" style={{ marginTop: 20 }}>
            <h2>2. Documentos</h2>
            <div className="permisos-lista">
              {PLANTILLAS.map(p => {
                const f = faltan(p.clave);
                return (
                  <label key={p.clave} htmlFor={`doc-${p.clave}`}>
                    <input id={`doc-${p.clave}`} type="checkbox" checked={docs.has(p.clave)} onChange={() => setDocs(alternar(docs, p.clave))} />
                    <span>
                      {p.titulo}
                      {propias[p.clave] && <small className="muted"> · plantilla propia: {propias[p.clave].nombre}</small>}
                      {f.length > 0 && <small className="error-texto"> · al Excel le faltan: {f.join(', ')}</small>}
                    </span>
                  </label>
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
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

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
