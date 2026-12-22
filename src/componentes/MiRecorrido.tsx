/* Lo primero que ve el estudiante al ingresar: una consola que lo saluda (la frase cambia en cada ingreso) y el
   recorrido de su trámite, con la carpeta que avanza hasta la parada donde está. */
import { useEffect, useState, type CSSProperties } from 'react';
import { Link } from 'react-router';

import { useMiTramite } from '../api/consultas';
import type { Usuario } from '../api/tipos';
import { useEstado } from '../estado/almacen';
import { marcarEscrito, saludoDe, saludoEscrito } from '../estado/saludo';
import { NIVELES, nivelBase, nivelCrema } from '../nucleo/folder';
import { calcularRecorrido, paradas, type Recorrido } from '../nucleo/recorrido';
import { abrirGuiaInicio } from './GuiaInicio';
import './recorrido.css';

const sinMovimiento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Escribe el texto letra por letra (una sola vez por ingreso). */
function useMaquina(texto: string) {
  const [n, setN] = useState(() => (saludoEscrito() || sinMovimiento() ? texto.length : 0));
  const listo = n >= texto.length;
  useEffect(() => {
    if (listo) return marcarEscrito();
    const t = setTimeout(() => setN(n + 1), n === 0 ? 450 : 32);
    return () => clearTimeout(t);
  }, [n, listo]);
  return { visible: texto.slice(0, n), listo };
}

export function MiRecorrido({ usuario }: { usuario: Usuario }) {
  const estado = useEstado();
  const { data } = useMiTramite(true);
  const r = calcularRecorrido(estado, data);
  // Con otra cuenta (key) el saludo y la animación empiezan de nuevo.
  return (
    <section className="recorrido no-print" key={usuario.id} aria-label="Mi recorrido">
      <Consola usuario={usuario} r={r} />
      <Camino r={r} />
    </section>
  );
}

function Consola({ usuario, r }: { usuario: Usuario; r: Recorrido }) {
  const [saludo] = useState(() => saludoDe(usuario));
  const { visible, listo } = useMaquina(saludo);
  return (
    <div className="consola">
      <div className="consola-barra" aria-hidden="true">
        <i></i>
        <i></i>
        <i></i>
        <span>mi-folder — sesión iniciada</span>
      </div>
      <div className="consola-cuerpo">
        <p className="consola-orden" aria-hidden="true">
          <b>$</b> saludar --estudiante
        </p>
        {/* El texto completo para lectores de pantalla; el que se escribe es solo un efecto. */}
        <h1>
          <span className="leer-voz">{saludo}</span>
          <span aria-hidden="true">
            {visible}
            {!listo && <span className="cursor"></span>}
          </span>
        </h1>
        <div className={`consola-estado${listo ? ' visible' : ''}`}>
          <p className="consola-orden" aria-hidden="true">
            <b>$</b> tramite --estado
          </p>
          <p>
            <span className="consola-ok" aria-hidden="true">
              ➜{' '}
            </span>
            {resumenDe(r)}
            <span className="cursor" aria-hidden="true"></span>
          </p>
        </div>
      </div>
    </div>
  );
}

function resumenDe(r: Recorrido): string {
  const nombre = NIVELES[r.nivel].name;
  if (r.sinEmpezar) return 'Todavía no empezaste. Elige tu trámite y te decimos qué necesitas.';
  if (r.actual === 0)
    return r.siguiente
      ? `${nombre}: ${r.hechos} de ${r.total} documentos. Sigue: ${r.siguiente}.`
      : `${nombre}: ¡documentos completos! Ya puedes entregar tu folder en Kardex.`;
  if (!r.oficial && r.actual === 1) return `${nombre}: marcaste que lo entregaste. Falta que Kardex lo registre.`;
  return [
    '',
    `${nombre}: Kardex tiene tu folder.`,
    `${nombre}: está en Registros y Admisiones.${r.codigo ? ` Código ${r.codigo}.` : ''}`,
    `${nombre}: está en Vicerrectorado u otra oficina.${r.codigo ? ` Código ${r.codigo}.` : ''}`,
    `${nombre}: ¡tu folder ya volvió! Pasa a recogerlo a Kardex.`,
    r.nivel.startsWith('crema') ? `${nombre}: folder entregado. ¡Felicidades!` : `${nombre}: folder recogido. Toca preparar el folder crema.`
  ][r.actual];
}

