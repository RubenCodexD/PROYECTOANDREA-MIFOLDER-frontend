/* Cloudflare Pages: reenvía todo lo que empieza con /api al backend (por ejemplo, el de Render).
   Así el navegador ve un solo dominio: la sesión (cookie) y la protección CSRF funcionan sin CORS,
   igual que con nginx (ver nginx/default.conf.template).
   Variable obligatoria en Cloudflare Pages: BACKEND_URL (por ejemplo https://mifolder-api.onrender.com, sin "/" al final). */
export async function onRequest({ request, env }) {
  const destino = String(env.BACKEND_URL || '').trim().replace(/\/+$/, '');
  if (!/^https:\/\//.test(destino)) {
    return new Response('Falta la variable BACKEND_URL (debe empezar con https://).', { status: 500 });
  }
  const url = new URL(request.url);
  const pedido = new Request(destino + url.pathname + url.search, request);
  // La IP real del visitante la pone Cloudflare; se reemplaza lo que el visitante haya escrito.
  pedido.headers.set('X-Forwarded-For', request.headers.get('CF-Connecting-IP') || '');
  pedido.headers.set('X-Forwarded-Proto', 'https');
  return fetch(pedido, { redirect: 'manual' });
}
