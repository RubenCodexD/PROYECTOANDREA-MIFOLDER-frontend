/* "Enlaces de la carrera": los sistemas de la UPEA que usa el estudiante de Sistemas. */
import './enlaces.css';

/** Para agregar o cambiar un enlace, edita esta lista (la matrícula puede cambiar de dirección). */
const ENLACES = [
  {
    titulo: 'Inscripciones y notas',
    url: 'https://inscripcionessistemas.upea.bo/',
    boton: 'Entrar a Inscripciones',
    texto: 'El sistema de la carrera para inscribirte y revisar tu avance.',
    puntos: [
      'Inscribirte en las materias.',
      'Ver tus notas de parciales.',
      'Sacar tu formulario de inscripción y hacerlo sellar en Kardex, una vez inscrito en las materias.',
      'Ver el seguimiento académico: tus materias inscritas y con qué docente.'
    ],
    documentos: [
      'Certificado de Estudiante Regular',
      'Certificado de Deudas Pendientes',
      'Certificado Anti-autonomista',
      'Certificado de Becas DISBED',
      'Reporte de Historial Académico',
      'Reporte de Récord Académico'
    ]
  },
  {
    titulo: 'Matrícula y Formulario 01',
    url: 'https://matriculacion.upea.bo/6e56c5c3766bda500b0c353c32bfa6d36fc48c6e',
    boton: 'Entrar a Matriculación',
    texto: 'El sistema de matriculación de la universidad.',
    puntos: ['Sacar tu matrícula.', 'Sacar el Formulario 01.']
  },
  {
    titulo: 'Aula virtual (Moodle)',
    url: 'https://virtualsistemas.upea.bo/',
    boton: 'Entrar al Aula virtual',
    texto: 'La plataforma de la carrera para tus clases.',
    puntos: ['Ver las tareas que pone cada docente.', 'Revisar qué tareas tienes que entregar.']
  }
];

export function Enlaces() {
  return (
    <>
      <p className="eyebrow">Carrera de Ingeniería de Sistemas</p>
      <h1>Enlaces de la carrera</h1>
      <p className="muted">Cada enlace se abre en otra pestaña. Ingresa con tu cuenta de ese sistema.</p>
      <div className="enlaces">
        {ENLACES.map(e => (
          <section className="panel enlace" key={e.url}>
            <h2>{e.titulo}</h2>
            <p className="muted">{e.texto}</p>
            <ul>
              {e.puntos.map(p => (
                <li key={p}>{p}</li>
              ))}
            </ul>
            {e.documentos && (
              <>
                <h3>Certificados y reportes</h3>
                <ul>
                  {e.documentos.map(d => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              </>
            )}
            <a className="button primary" href={e.url} target="_blank" rel="noopener noreferrer">
              {e.boton} ↗
            </a>
            <small className="muted">{new URL(e.url).hostname}</small>
          </section>
        ))}
      </div>
    </>
  );
}
