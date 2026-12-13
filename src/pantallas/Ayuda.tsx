import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { borrarAvance } from '../estado/almacen';
import { avisar } from '../estado/avisos';
import { cartaVacia } from '../nucleo/cartas';
import { datosCarta } from './Cartas';

const PREGUNTAS: [string, ReactNode][] = [
  [
    '¿Por dónde empiezo?',
    <>
      Entra a <Link to="/asistente">Empezar mi trámite</Link>. Te hace dos preguntas y te muestra solo lo que necesitas.
    </>
  ],
  [
    '¿Qué necesito para iniciar?',
    'Técnico Superior: octavo semestre completo y sus folios. Licenciatura: décimo semestre completo y sus folios. Kardex revisa tu plan de estudios.'
  ],
  [
    '¿Cuántos certificados de calificaciones compro?',
    <>
      En tus documentos, abre el requisito <strong>Certificados de calificaciones</strong> y sube tu récord: Mi Folder te
      dice la cantidad exacta. Si tu récord tiene dos planes de estudios, también cuenta la homologación.
    </>
  ],
  [
    '¿Dónde los compro?',
    'En la ventanilla de venta de valores, donde se compran timbres. Ahí también se compra el juego de 4 certificados de conclusión de estudios.'
  ],
  [
    '¿Qué récord debo subir?',
    'El récord académico de asignaturas aprobadas en PDF digital original. No sirve el historial, fotos ni escaneos.'
  ],
  ['¿Mi récord se envía a internet?', 'No. Se lee en tu propio equipo y no se guarda.'],
  [
    '¿Cuándo preparo el folder crema?',
    'Después de entregar el folder azul o naranja y de que Kardex te lo devuelva revisado.'
  ],
  ['¿El 100 % significa que ya está aprobado?', 'No. Solo indica que marcaste todo. La revisión oficial la hace Kardex.'],
  [
    '¿Cómo guardo mi avance?',
    <>
      Crea tu cuenta en <Link to="/registro">Registrarme</Link>: tu avance se guarda y lo ves desde cualquier equipo. Sin
      cuenta, se guarda solo en este navegador.
    </>
  ]
];

export function Ayuda() {
  const borrar = () => {
    if (
      !confirm(
        '¿Borrar tu avance, tus marcas y el estado de tu trámite en este equipo? La guía de requisitos se conserva.'
      )
    )
      return;
    borrarAvance();
    datosCarta.poner(cartaVacia());
    avisar('Tus datos se borraron de este equipo.');
  };
  return (
    <div className="guide">
      <span className="eyebrow">Ayuda</span>
      <h1>Preguntas frecuentes</h1>
      <p className="lead">Las dudas que más llegan a Kardex, respondidas en corto.</p>
      <div className="faq">
        {PREGUNTAS.map(([p, r], i) => (
          <details key={p} open={i === 0}>
            <summary>{p}</summary>
            <p>{r}</p>
          </details>
        ))}
      </div>
      <div className="panel note">
        <strong>Importante:</strong> Mi Folder es una guía de apoyo. La revisión y aprobación oficial siempre la hace
        Kardex.
      </div>
      <div className="actions">
        <Link className="button primary" to="/asistente">
          Empezar mi trámite →
        </Link>
        <Link className="button" to="/editor">
          🔐 Acceso Kardex
        </Link>
      </div>
      <div className="panel privacy">
        <h2>🔒 Tus datos están protegidos</h2>
        <ul>
          <li>
            Tu récord se lee en tu equipo y <strong>nunca se envía a internet</strong> ni se guarda.
          </li>
          <li>Los datos de tu carta se borran al cerrar la página.</li>
          <li>
            Sin cuenta, tu avance se guarda solo en este navegador. Con tu cuenta, se guarda en Mi Folder y solo tú lo
            ves.
          </li>
        </ul>
        <p className="muted">
          ¿Usaste una computadora compartida (feria, laboratorio, Kardex)? Borra tu avance antes de irte.
        </p>
        <button className="danger" onClick={borrar}>
          Borrar mis datos de este equipo
        </button>
      </div>
    </div>
  );
}
