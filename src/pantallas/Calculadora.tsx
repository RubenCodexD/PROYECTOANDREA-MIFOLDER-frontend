import { useRef, useState, type ChangeEvent } from 'react';
import { Link, useNavigate } from 'react-router';

import { actualizar, useEstado } from '../estado/almacen';
import { avisar } from '../estado/avisos';
import { calcularCertificados, nivelBase, textoPlanes, type NivelBase } from '../nucleo/folder';
import { analizarRecord, elegibilidad, type ResultadoRecord } from '../nucleo/record';

type Lectura =
  | { estado: 'vacio' }
  | { estado: 'leyendo' }
  | { estado: 'error'; mensaje: string }
  | { estado: 'listo'; resultado: ResultadoRecord };

/** Contador de certificados: el estudiante sube su récord en PDF y se lee en su equipo. */
export function Calculadora() {
  const estado = useEstado();
  const navegar = useNavigate();
  const [nivel, setNivel] = useState<NivelBase>(() => nivelBase(estado.level));
  const [lectura, setLectura] = useState<Lectura>({ estado: 'vacio' });
  const [confirmado, setConfirmado] = useState(false);
  const turno = useRef(0); // si sube otro archivo antes de terminar, se descarta la lectura anterior

  const alElegirArchivo = async (e: ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0];
    e.target.value = '';
    if (!archivo) return;
    const mio = ++turno.current;
    setConfirmado(false);
    if (!archivo.name.toLowerCase().endsWith('.pdf') || archivo.size > 15_000_000)
      return setLectura({ estado: 'error', mensaje: 'Selecciona un archivo PDF de hasta 15 MB.' });
    setLectura({ estado: 'leyendo' });
    try {
      const resultado = await analizarRecord(await archivo.arrayBuffer());
      if (mio === turno.current) setLectura({ estado: 'listo', resultado });
    } catch (err) {
      if (mio === turno.current) setLectura({ estado: 'error', mensaje: (err as Error).message });
    }
  };

  const confirmar = () => {
    if (lectura.estado !== 'listo' || !confirmado) return avisar('Confirma la revisión del plan completo por Kardex.');
    if (!elegibilidad(lectura.resultado, nivel).canConfirm) return;
    const v = calcularCertificados(lectura.resultado.bands, lectura.resultado.homologadas);
    actualizar(b => {
      b.workflow[nivel].screened = true;
      b.workflow[nivel].purchase = {
        quantity: v.quantity,
        cost: v.cost,
        total: v.total,
        lines: v.lines,
        ...(v.homologadas ? { homologadas: v.homologadas } : {}),
        plans: lectura.resultado.plans || []
      };
      b.level = nivel;
    });
    navegar('/folder/' + nivel);
  };

  return (
    <>
      <Link className="back" to={`/folder/${nivel}`}>
        ← Volver a mis documentos
      </Link>
      <div className="page-title">
        <div>
          <span className="eyebrow">Certificados de calificaciones</span>
          <h1>Sube tu récord académico</h1>
          <p className="lead">Te decimos cuántos certificados de calificaciones necesitas y dónde comprarlos.</p>
        </div>
      </div>
      <div className="callout info compact">
        <strong>Solo el PDF digital del récord académico de asignaturas aprobadas.</strong> No historial, fotos ni
        escaneos. 🔒 Se lee en tu equipo, no se envía.
      </div>
      <div className="workspace">
        <section className="panel">
          <label htmlFor="record-level">Trámite que quieres iniciar</label>
          <select id="record-level" value={nivel} onChange={e => setNivel(e.target.value as NivelBase)}>
            <option value="azul">Técnico Superior · Folder azul</option>
            <option value="naranja">Licenciatura · Folder naranja</option>
          </select>
          <p>
            {nivel === 'azul'
              ? 'Para iniciar: todo octavo aprobado y folios correspondientes.'
              : 'Para iniciar: todo décimo aprobado y folios correspondientes.'}
          </p>
          <label htmlFor="record-pdf" className="dropzone">
            <span className="dz-icon">📄</span>
            <strong>Toca aquí o arrastra tu récord en PDF</strong>
            <small>Máximo 15 MB y 15 páginas</small>
            <input type="file" id="record-pdf" accept="application/pdf,.pdf" onChange={alElegirArchivo} />
          </label>
          <div id="record-result" role="status" aria-live="polite">
            {lectura.estado === 'leyendo' && (
              <div className="scanning">
                <span></span>Leyendo tu récord en este equipo…
              </div>
            )}
            {lectura.estado === 'error' && (
              <div className="callout" style={{ marginTop: 20 }}>
                <strong>No se pudo completar la revisión.</strong>
                <p>{lectura.mensaje}</p>
                <p>No se emitió cantidad de compra. Lleva el récord a Kardex para revisión.</p>
              </div>
            )}
            {lectura.estado === 'listo' && (
              <Resultado
                resultado={lectura.resultado}
                nivel={nivel}
                confirmado={confirmado}
                setConfirmado={setConfirmado}
                alConfirmar={confirmar}
              />
            )}
          </div>
        </section>
        <aside>
          <div className="panel">
            <h3>📍 ¿Dónde los compro?</h3>
            <p>
              En la ventanilla de <strong>venta de valores</strong>, donde se compran timbres.
            </p>
            <ul className="price-list">
              <li>
                <span>Certificados de calificaciones</span>
                <strong>los que te calculemos</strong>
              </li>
              <li>
                <span>Certificado de conclusión de estudios</span>
                <strong>juego de 4</strong>
              </li>
            </ul>
            <small className="muted">Lleva anotada tu cantidad para no comprar de más ni de menos.</small>
          </div>
        </aside>
      </div>
    </>
  );
}

