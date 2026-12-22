import { Link } from 'react-router';

import { useCatalogo, useUsuario } from '../api/consultas';
import { Anillo, Contador } from '../componentes/Anillo';
import { EstadoKardex } from '../componentes/EstadoKardex';
import { MensajesKardex } from '../componentes/MensajesKardex';
import { MiRecorrido } from '../componentes/MiRecorrido';
import { Banner, Modos } from '../componentes/Partes';
import { abrirGuiaInicio } from '../componentes/GuiaInicio';
import { useEstado } from '../estado/almacen';
import { CLAVES_NIVEL, NIVELES, resumen } from '../nucleo/folder';

/** Mis folders: la guía con los cuatro folders (antes era la página de inicio). */
export function MisFolders() {
  const estado = useEstado();
  const { usuario, esPersonal, puede } = useUsuario();
  const { isPending } = useCatalogo();
  const totalRequisitos = CLAVES_NIVEL.reduce((n, l) => n + estado.catalog[l].length, 0);

  return (
    <>
      <div id="guia-folders">
        {/* El estudiante con cuenta ve su saludo y su recorrido; los demás, la presentación de la guía. */}
        {usuario && !esPersonal ? (
          <>
            <MiRecorrido usuario={usuario} />
            <MensajesKardex />
          </>
        ) : (
          <>
            <section className="hero">
              <div>
                <div className="eyebrow">Menos dudas. Un paso a la vez.</div>
                <h1>
                  Tu folder empieza
                  <br />
                  con un paso claro.
                </h1>
                <p>Te decimos qué documentos necesitas, dónde conseguirlos y cuántos certificados comprar.</p>
                <div className="actions hero-actions no-print">
                  <Link className="button primary big" to="/asistente">
                    Empezar mi trámite →
                  </Link>
                  <button className="big" onClick={abrirGuiaInicio}>
                    ¿Cómo se usa?
                  </button>
                </div>
              </div>
              <div className="art" aria-hidden="true">
                <div className="folder orange"></div>
                <div className="folder blue">
                  <span>MI PRÓXIMO PASO</span>
                  <strong>
                    Ya sé por
                    <br />
                    dónde empezar.
                  </strong>
                </div>
                <div className="art-badge">✓ A tu ritmo, paso a paso</div>
              </div>
            </section>
            <section className="stats-strip">
              <div>
                <Contador valor={totalRequisitos || 38} />
                <span>requisitos explicados</span>
              </div>
              <div>
                <Contador valor={4} />
                <span>folders guiados</span>
              </div>
              <div>
                <Contador valor={5} />
                <span>cartas listas para imprimir</span>
              </div>
              <div>
                <b>0</b>
                <span>récords enviados a internet</span>
              </div>
            </section>
          </>
        )}
        {esPersonal ? (
          <div className="callout info compact">
            🗂️ Estás como <strong>{usuario?.cargo}</strong>. <Link to="/kardex">Ir a tus herramientas de Kardex</Link>
            {puede('guia') && (
              <>
                {' '}o <Link to="/editor">editar la guía</Link>
              </>
            )}
            .
          </div>
        ) : usuario ? null : (
          <div className="callout info compact cuenta-aviso">
            💾 ¿Quieres ver tu avance desde cualquier computadora?{' '}
            <Link to="/registro">
              <strong>Crea tu cuenta gratis</strong>
            </Link>{' '}
            o <Link to="/ingresar">ingresa</Link>.
          </div>
        )}
        <EstadoKardex />
        <div className="section-head">
          <h2>Mis folders</h2>
          <Modos />
        </div>
        <Banner />
        <section className="cards">
          {CLAVES_NIVEL.map(id => {
            const l = NIVELES[id],
              s = resumen(estado, id);
            return (
              <Link key={id} className={`card ${l.color}`} to={`/folder/${id}`}>
                <div className="card-top">
                  <div>
                    <div className="level">{l.folder}</div>
                    <h2>{l.name}</h2>
                  </div>
                  <Anillo porcentaje={s.percent} etiqueta={l.name} />
                </div>
                <p>
                  {s.total
                    ? `${s.done} de ${s.total} documentos reunidos`
                    : isPending
                      ? 'Cargando requisitos…'
                      : 'Sin requisitos cargados'}
                </p>
                <span className="card-go">{id.startsWith('crema') ? 'Ver etapa posterior' : 'Iniciar o continuar'} →</span>
              </Link>
            );
          })}
        </section>
        <section className="steps">
          <div className="step">
            <b>1</b>
            <h3>Elige tu trámite</h3>
            <p>Técnico Superior o Licenciatura.</p>
          </div>
          <div className="step">
            <b>2</b>
            <h3>Revisa cada requisito</h3>
            <p>Dónde se consigue, cuánto cuesta y qué revisar.</p>
          </div>
          <div className="step">
            <b>3</b>
            <h3>Marca lo que reúnes</h3>
            <p>Ve lo que te falta e imprime tu lista.</p>
          </div>
        </section>
      </div>
    </>
  );
}
