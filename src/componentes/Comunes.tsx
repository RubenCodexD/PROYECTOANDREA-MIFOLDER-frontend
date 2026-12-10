import { useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { Link } from 'react-router';

import { ErrorApi } from '../api/cliente';

/** Campo de contraseña con botón "Mostrar". */
export function CampoClave(props: InputHTMLAttributes<HTMLInputElement>) {
  const [ver, setVer] = useState(false);
  return (
    <div className="clave">
      <input {...props} type={ver ? 'text' : 'password'} />
      <button type="button" onClick={() => setVer(!ver)}>
        {ver ? 'Ocultar' : 'Mostrar'}
      </button>
    </div>
  );
}

export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  return (
    <div className="scanning" role="status">
      <span></span>
      {texto}
    </div>
  );
}

/** Pantalla de error (sin permiso, no encontrado, sin conexión). */
export function PantallaError({
  icono,
  titulo,
  texto,
  children
}: {
  icono: string;
  titulo: string;
  texto: string;
  children?: ReactNode;
}) {
  return (
    <div className="error-pagina">
      <div className="icono">{icono}</div>
      <h1>{titulo}</h1>
      <p className="muted">{texto}</p>
      {children ?? (
        <Link className="button primary" to="/">
          Volver a Mi Folder
        </Link>
      )}
    </div>
  );
}

export function NoEncontrado() {
  return <PantallaError icono="🧭" titulo="No encontramos esa página" texto="Puede que el enlace esté mal escrito." />;
}

/** Muestra el error de una consulta al servidor de forma amable. */
export function ErrorConsulta({ error }: { error: Error }) {
  if (error instanceof ErrorApi && error.estado === 403)
    return <PantallaError icono="🔒" titulo="Esta página es solo para Kardex" texto={error.message} />;
  if (error instanceof ErrorApi && error.estado === 404)
    return <PantallaError icono="🧭" titulo="No encontramos eso" texto={error.message} />;
  return (
    <PantallaError icono="📡" titulo="No se pudo cargar" texto={error.message}>
      <button className="primary" onClick={() => location.reload()}>
        Volver a intentar
      </button>
    </PantallaError>
  );
}

/** Lista de errores de un formulario que respondió el servidor. */
export function Errores({ error }: { error: unknown }) {
  if (!error) return null;
  const lista = error instanceof ErrorApi ? error.errores : [(error as Error).message];
  return lista.length > 1 ? (
    <ul className="errores">
      {lista.map(e => (
        <li key={e}>{e}</li>
      ))}
    </ul>
  ) : (
    <p className="errores">{lista[0]}</p>
  );
}