function Resultado({
  resultado,
  nivel,
  confirmado,
  setConfirmado,
  alConfirmar
}: {
  resultado: ResultadoRecord;
  nivel: NivelBase;
  confirmado: boolean;
  setConfirmado: (v: boolean) => void;
  alConfirmar: () => void;
}) {
  const e = elegibilidad(resultado, nivel);
  if (!e.canConfirm)
    return (
      <div className="callout" style={{ marginTop: 20 }}>
        <h3>Consulta a Kardex antes de iniciar</h3>
        {!e.hasTarget && (
          <p>
            En este récord no aparecen asignaturas aprobadas del nivel {e.target}. El nivel más alto identificado es{' '}
            {resultado.maxLevel}.
          </p>
        )}
        {e.missing > 0 && (
          <p>
            Se identificaron {e.missing} asignaturas sin folio entre las correspondientes hasta el nivel {e.target}.
          </p>
        )}
        <p>
          La aplicación no autoriza ni rechaza un trámite oficial. Revisa la situación académica y los folios con Kardex
          antes de comprar formularios.
        </p>
      </div>
    );
  const planes = textoPlanes(resultado.plans);
  return (
    <div className="callout info" style={{ marginTop: 20 }}>
      <h3>✅ Récord leído correctamente</h3>
      <p>Encontramos materias de nivel {e.target} con sus folios.</p>
      {planes && <p>📘 {planes}</p>}
      {resultado.homologadas > 0 && (
        <p>
          🔁 Como tienes dos planes, las {resultado.homologadas} materias del plan anterior (homologadas) se cuentan
          aparte, de 8 en 8.
        </p>
      )}
      <p>Falta un último paso:</p>
      <label className="inline">
        <input type="checkbox" checked={confirmado} onChange={ev => setConfirmado(ev.target.checked)} /> Confirmo que
        Kardex revisó que tengo aprobado todo {e.target === 8 ? 'octavo' : 'décimo'} y que puedo iniciar este trámite.
      </label>
      <button type="button" className="primary" onClick={alConfirmar}>
        Ver cuántos certificados compro →
      </button>
    </div>
  );
}
