import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { useUsuario } from '../api/consultas';
import { Anillo } from '../componentes/Anillo';
import { animarEntrada } from '../componentes/efectos';
import { VentanaSeguir } from '../componentes/VentanaSeguir';
import { actualizar, useEstado } from '../estado/almacen';
import { aplicables, clave, nivelCrema, NIVELES, resumen, type NivelBase } from '../nucleo/folder';

/** Asistente paso a paso: dos preguntas y te muestra solo lo que necesitas ahora. */
export function Asistente() {
  const estado = useEstado();
  const { usuario } = useUsuario();
  const navegar = useNavigate();
  const [seguir, setSeguir] = useState(false); // ventana "¿Quieres seguir tu trámite?" (sin cuenta)
  const [paso, setPaso] = useState<1 | 2 | 3>(1);
  const [nivel, setNivel] = useState<NivelBase | null>(null);
  const seccion = useRef<HTMLElement>(null);

  const ir = (p: 1 | 2 | 3) => {
    setPaso(p);
    requestAnimationFrame(() => animarEntrada(seccion.current));
  };
  const elegirNivel = (n: NivelBase) => {
    setNivel(n);
    actualizar(b => {
      b.level = n;
    });
    ir(2);
  };

  let cuerpo;
  if (paso === 1 || !nivel) {
    cuerpo = (
      <>
        <h1>¿Qué título vas a tramitar?</h1>
        <p className="lead">Elige una opción. Puedes cambiarla después.</p>
        <div className="choices">
          <button className="choice blue" onClick={() => elegirNivel('azul')}>
            <span className="emoji">🎓</span>
            <strong>Técnico Superior</strong>
            <small>Folder azul · necesitas octavo completo</small>
          </button>
          <button className="choice orange" onClick={() => elegirNivel('naranja')}>
            <span className="emoji">🏛️</span>
            <strong>Licenciatura</strong>
            <small>Folder naranja · necesitas décimo completo</small>
          </button>
        </div>
      </>
    );
  } else if (paso === 2) {
    const w = estado.workflow[nivel];
    cuerpo = (
      <>
        <h1>¿En qué parte vas?</h1>
        <p className="lead">Así te mostramos solo lo que necesitas ahora.</p>
        <div className="choices">
          <button className="choice" onClick={() => navegar('/folder/' + nivel)}>
            <span className="emoji">🚀</span>
            <strong>Recién empiezo</strong>
            <small>Veo los requisitos del folder {nivel}</small>
          </button>
          <button className="choice" onClick={() => (usuario ? navegar('/folder/' + nivel) : setSeguir(true))}>
            <span className="emoji">📦</span>
            <strong>Ya entregué mi folder</strong>
            <small>
              {usuario ? 'Registro la entrega y la devolución' : 'Si deseas seguir tu trámite, regístrate gratis'}
            </small>
          </button>
          <button className="choice cream" disabled={!w.returned} onClick={() => ir(3)}>
            <span className="emoji">📜</span>
            <strong>Kardex me lo devolvió</strong>
            <small>{w.returned ? 'Preparo el folder crema' : 'Disponible cuando registres la devolución'}</small>
          </button>
        </div>
        <button className="link" onClick={() => ir(1)}>
          ← Volver
        </button>
      </>
    );
  } else {
    const w = estado.workflow[nivel],
      destino = w.returned ? nivelCrema(nivel) : nivel,
      s = resumen(estado, destino),
      siguiente = aplicables(estado, destino).find(r => !estado.progress[clave(estado, r.id, destino)]);
    cuerpo = (
      <>
        <h1>Tu siguiente paso</h1>
        <div className="next-card">
          <Anillo porcentaje={s.percent} tamano="lg" />
          <div>
            <span className="eyebrow">{NIVELES[destino].folder}</span>
            <h2>{siguiente ? siguiente.title : '¡Tienes todo marcado!'}</h2>
            <p className="muted">
              {siguiente ? `Te faltan ${s.total - s.done} de ${s.total} documentos.` : 'Revisa el orden y llévalo a Kardex.'}
            </p>
            <Link className="button primary big" to={`/folder/${destino}`}>
              Ver mis documentos →
            </Link>
          </div>
        </div>
        <button className="link" onClick={() => ir(2)}>
          ← Volver
        </button>
      </>
    );
  }

  return (
    <section className="wizard" ref={seccion}>
      <div className="wiz-dots" aria-label={`Paso ${paso} de 3`}>
        {[1, 2, 3].map(n => (
          <span key={n} className={n <= paso ? 'on' : ''}></span>
        ))}
      </div>
      {cuerpo}
      {seguir && <VentanaSeguir alCerrar={() => setSeguir(false)} />}
    </section>
  );
}
