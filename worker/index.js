/* Cloudflare Workers: reenvía todo lo que empieza con /api al backend (el de Render).
   Así el navegador ve un solo dominio: la sesión (cookie) y la protección CSRF funcionan sin CORS,
   igual que con nginx (ver nginx/default.conf.template).
   El resto de direcciones las sirve Cloudflare solo (carpeta dist; ver "assets" en wrangler.jsonc).
   La dirección del backend está en wrangler.jsonc (BACKEND_URL). */
export default {
  async fetch(request, env) {
    const destino = String(env.BACKEND_URL || '').trim().replace(/\/+$/, '');
    if (!/^https:\/\//.test(destino)) {
      return new Response('Falta BACKEND_URL en wrangler.jsonc (debe empezar con https://).', { status: 500 });
    }
    const url = new URL(request.url);
    const pedido = new Request(destino + url.pathname + url.search, request);
    // La IP real del visitante la pone Cloudflare; se reemplaza lo que el visitante haya escrito.
    const ip = request.headers.get('CF-Connecting-IP') || '';
    pedido.headers.set('X-Forwarded-For', ip);
    // Con el secreto PROXY_CLAVE (el mismo en Render) el backend sabe que el pedido viene de aquí y cree en esta IP.
    // Siempre se reemplazan las dos cabeceras: el visitante no puede inventarlas.
    pedido.headers.set('X-Visitante-IP', ip);
    pedido.headers.set('X-Proxy-Clave', String(env.PROXY_CLAVE || '').trim());
    pedido.headers.set('X-Forwarded-Proto', 'https');
    return fetch(pedido, { redirect: 'manual' });
  }
};
