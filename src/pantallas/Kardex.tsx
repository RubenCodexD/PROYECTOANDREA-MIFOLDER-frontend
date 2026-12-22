/* Inicio del personal de Kardex: cada persona ve solo las herramientas que el técnico le permitió. */
import { Link } from 'react-router';

import { useUsuario } from '../api/consultas';
import type { Permiso } from '../api/tipos';

const HERRAMIENTAS: { permiso: Permiso | 'tecnico' | 'personal'; ruta: string; icono: string; titulo: string; texto: string }[] = [
  {
    permiso: 'recepcion',
    ruta: '/kardex/recepcion',
    icono: '📥',
    titulo: 'Recepción de folders',
    texto: 'Registra al estudiante (nombre, C.I., R.U.), el tipo de folder y revisa con checks lo que entrega. Queda la hora.'
  },
  {
    permiso: 'recepcion',
    ruta: '/kardex/comunicar',
    icono: '💬',
    titulo: 'Comunicar a estudiantes',
    texto: 'Avisa por WhatsApp el código de seguimiento o que ya pueden recoger su folder. Queda anotado quién avisó, si ya volvió y las observaciones.'
  },
  {
    permiso: 'informes',
    ruta: '/kardex/informes',
    icono: '📝',
    titulo: 'Informes técnicos TUS',
    texto: 'Sube el récord del estudiante: se llenan solos el nombre, C.I., expedido, R.U. y las gestiones. Descarga el Word.'
  },
  {
    permiso: 'documentos',
    ruta: '/kardex/documentos',
    icono: '📄',
    titulo: 'Actas y memorándums de defensa',
    texto: 'Sube el Excel de la defensa y genera el acta y los memorándums (presidente, secretario, vocal y tutor) en Word.'
  },
  {
    permiso: 'personal',
    ruta: '/convocatorias',
    icono: '📢',
    titulo: 'Convocatorias',
    texto: 'Publica una convocatoria en PDF o imagen. La ven todos los estudiantes, con o sin cuenta.'
  },
  {
    permiso: 'ver_panel',
    ruta: '/panel',
    icono: '📊',
    titulo: 'Seguimiento de estudiantes',
    texto: 'Estadísticas, estudiantes que necesitan atención, su historial y la fecha de colación.'
  },
  {
    permiso: 'guia',
    ruta: '/editor',
    icono: '✏️',
    titulo: 'Editar la guía de requisitos',
    texto: 'Cambia los documentos que se piden en cada folder. Los estudiantes ven el cambio al instante.'
  },
  {
    permiso: 'tecnico',
    ruta: '/panel/personal',
    icono: '👥',
    titulo: 'Personal y permisos',
    texto: 'Crea las cuentas del auxiliar, consultor(a) y becarios, marca qué puede hacer cada uno y entrega el cargo al cambiar la gestión.'
  }
];

export function Kardex() {
  const { usuario, esTecnico, puede } = useUsuario();
  const mias = HERRAMIENTAS.filter(h => h.permiso === 'personal' || (h.permiso === 'tecnico' ? esTecnico : puede(h.permiso)));
  return (
    <>
      <span className="eyebrow">{usuario?.cargo}</span>
      <h1>Hola, {usuario?.primerNombre}</h1>
      <p className="lead">
        {mias.length
          ? 'Estas son las herramientas de tu cargo. Elige una para empezar.'
          : 'Todavía no tienes herramientas asignadas. Pide al Técnico Kardex Académico Universitario que te dé permisos.'}
      </p>
      {usuario?.debeCambiarClave && (
        <p className="aviso-error">
          ⚠️ Todavía usas la contraseña que te dieron. <Link to="/cuenta">Cámbiala en Mi cuenta</Link>.
        </p>
      )}
      <div className="kardex-herramientas">
        {mias.map(h => (
          <Link key={h.ruta} className="panel kardex-herramienta" to={h.ruta}>
            <span className="kardex-icono" aria-hidden="true">
              {h.icono}
            </span>
            <strong>{h.titulo}</strong>
            <span className="muted">{h.texto}</span>
          </Link>
        ))}
      </div>
    </>
  );
}
