import { useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router';

import { useUsuario } from './api/consultas';
import { Cargando, NoEncontrado, PantallaError } from './componentes/Comunes';
import { activarApariciones, activarOndas, animarEntrada } from './componentes/efectos';
import { Encabezado, Pie } from './componentes/Encabezado';
import { GuiaInicio } from './componentes/GuiaInicio';
import { AvisoColacion } from './componentes/Partes';
import { Presentacion } from './componentes/Presentacion';
import { Sincronizar } from './componentes/Sincronizar';
import { aviso, recienSalio } from './estado/avisos';
import { esNivel, NIVELES } from './nucleo/folder';
import { Asistente } from './pantallas/Asistente';
import { Ayuda } from './pantallas/Ayuda';
import { Calculadora } from './pantallas/Calculadora';
import { Cartas } from './pantallas/Cartas';
import { Cuenta, Ingresar, Registro } from './pantallas/Cuentas';
import { Editor } from './pantallas/Editor';
import { Faltan } from './pantallas/Faltan';
import { Folder } from './pantallas/Folder';
import { Inicio } from './pantallas/Inicio';
import { Panel } from './pantallas/Panel';
import { PanelEstudiante } from './pantallas/PanelEstudiante';

const ACENTO = { blue: '#2669bd', orange: '#b85b16', cream: '#8c702a' };

/** Solo con sesión (y, si se pide, solo para Kardex). */
function Protegida({ kardex = false, children }: { kardex?: boolean; children: ReactNode }) {
  const { usuario, esKardex, cargando } = useUsuario();
  const { pathname } = useLocation();
  const salio = recienSalio.usar();
  if (cargando) return <Cargando />;
  if (!usuario && salio) return <Navigate to="/" replace />;
  if (!usuario) return <Navigate to={`/ingresar?next=${encodeURIComponent(pathname)}`} replace />;
  if (kardex && !esKardex)
    return (
      <PantallaError
        icono="🔒"
        titulo="Esta página es solo para Kardex"
        texto="Tu cuenta es de estudiante, así que no puede entrar aquí."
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
    const destino = ruta === 'inicio' ? '/' : ruta === 'editor' ? '/editor' : '/' + ruta;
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

  // Cada folder tiene su color.
  const nivel = pathname.match(/^\/folder\/([a-z_]+)/)?.[1];
  const estilo = esNivel(nivel) ? ({ '--accent': ACENTO[NIVELES[nivel].color] } as CSSProperties) : undefined;

  return (
    <>
      <Sincronizar />
      <Encabezado />
      {/* Inicio: primero la presentación de Kardex (a todo el ancho) y, al bajar, la guía. */}
      {pathname === '/' && (
        <Presentacion destino="guia-folders">
          <AvisoColacion />
        </Presentacion>
      )}
      <main id="app" ref={app} style={estilo}>
        <Routes>
          <Route path="/" element={<Inicio />} />
          <Route path="/folder/:nivel" element={<Folder />} />
          <Route path="/faltan" element={<Faltan />} />
          <Route path="/calculadora" element={<Calculadora />} />
          <Route path="/cartas" element={<Cartas />} />
          <Route path="/cartas/:tipo" element={<Cartas />} />
          <Route path="/guia" element={<Ayuda />} />
          <Route path="/asistente" element={<Asistente />} />
          <Route path="/editor" element={<Editor />} />
          <Route path="/ingresar" element={<Ingresar />} />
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
              <Protegida kardex>
                <Panel />
              </Protegida>
            }
          />
          <Route
            path="/panel/estudiantes/:id"
            element={
              <Protegida kardex>
                <PanelEstudiante />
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
      <GuiaInicio alInicio={pathname === '/'} />
    </>
  );
}
