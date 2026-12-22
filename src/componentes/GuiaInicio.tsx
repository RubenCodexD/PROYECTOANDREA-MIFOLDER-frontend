import { useEffect, useRef, useState } from 'react';

import { useUsuario } from '../api/consultas';
import { crearAlmacen } from '../estado/crearAlmacen';

/** Guía de primer uso: 3 pasos cortos la primera vez que alguien entra. */
const LLAVE = 'mi-folder-guia-vista';
const abierta = crearAlmacen(false);
export const abrirGuiaInicio = () => abierta.poner(true);

function yaVista() {
  try {
    return localStorage.getItem(LLAVE) === '1';
  } catch {
    return true;
  }
}

export function GuiaInicio({ alInicio }: { alInicio: boolean }) {
  const { usuario, cargando } = useUsuario();
  const estaAbierta = abierta.usar();
  const [paso, setPaso] = useState(0);
  const dialogo = useRef<HTMLDialogElement>(null);

  // Se abre sola la primera vez, solo sin cuenta: con cuenta taparía el saludo y el recorrido (está en "¿Cómo se usa?").
  useEffect(() => {
    if (!cargando && alInicio && !usuario && !yaVista()) abierta.poner(true);
  }, [cargando, alInicio, usuario]);

  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (estaAbierta && !d.open) {
      setPaso(0);
      d.showModal();
    } else if (!estaAbierta && d.open) d.close();
  }, [estaAbierta]);

  const pasos = [
    {
      icono: '📂',
      titulo: 'Elige tu folder',
      texto: 'Azul si sacas Técnico Superior, naranja si sacas Licenciatura. El folder crema viene después.'
    },
    {
      icono: '✅',
      titulo: 'Marca lo que ya tienes',
      texto: 'Cada documento dice dónde se consigue. Toca "Ver más" para ver cómo sacarlo y un ejemplo.'
    },
    {
      icono: '📋',
      titulo: 'Revisa lo que te falta',
      texto: usuario
        ? 'Tu avance se guarda en tu cuenta. Si la computadora es prestada, cierra sesión al terminar.'
        : 'Crea tu cuenta gratis para ver tu avance desde cualquier computadora o celular.'
    }
  ];
  const cerrar = () => {
    abierta.poner(false);
    try {
      localStorage.setItem(LLAVE, '1');
    } catch {
      /* sin almacenamiento */
    }
  };
  const p = pasos[paso],
    ultimo = paso === pasos.length - 1;

  return (
    <dialog
      ref={dialogo}
      className="guia-inicio"
      aria-label="Cómo usar Mi Folder"
      onCancel={e => {
        e.preventDefault();
        cerrar();
      }}
    >
      <div className="guia-icono">{p.icono}</div>
      <span className="eyebrow">
        Paso {paso + 1} de {pasos.length}
      </span>
      <h2>{p.titulo}</h2>
      <p>{p.texto}</p>
      <div className="guia-puntos">
        {pasos.map((_, i) => (
          <span key={i} className={i === paso ? 'activo' : ''}></span>
        ))}
      </div>
      <div className="actions">
        <button onClick={cerrar}>Saltar</button>
        <button className="primary" onClick={() => (ultimo ? cerrar() : setPaso(paso + 1))}>
          {ultimo ? '¡Empezar!' : 'Siguiente →'}
        </button>
      </div>
    </dialog>
  );
}
