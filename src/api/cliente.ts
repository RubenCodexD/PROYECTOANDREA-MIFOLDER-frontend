/* Único lugar que habla con el backend (Django, /api/...).
   - Manda la cookie de sesión y el token CSRF en cada cambio.
   - Si el servidor responde con error, lanza ErrorApi con el mensaje en español. */

export class ErrorApi extends Error {
  constructor(
    message: string,
    public estado: number,
    public errores: string[] = [message]
  ) {
    super(message);
  }
}

function leerCookie(nombre: string): string {
  const m = document.cookie.match(new RegExp('(?:^|;\\s*)' + nombre + '=([^;]*)'));
  return m ? decodeURIComponent(m[1]) : '';
}

export async function api<T>(
  metodo: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  url: string,
  cuerpo?: unknown,
  opciones: { keepalive?: boolean } = {}
): Promise<T> {
  let r: Response;
  try {
    r = await fetch('/api/' + url, {
      method: metodo,
      keepalive: opciones.keepalive, // termina de enviarse aunque se cierre la página
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        ...(cuerpo === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(metodo === 'GET' ? {} : { 'X-CSRFToken': leerCookie('csrftoken') })
      },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo)
    });
  } catch {
    throw new ErrorApi('Sin conexión con el servidor. Revisa tu internet.', 0);
  }
  const datos = await r.json().catch(() => null);
  if (!r.ok) {
    throw new ErrorApi(
      datos?.message || 'Error del servidor (' + r.status + ').',
      r.status,
      Array.isArray(datos?.errores) ? datos.errores : undefined
    );
  }
  return datos as T;
}