function Camino({ r }: { r: Recorrido }) {
  const lista = paradas(r.nivel);
  // null = la parada donde está; al tocar otra, se explica esa.
  const [elegida, setElegida] = useState<number | null>(null);
  // Arranca en 0 y después va a su lugar: así se ve avanzar la carpeta.
  const [posicion, setPosicion] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setPosicion(r.posicion), sinMovimiento() ? 0 : 500);
    return () => clearTimeout(t);
  }, [r.posicion]);
  const vista = elegida ?? r.actual;
  const p = lista[vista];
  const celebra = r.actual >= 4 || (r.actual === 0 && r.total > 0 && !r.siguiente);
  const crema = nivelCrema(nivelBase(r.nivel));
  return (
    <div className={`panel camino nivel-${NIVELES[r.nivel].color}`}>
      <div className="camino-cabecera">
        <h2>Mi recorrido</h2>
        <span className="etiqueta">{NIVELES[r.nivel].name}</span>
      </div>
      <ol className="camino-paradas" style={{ '--pos': posicion } as CSSProperties}>
        <li className="camino-linea" aria-hidden="true">
          <span className="camino-avance"></span>
          <span className={`camino-carpeta${celebra ? ' celebra' : ''}`}>
            📁
            {celebra && Array.from({ length: 10 }, (_, i) => <i key={i} style={{ '--i': i } as CSSProperties}></i>)}
          </span>
        </li>
        {lista.map((x, i) => (
          <li
            key={x.titulo}
            className={`parada ${i < r.actual ? 'hecha' : i === r.actual ? 'actual' : ''}${i === vista ? ' vista' : ''}`}
            style={{ '--i': i } as CSSProperties}
            aria-current={i === r.actual ? 'step' : undefined}
          >
            <button type="button" aria-pressed={i === vista} onClick={() => setElegida(i === r.actual ? null : i)}>
              <span className="parada-icono" aria-hidden="true">
                {i < r.actual ? '✓' : x.icono}
              </span>
              <span className="parada-titulo">
                {x.titulo}
                {i < r.actual && <span className="leer-voz"> (hecho)</span>}
              </span>
            </button>
          </li>
        ))}
      </ol>
      <div className="camino-detalle" key={vista} aria-live="polite">
        <span className="camino-icono" aria-hidden="true">
          {p.icono}
        </span>
        <div>
          <h3>
            {vista + 1}. {p.titulo} {vista === r.actual && <span className="etiqueta">Estás aquí</span>}
          </h3>
          <p>{p.que}</p>
          <p className="muted">
            <strong>Tú:</strong> {p.tu}
          </p>
          {vista === 0 && r.total > 0 && (
            <div className="camino-barra" role="img" aria-label={`${r.hechos} de ${r.total} documentos`}>
              <span style={{ width: `${(r.hechos / r.total) * 100}%` }}></span>
            </div>
          )}
        </div>
      </div>
      <div className="actions">
        {r.sinEmpezar ? (
          <Link className="button primary" to="/asistente">
            Empezar mi trámite →
          </Link>
        ) : r.actual === 5 && !r.nivel.startsWith('crema') ? (
          <Link className="button primary" to={`/folder/${crema}`}>
            Preparar folder crema →
          </Link>
        ) : (
          <Link className="button primary" to={`/folder/${r.nivel}`}>
            {r.actual === 0 ? 'Continuar mi folder' : 'Ver mi folder'} →
          </Link>
        )}
        <button type="button" className="button" onClick={abrirGuiaInicio}>
          ¿Cómo se usa?
        </button>
      </div>
      <small className="muted">
        Toca una parada para saber qué pasa ahí.
        {!r.oficial && r.actual > 0 && ' Esto lo marcaste tú; Kardex todavía no registró tu folder.'}
      </small>
    </div>
  );
}
