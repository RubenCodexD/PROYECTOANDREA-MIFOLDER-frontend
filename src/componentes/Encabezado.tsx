import { useEffect, useRef, useState, type RefObject } from 'react';
import '@fontsource/source-sans-3/400.css'; // letra de los créditos (parecida a Calibri)
import { Link, NavLink, useLocation } from 'react-router';

import { useCreditos, useUsuario } from '../api/consultas';
import { FondoConexiones } from './FondoConexiones';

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

/** Guarda la altura real de un elemento en una variable CSS (por ejemplo --alto-encabezado) y la
    actualiza si cambia: en el celular el menú ocupa dos filas y el pie es más alto. Con eso, la
    presentación de Inicio ocupa exactamente lo que queda de la pantalla. */
function useAltoEnVariable(ref: RefObject<HTMLElement | null>, variable: string) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => document.documentElement.style.setProperty(variable, el.getBoundingClientRect().height + 'px');
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    window.addEventListener('resize', medir); // también al girar el celular o cambiar la ventana
    return () => {
      observador.disconnect();
      window.removeEventListener('resize', medir);
    };
  }, [ref, variable]);
}

export function Encabezado() {
  const { usuario, esPersonal } = useUsuario();
  const { pathname } = useLocation();
  const [conSombra, setConSombra] = useState(false);
  const encabezado = useRef<HTMLElement>(null);
  useAltoEnVariable(encabezado, '--alto-encabezado');

  useEffect(() => {
    const alDesplazar = () => setConSombra(window.scrollY > 8);
    window.addEventListener('scroll', alDesplazar, { passive: true });
    alDesplazar();
    return () => window.removeEventListener('scroll', alDesplazar);
  }, []);

  // "Mis folders" queda marcado en la lista de folders y dentro de cada folder.
  const enFolders = pathname === '/folders' || pathname.startsWith('/folder/');
  const enKardex = /^\/(kardex|panel|editor)(\/|$)/.test(pathname);

  return (
    <header ref={encabezado} className={conSombra ? 'scrolled' : ''}>
      <FondoConexiones franja />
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
        <NavLink to="/enlaces">Enlaces</NavLink>
        <NavLink to="/cartas">Cartas</NavLink>
        <NavLink to="/guia">Ayuda</NavLink>
        {esPersonal && (
          <Link to="/kardex" className={enKardex ? 'active' : ''}>
            Kardex
          </Link>
        )}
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

/** Desarrolladores de Mi Folder. El de la autora brilla fuerte con su propio color;
    los demás, igual que el personal de Kardex. */
const AUTORA = 'Andrea Dayana Tancara Quispe';
const EQUIPO = ['Ruben Mamani Estaca', 'Maria Yuliana Flores Callari', 'Gisel Ariana Yanique Suxo'];

export function Pie() {
  const pie = useRef<HTMLElement>(null);
  useAltoEnVariable(pie, '--alto-pie');
  // El personal de Kardex sale de sus cuentas (técnico, consultor(a) y auxiliar activos). Cuando
  // cambia la gestión y el técnico actualiza al personal, el pie cambia solo.
  const creditos = useCreditos().data;
  const kardex = creditos?.kardex ?? [];
  return (
    <footer ref={pie}>
      <FondoConexiones franja />
      <strong>Mi Folder{creditos?.gestion ? ` · Gestión ${creditos.gestion}` : ''}</strong>
      <span>Orientación académica · Ingeniería de Sistemas</span>
      <small>
        Guía de apoyo. La aprobación corresponde a Kardex.
        <br />
        Procesamiento local. El PDF no se envía ni se conserva.
      </small>
      {kardex.length > 0 && (
        <ul className="creditos-kardex">
          {kardex.map(p => (
            <li key={p.nombre}>
              <span className="creditos-cargo">{p.cargo}:</span> <span className="creditos-nombre">{p.nombre}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="creditos">
        Desarrolladores: <span className="creditos-autora">{AUTORA}</span>
        {EQUIPO.map(n => (
          <span key={n}>
            <span className="creditos-coma">, </span>
            <span className="creditos-nombre">{n}</span>
          </span>
        ))}
      </p>
    </footer>
  );
}
