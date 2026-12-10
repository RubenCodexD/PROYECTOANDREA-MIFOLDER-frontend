import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';

import { useUsuario } from '../api/consultas';

function BotonTema() {
  const [oscuro, setOscuro] = useState(() => document.documentElement.dataset.theme === 'dark');
  const cambiar = () => {
    const raiz = document.documentElement;
    raiz.classList.add('theme-anim');
    const tema = oscuro ? 'light' : 'dark';
    raiz.dataset.theme = tema;
    try {
      localStorage.setItem('mi-folder-tema', tema);
    } catch {
      /* sin almacenamiento: el tema dura hasta cerrar la página */
    }
    setOscuro(!oscuro);
    setTimeout(() => raiz.classList.remove('theme-anim'), 500);
  };
  return (
    <button
      type="button"
      className="theme-toggle no-print"
      onClick={cambiar}
      aria-label={oscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
      title={oscuro ? 'Modo claro' : 'Modo oscuro'}
      aria-pressed={oscuro}
    >
      <span className="sun" aria-hidden="true">☀</span>
      <span className="moon" aria-hidden="true">☾</span>
    </button>
  );
}

export function Encabezado() {
  const { usuario, esKardex } = useUsuario();
  const { pathname } = useLocation();
  const [conSombra, setConSombra] = useState(false);

  useEffect(() => {
    const alDesplazar = () => setConSombra(window.scrollY > 8);
    window.addEventListener('scroll', alDesplazar, { passive: true });
    alDesplazar();
    return () => window.removeEventListener('scroll', alDesplazar);
  }, []);

  // "Mis folders" queda marcado en la lista de folders y dentro de cada folder.
  const enFolders = pathname === '/folders' || pathname.startsWith('/folder/');

  return (
    <header className={conSombra ? 'scrolled' : ''}>
      <Link className="brand" to="/">
        <span className="logo" aria-hidden="true"></span>
        Mi Folder
        <small>BETA</small>
      </Link>
      <nav>
        <NavLink to="/" end>
          Inicio
        </NavLink>
        <Link to="/folders" className={enFolders ? 'active' : ''}>
          Mis folders
        </Link>
        <NavLink to="/cartas">Cartas</NavLink>
        <NavLink to="/guia">Ayuda</NavLink>
        {esKardex && <NavLink to="/panel">Panel Kardex</NavLink>}
        <NavLink to="/asistente" className={({ isActive }) => 'nav-cta' + (isActive ? ' active' : '')}>
          Empezar
        </NavLink>
      </nav>
      <div className="header-tools no-print">
        {usuario ? (
          <Link className="cuenta-chip" to="/cuenta" title="Mi cuenta">
            <span className="avatar" aria-hidden="true">
              {usuario.nombre.charAt(0).toUpperCase()}
            </span>
            <span className="cuenta-nombre">{usuario.primerNombre}</span>
          </Link>
        ) : (
          <Link className="cuenta-chip invitado" to="/ingresar">
            <span className="avatar" aria-hidden="true">👤</span>
            <span className="cuenta-nombre">Ingresar</span>
          </Link>
        )}
        <BotonTema />
      </div>
    </header>
  );
}

/** Quienes crearon Mi Folder. La primera es la autora: su nombre brilla en otro color. */
const AUTORA = 'Andrea Dayana Tancara Quispe';
const EQUIPO = ['Ruben Mamani Estaca', 'Maria Yuliana Flores Callari', 'Gisel Ariana Yanique Suxo'];

export function Pie() {
  return (
    <footer>
      <strong>Mi Folder</strong>
      <span>Orientación académica · Ingeniería de Sistemas</span>
      <small>
        Guía de apoyo. La aprobación corresponde a Kardex.
        <br />
        Procesamiento local. El PDF no se envía ni se conserva.
      </small>
      <p className="creditos">
        Creado por <span className="creditos-autora">{AUTORA}</span>
        {EQUIPO.map(n => (
          <span key={n}>
            <span className="creditos-coma">, </span>
            {n}
          </span>
        ))}
      </p>
    </footer>
  );
}
