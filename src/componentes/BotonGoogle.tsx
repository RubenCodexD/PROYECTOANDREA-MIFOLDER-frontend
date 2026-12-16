/* Botón "Continuar con Google". Solo aparece si el servidor tiene un ID de cliente de Google
   (variable GOOGLE_CLIENT_ID del backend). Google entrega un comprobante firmado; el servidor lo
   verifica antes de ingresar o crear la cuenta de estudiante. La contraseña de Google nunca pasa por Mi Folder. */
import { useEffect, useRef, useState } from 'react';

import { api } from '../api/cliente';
import { useGoogleClientId } from '../api/consultas';
import type { Usuario } from '../api/tipos';
import './seguir.css';

interface GoogleId {
  initialize(opciones: { client_id: string; callback: (r: { credential: string }) => void }): void;
  renderButton(donde: HTMLElement, opciones: Record<string, unknown>): void;
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

let carga: Promise<void> | null = null;
function cargarGoogle() {
  carga ??= new Promise<void>((ok, falla) => {
    if (window.google?.accounts) return ok();
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => ok();
    s.onerror = () => {
      carga = null; // se puede volver a intentar
      falla(new Error('No se pudo cargar Google. Revisa tu conexión.'));
    };
    document.head.append(s);
  });
  return carga;
}

export function BotonGoogle({
  ru,
  alEntrar,
  separador = false
}: {
  ru?: string;
  alEntrar: (u: Usuario) => void;
  /** Muestra «O continúa con» encima del botón (para pantallas con formulario). */
  separador?: boolean;
}) {
  const clientId = useGoogleClientId();
  const caja = useRef<HTMLDivElement>(null);
  const [error, setError] = useState('');
  // Los datos más recientes, sin volver a dibujar el botón de Google cada vez que cambian.
  const actual = useRef({ ru, alEntrar });
  actual.current = { ru, alEntrar };

  useEffect(() => {
    if (!clientId) return;
    let vivo = true;
    cargarGoogle()
      .then(() => {
        if (!vivo || !caja.current || !window.google) return;
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: async r => {
            setError('');
            try {
              const res = await api<{ usuario: Usuario }>('POST', 'sesion/google', {
                credential: r.credential,
                ru: actual.current.ru
              });
              actual.current.alEntrar(res.usuario);
            } catch (e) {
              setError((e as Error).message);
            }
          }
        });
        window.google.accounts.id.renderButton(caja.current, {
          theme: 'outline',
          size: 'large',
          shape: 'pill',
          text: 'continue_with',
          locale: 'es',
          width: 280
        });
      })
      .catch((e: Error) => vivo && setError(e.message));
    return () => {
      vivo = false;
    };
  }, [clientId]);

  if (!clientId) return null;
  return (
    <div className="google-boton">
      {separador && <div className="separador-o">O continúa con</div>}
      <div ref={caja} />
      {error && <p className="aviso-error">{error}</p>}
    </div>
  );
}
