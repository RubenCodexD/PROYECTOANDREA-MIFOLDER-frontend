import { useEffect, useState } from 'react';
import { Link } from 'react-router';

import archivo from '../assets/presentacion/archivo-kardex.webp';
import logoSistemas from '../assets/presentacion/logo-sistemas.webp';
import logoUpea from '../assets/presentacion/logo-upea.webp';
import oficina from '../assets/presentacion/oficina-kardex.webp';
import { AvisoColacion } from './Partes';
import './presentacion.css';

/** Fotos de fondo. Para agregar otra: ponla en src/assets/presentacion/ (WebP, 1600-1920 px de
    ancho, menos de 200 KB), impórtala arriba y súmala a esta lista. */
const FOTOS = [
  { src: oficina, alt: 'Oficina de Kardex de la Carrera de Ingeniería de Sistemas', posicion: 'center 45%' },
  { src: archivo, alt: 'Archivo de Kardex: tesis de grado y folders ordenados por gestión', posicion: 'center 60%' }
];
const SEGUNDOS_POR_FOTO = 6;

const sinMovimiento = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Inicio: Kardex · Carrera de Ingeniería de Sistemas · UPEA, con fotos de la oficina que cambian
    solas. Los colores siguen el tema claro u oscuro de la página. */
export function Presentacion() {
  const [actual, setActual] = useState(0);
  const [pausado, setPausado] = useState(sinMovimiento);

  useEffect(() => {
    if (pausado) return;
    const reloj = setInterval(() => setActual(i => (i + 1) % FOTOS.length), SEGUNDOS_POR_FOTO * 1000);
    return () => clearInterval(reloj);
  }, [pausado, actual]);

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
        <div className="presentacion-sellos">
          <img className="sello sello-upea" src={logoUpea} alt="Escudo de la Universidad Pública de El Alto (UPEA)" />
          <span className="sellos-separador" aria-hidden="true"></span>
          <img className="sello sello-sistemas" src={logoSistemas} alt="Logo de la Carrera de Ingeniería de Sistemas" />
          <span className="sellos-texto">
            <strong>UPEA</strong>
            Universidad Pública de El Alto
          </span>
        </div>

        <h1 className="presentacion-titulo">
          <span className="kardex">Kardex</span>
          <span className="carrera">Carrera de Ingeniería de Sistemas</span>
        </h1>
        <p className="presentacion-lema">
          <strong>Mi Folder</strong> es la guía para armar tus folders de titulación paso a paso: qué documentos
          necesitas, dónde conseguirlos y cuántos certificados comprar.
        </p>
        <AvisoColacion />
        <div className="actions presentacion-acciones">
          <Link className="button primary big" to="/folders">
            Ver mis folders →
          </Link>
          <Link className="button big" to="/asistente">
            Empezar mi trámite
          </Link>
        </div>
      </div>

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
