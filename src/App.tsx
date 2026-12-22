import { lazy, Suspense, useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router';

import { useUsuario } from './api/consultas';
import type { Permiso } from './api/tipos';
import { Cargando, NoEncontrado, PantallaError } from './componentes/Comunes';
import { AvisoRecoger } from './componentes/AvisoRecoger';
import { CompletarPerfil } from './componentes/CompletarPerfil';
import { activarApariciones, activarOndas, animarEntrada } from './componentes/efectos';
import { FondoConexiones } from './componentes/FondoConexiones';
import { Encabezado, Pie } from './componentes/Encabezado';
import { GuiaInicio } from './componentes/GuiaInicio';
import { Presentacion } from './componentes/Presentacion';
import { Sincronizar } from './componentes/Sincronizar';
import { aviso, recienSalio } from './estado/avisos';
import { esNivel, NIVELES } from './nucleo/folder';
import { Asistente } from './pantallas/Asistente';
import { Ayuda } from './pantallas/Ayuda';
import { Calculadora } from './pantallas/Calculadora';
import { Cartas } from './pantallas/Cartas';
import { Convocatorias } from './pantallas/Convocatorias';
import { Cuenta, Ingresar, IngresarPersonal, Registro } from './pantallas/Cuentas';
import { Editor } from './pantallas/Editor';
import { Enlaces } from './pantallas/Enlaces';
import { Faltan } from './pantallas/Faltan';
import { Folder } from './pantallas/Folder';
import { MisFolders } from './pantallas/MisFolders';
import { Panel } from './pantallas/Panel';
import { PanelEstudiante } from './pantallas/PanelEstudiante';
import { PanelPersonal } from './pantallas/PanelPersonal';
import { Kardex } from './pantallas/Kardex';
import { Comunicar } from './pantallas/Comunicar';
import { RecepcionDetalle, RecepcionLista } from './pantallas/Recepcion';

// Herramientas del personal que pesan más (plantillas Word y Excel): se descargan solo al abrirlas.
const InformesTus = lazy(() => import('./pantallas/InformesTus').then(m => ({ default: m.InformesTus })));
const DocumentosDefensa = lazy(() => import('./pantallas/DocumentosDefensa').then(m => ({ default: m.DocumentosDefensa })));

const ACENTO = { blue: '#2669bd', orange: '#b85b16', cream: '#8c702a' };

/** Solo con sesión (y, si se pide, solo para quien tiene ese permiso o para el técnico). */
function Protegida({
  permiso,
  tecnico = false,
  personal = false,
  children
}: {
  permiso?: Permiso;
  tecnico?: boolean;
  personal?: boolean;
  children: ReactNode;
}) {
  const { usuario, esPersonal, esTecnico, puede, cargando } = useUsuario();
  const { pathname } = useLocation();
  const salio = recienSalio.usar();
  if (cargando) return <Cargando />;
  if (!usuario && salio) return <Navigate to="/" replace />;
  if (!usuario) {
    // Las pantallas del personal piden el acceso del personal; "Mi cuenta", el de estudiantes.
    const entrada = permiso || tecnico || personal ? '/personal/ingresar' : '/ingresar';
    return <Navigate to={`${entrada}?next=${encodeURIComponent(pathname)}`} replace />;
  }
  if ((permiso && !puede(permiso)) || (tecnico && !esTecnico) || (personal && !esPersonal))
    return (
      <PantallaError
        icono="🔒"
        titulo={esPersonal ? 'No tienes permiso para esta página' : 'Esta página es solo para Kardex'}
        texto={
          esPersonal
            ? tecnico
              ? 'Solo el Técnico Académico de Kardex puede entrar aquí.'
              : 'Pide este permiso al Técnico Académico de Kardex.'
            : 'Tu cuenta es de estudiante, así que no puede entrar aquí.'
        }
      />
    );
  return children;
}

/** Los enlaces viejos con # (por ejemplo /#folder/azul) siguen funcionando. */
function useEnlacesViejos() {
  const navegar = useNavigate();
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash.startsWith('#') || hash.length < 2) return;
    const ruta = hash.slice(1);
    const destino = ruta === 'inicio' ? '/folders' : '/' + ruta;
    navegar(destino, { replace: true });
  }, [hash, navegar]);
}

