/* "¿Quieres seguir tu trámite?": ventana para quien aún no tiene cuenta y marca "Ya entregué mi folder".
   - Quien venció todo 6º semestre (Técnico Superior con monografía) primero confirma su semestre
     subiendo su récord: se comprueba que sea un récord (no un historial) y se vuelve a contar.
   - Después crea su cuenta gratis (con Google o con correo) y su avance queda guardado. */
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Link, useNavigate } from 'react-router';

import { actualizar } from '../estado/almacen';
import { avisar } from '../estado/avisos';
import { registroPrevio } from '../estado/registroPrevio';
import { calcularCertificados } from '../nucleo/folder';
import { analizarRecord, elegibilidadSemestre, leerDatosRecord, type ResultadoRecord } from '../nucleo/record';
import { useEntrar } from '../pantallas/Cuentas';
import { BotonGoogle } from './BotonGoogle';
import './seguir.css';

type Lectura =
  | { estado: 'vacio' }
  | { estado: 'leyendo' }
  | { estado: 'error'; mensaje: string }
  | { estado: 'listo'; resultado: ResultadoRecord; ru: string; nombre: string };

export function VentanaSeguir({ alCerrar }: { alCerrar: () => void }) {
  const ventana = useRef<HTMLDialogElement>(null);
  const navegar = useNavigate();
  const entrar = useEntrar();
  const [paso, setPaso] = useState<'inicio' | 'record' | 'cuenta'>('inicio');
  const [lectura, setLectura] = useState<Lectura>({ estado: 'vacio' });
  const [ru, setRu] = useState('');
  const turno = useRef(0);
  useEffect(() => {
    ventana.current?.showModal();
  }, []);

  const leer = async (e: ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0];
    e.target.value = '';
    if (!archivo) return;
    const mio = ++turno.current;
    if (!archivo.name.toLowerCase().endsWith('.pdf') || archivo.size > 15_000_000)
      return setLectura({ estado: 'error', mensaje: 'Selecciona un archivo PDF de hasta 15 MB.' });
    setLectura({ estado: 'leyendo' });
    try {
      const datos = await archivo.arrayBuffer();
      // Cada lectura recibe su propia copia: PDF.js se queda con la que recibe.
      const resultado = await analizarRecord(datos.slice(0)); // falla si es un historial o no se entiende el PDF
      const alumno = await leerDatosRecord(datos.slice(0)).catch(() => null);
      if (mio !== turno.current) return;
      if (!elegibilidadSemestre(resultado, 6).canConfirm)
        return setLectura({
          estado: 'error',
          mensaje:
            'En este récord no aparecen todas las materias aprobadas de 6º semestre con su folio. ' +
            'Consulta en Kardex tu situación antes de iniciar el trámite.'
        });
      setLectura({ estado: 'listo', resultado, ru: alumno?.ru ?? '', nombre: alumno?.nombre ?? '' });
    } catch (err) {
      if (mio === turno.current) setLectura({ estado: 'error', mensaje: (err as Error).message });
    }
  };

  const confirmarSemestre = () => {
    if (lectura.estado !== 'listo') return;
    const { resultado } = lectura;
    // El conteo se hace de nuevo con este récord y queda guardado en el avance del trámite.
    const v = calcularCertificados(resultado.bands, resultado.homologadas);
    actualizar(b => {
      b.level = 'azul';
      b.workflow.azul.screened = true;
      b.workflow.azul.purchase = {
        quantity: v.quantity,
        cost: v.cost,
        total: v.total,
        lines: v.lines,
        ...(v.homologadas ? { homologadas: v.homologadas } : {}),
        plans: resultado.plans || []
      };
    });
    registroPrevio.poner({ ru: lectura.ru, nombre: lectura.nombre });
    setRu(lectura.ru);
    setPaso('cuenta');
  };

  const alEntrarConGoogle = (u: Parameters<typeof entrar>[0]) => {
    entrar(u);
    avisar('¡Listo! Tu avance ahora se guarda en tu cuenta.');
    alCerrar();
    navegar('/folders', { replace: true });
  };

  return (
    <dialog ref={ventana} className="ventana-requisito ventana-seguir" onClose={alCerrar}>
      {paso === 'inicio' && (
        <>
          <h2>¿Quieres seguir tu trámite?</h2>
          <p className="muted">
            <strong>Regístrate gratis.</strong> Se guarda tu progreso en tu cuenta y ves en qué parte está tu folder en
            Kardex.
          </p>
          <p>
            <strong>¿Hasta qué semestre venciste todas tus materias?</strong>
          </p>
          <button type="button" className="opcion-seguir" onClick={() => setPaso('record')}>
            <b>Todo 6º semestre</b>
            <small>Técnico Superior con monografía. Antes de registrarte confirmamos tu semestre con tu récord.</small>
          </button>
          <button type="button" className="opcion-seguir" onClick={() => setPaso('cuenta')}>
            <b>Todo 8º o 10º semestre</b>
            <small>Técnico Superior directo o Licenciatura. Sigues directo al registro.</small>
          </button>
          <div className="actions">
            <button type="button" className="button" onClick={alCerrar}>
              Ahora no
            </button>
          </div>
        </>
      )}

      {paso === 'record' && (
        <>
          <h2>Confirma tu semestre</h2>
          <p className="muted">
            Sube tu <strong>récord académico de asignaturas aprobadas</strong> (PDF digital), no el historial. Se lee en
            tu equipo y no se envía a internet.
          </p>
          <label htmlFor="seguir-record" className="dropzone">
            <span className="dz-icon">📄</span>
            <strong>Toca aquí para subir tu récord en PDF</strong>
            <small>Máximo 15 MB y 15 páginas</small>
            <input type="file" id="seguir-record" accept="application/pdf,.pdf" onChange={leer} />
          </label>
          <div role="status" aria-live="polite">
            {lectura.estado === 'leyendo' && (
              <div className="scanning">
                <span></span>Verificando que sea un récord y no un historial…
              </div>
            )}
            {lectura.estado === 'error' && (
              <p className="aviso-error">
                <strong>No se pudo confirmar.</strong> {lectura.mensaje}
              </p>
            )}
            {lectura.estado === 'listo' && (
              <div className="callout info">
                <h3>✅ Es un récord académico</h3>
                <p>
                  Aparecen aprobadas todas tus materias de 6º semestre con su folio. Contamos de nuevo:{' '}
                  <strong>
                    {calcularCertificados(lectura.resultado.bands, lectura.resultado.homologadas).quantity} certificados
                    de calificaciones
                  </strong>
                  . Kardex confirma la cantidad al revisar tu folder.
                </p>
                <button type="button" className="primary" onClick={confirmarSemestre}>
                  Confirmar mi semestre y continuar →
                </button>
              </div>
            )}
          </div>
          <div className="actions">
            <button type="button" className="button" onClick={() => setPaso('inicio')}>
              ← Volver
            </button>
          </div>
        </>
      )}

      {paso === 'cuenta' && (
        <>
          <h2>Crea tu cuenta gratis</h2>
          <p className="muted">Así tu progreso se guarda y lo ves desde cualquier computadora o celular.</p>
          <BotonGoogle ru={ru} alEntrar={alEntrarConGoogle} />
          <div className="actions">
            <button
              type="button"
              className="primary"
              onClick={() => {
                alCerrar();
                navegar('/registro');
              }}
            >
              Crear cuenta con mi correo
            </button>
            <button type="button" className="button" onClick={alCerrar}>
              Ahora no
            </button>
          </div>
          <p className="muted">
            ¿Ya tienes cuenta?{' '}
            <Link to="/ingresar" onClick={alCerrar}>
              Ingresa
            </Link>
            .
          </p>
        </>
      )}
    </dialog>
  );
}
