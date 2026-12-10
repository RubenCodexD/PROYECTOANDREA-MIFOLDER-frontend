import { useEffect, useState } from 'react';

import archivo from '../assets/presentacion/archivo-kardex.webp';
import logoSistemas from '../assets/presentacion/logo-sistemas.webp';
import logoUpea from '../assets/presentacion/logo-upea.webp';
import oficina from '../assets/presentacion/oficina-kardex.webp';
import './presentacion.css';

/** Fotos de fondo. Para agregar otra: ponla en src/assets/presentacion/ (WebP, 1600-1920 px de
    ancho, menos de 200 KB), impórtala arriba y súmala a esta lista. */
const FOTOS = [
  { src: oficina, alt: 'Oficina de Kardex de la Carrera de Ingeniería de Sistemas', posicion: 'center 45%' },
  { src: archivo, alt: 'Archivo de Kardex: tesis de grado y folders ordenados por gestión', posicion: 'center 60%' }
];
const SEGUNDOS_POR_FOTO = 6;

/** Quienes hicieron Mi Folder. La primera persona es la autora de la idea y del código original. */
export const AUTORA = 'Andrea Dayana Tancara Quispe';
export const EQUIPO = ['Ruben Mamani Estaca', 'Maria Yuliana Flores Callari', 'Gisel Ariana Yanique Suxo'];

const sinMovimiento = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Primera pantalla del inicio: Kardex · Ingeniería de Sistemas · UPEA, con las fotos de la oficina
    que cambian solas. Más abajo sigue la guía de folders. */
export function Presentacion({ destino, children }: { destino: string; children?: React.ReactNode }) {
  const [actual, setActual] = useState(0);
  const [pausado, setPausado] = useState(sinMovimiento);

  useEffect(() => {
    if (pausado) return;
    const reloj = setInterval(() => setActual(i => (i + 1) % FOTOS.length), SEGUNDOS_POR_FOTO * 1000);
    return () => clearInterval(reloj);
  }, [pausado, actual]);

  const bajar = () =>
    document.getElementById(destino)?.scrollIntoView({ behavior: sinMovimiento() ? 'auto' : 'smooth' });

  return (
    <section className="presentacion" aria-label="Kardex · Carrera de Ingeniería de Sistemas">
      <div className="presentacion-fotos">
        {FOTOS.map((f, i) => (
          <img
            key={f.src}
            src={f.src}
            alt={i === actual ? f.alt : ''}
            aria-hidden={i !== actual}
            className={i === actual ? 'activa' : ''}
            style={{ objectPosition: f.posicion }}
            decoding="async"
            fetchPriority={i === 0 ? 'high' : 'low'}
          />
        ))}
      </div>

      <div className="presentacion-contenido">
        <div className="presentacion-logos">
          <img className="sello sello-upea" src={logoUpea} alt="Escudo de la Universidad Pública de El Alto (UPEA)" />
          <img className="sello sello-sistemas" src={logoSistemas} alt="Logo de la Carrera de Ingeniería de Sistemas" />
        </div>
        <span className="presentacion-universidad">Universidad Pública de El Alto</span>
        <h1 className="presentacion-titulo">
          <span className="kardex">Kardex</span>
          <span className="carrera">Carrera de Ingeniería de Sistemas</span>
        </h1>
        <p className="presentacion-lema">
          <strong>Mi Folder</strong>: la guía para armar tus folders de titulación, paso a paso.
        </p>
        {children}
        <button type="button" className="presentacion-bajar" onClick={bajar}>
          Empezar con mi folder <span aria-hidden="true">↓</span>
        </button>
      </div>

      <aside className="presentacion-equipo" aria-label="Desarrolladores">
        <span className="equipo-titulo">Desarrollado por</span>
        <p className="equipo-autora">
          <strong>{AUTORA}</strong>
          <small>Idea y código original</small>
        </p>
        <ul className="equipo-lista">
          {EQUIPO.map(n => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      </aside>

      <div className="presentacion-controles">
        {FOTOS.map((f, i) => (
          <button
            key={f.src}
            type="button"
            className={i === actual ? 'activo' : ''}
            aria-label={`Ver foto ${i + 1}: ${f.alt}`}
            aria-pressed={i === actual}
            onClick={() => setActual(i)}
          />
        ))}
        <button
          type="button"
          className="pausa"
          aria-label={pausado ? 'Reanudar las fotos' : 'Pausar las fotos'}
          onClick={() => setPausado(!pausado)}
        >
          {pausado ? '▶' : '❚❚'}
        </button>
      </div>
    </section>
  );
}