export function App() {
  const { pathname } = useLocation();
  const app = useRef<HTMLElement>(null);
  const apariciones = useRef<ReturnType<typeof activarApariciones> | null>(null);
  const textoAviso = aviso.usar();
  useEnlacesViejos();

  useEffect(() => {
    apariciones.current = activarApariciones(app.current!);
    const quitarOndas = activarOndas();
    return () => {
      apariciones.current?.desconectar();
      quitarOndas();
    };
  }, []);

  // Al cambiar de pantalla: animación de entrada y volver arriba.
  useLayoutEffect(() => {
    animarEntrada(app.current);
    apariciones.current?.nuevaPantalla();
    window.scrollTo({ top: 0 });
    document.querySelectorAll('.lightbox').forEach(x => x.remove());
  }, [pathname]);

  // En Inicio la página no se desplaza: menú, presentación y pie caben en la pantalla.
  useEffect(() => {
    document.documentElement.classList.toggle('inicio-fijo', pathname === '/');
  }, [pathname]);

  // Cada folder tiene su color.
  const nivel = pathname.match(/^\/folder\/([a-z_]+)/)?.[1];
  const estilo = esNivel(nivel) ? ({ '--accent': ACENTO[NIVELES[nivel].color] } as CSSProperties) : undefined;

  return (
    <>
      <Sincronizar />
      {/* Inicio tiene sus fotos; las demás pantallas, el fondo de conexiones. */}
      {pathname !== '/' && <FondoConexiones />}
      <Encabezado />
      <AvisoRecoger />
      {/* En Inicio la presentación ocupa todo el ancho de la ventana. */}
      <main id="app" ref={app} style={estilo} className={pathname === '/' ? 'principal-completo' : undefined}>
        <Routes>
          <Route path="/" element={<Presentacion />} />
          <Route path="/folders" element={<MisFolders />} />
          <Route path="/folder/:nivel" element={<Folder />} />
          <Route path="/faltan" element={<Faltan />} />
          <Route path="/calculadora" element={<Calculadora />} />
          <Route path="/enlaces" element={<Enlaces />} />
          <Route path="/convocatorias" element={<Convocatorias />} />
          <Route path="/cartas" element={<Cartas />} />
          <Route path="/cartas/:tipo" element={<Cartas />} />
          <Route path="/guia" element={<Ayuda />} />
          <Route path="/asistente" element={<Asistente />} />
          <Route path="/editor" element={<Editor />} />
          <Route path="/ingresar" element={<Ingresar />} />
          <Route path="/personal/ingresar" element={<IngresarPersonal />} />
          <Route path="/registro" element={<Registro />} />
          <Route
            path="/cuenta"
            element={
              <Protegida>
                <Cuenta />
              </Protegida>
            }
          />
          <Route
            path="/panel"
            element={
              <Protegida permiso="ver_panel">
                <Panel />
              </Protegida>
            }
          />
          <Route
            path="/panel/estudiantes/:id"
            element={
              <Protegida permiso="ver_panel">
                <PanelEstudiante />
              </Protegida>
            }
          />
          <Route
            path="/panel/personal"
            element={
              <Protegida tecnico>
                <PanelPersonal />
              </Protegida>
            }
          />
          <Route
            path="/kardex"
            element={
              <Protegida personal>
                <Kardex />
              </Protegida>
            }
          />
          <Route
            path="/kardex/recepcion"
            element={
              <Protegida permiso="recepcion">
                <RecepcionLista />
              </Protegida>
            }
          />
          <Route
            path="/comunicar"
            element={
              <Protegida permiso="comunicar">
                <Comunicar />
              </Protegida>
            }
          />
          <Route path="/kardex/comunicar" element={<Navigate to="/comunicar" replace />} />
          <Route
            path="/kardex/recepcion/:id"
            element={
              <Protegida permiso="recepcion">
                <RecepcionDetalle />
              </Protegida>
            }
          />
          <Route
            path="/kardex/informes"
            element={
              <Protegida permiso="informes">
                <Suspense fallback={<Cargando />}>
                  <InformesTus />
                </Suspense>
              </Protegida>
            }
          />
          <Route
            path="/kardex/documentos"
            element={
              <Protegida permiso="documentos">
                <Suspense fallback={<Cargando />}>
                  <DocumentosDefensa />
                </Suspense>
              </Protegida>
            }
          />
          <Route path="*" element={<NoEncontrado />} />
        </Routes>
      </main>
      <Pie />
      <div id="notice" role="status" aria-live="polite">
        {textoAviso}
      </div>
      <CompletarPerfil />
      <GuiaInicio alInicio={pathname === '/folders'} />
    </>
  );
}
