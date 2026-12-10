/* Efectos solo visuales: aparición de tarjetas, onda al presionar botones, sombra del
   encabezado y confeti. No cambian datos. Respetan "reducir movimiento" del sistema. */
import { avisar } from '../estado/avisos';

const sinMovimiento = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const QUE_APARECE =
  '.card,.step,.panel,.requirement,.callout,.empty,.editor-row,.letter-paper,.choice,.faq details,.stats-strip>div';

/** Hace aparecer suavemente las tarjetas de #app. Devuelve la función para desconectarlo. */
export function activarApariciones(app: HTMLElement) {
  const reduce = sinMovimiento();
  const io =
    !reduce && 'IntersectionObserver' in window
      ? new IntersectionObserver(
          es =>
            es.forEach(e => {
              if (e.isIntersecting) {
                e.target.classList.add('in');
                io!.unobserve(e.target);
              }
            }),
          { threshold: 0.08 }
        )
      : null;
  let pantallaEn = performance.now();
  const revelar = () => {
    const reciente = performance.now() - pantallaEn < 900;
    app.querySelectorAll<HTMLElement>(QUE_APARECE).forEach((el, i) => {
      if (el.classList.contains('reveal')) return;
      if (!reciente && !el.closest('.wizard')) {
        el.classList.add('reveal', 'in');
        return;
      }
      el.classList.add('reveal');
      el.style.setProperty('--d', Math.min(i, 10) * 55 + 'ms');
      if (io) io.observe(el);
      else el.classList.add('in');
    });
  };
  const mo = new MutationObserver(() => requestAnimationFrame(revelar));
  mo.observe(app, { childList: true, subtree: true });
  requestAnimationFrame(revelar);
  return {
    nuevaPantalla() {
      pantallaEn = performance.now();
      requestAnimationFrame(revelar);
    },
    desconectar() {
      mo.disconnect();
      io?.disconnect();
    }
  };
}

/** Onda al presionar botones. */
export function activarOndas() {
  const alPresionar = (e: PointerEvent) => {
    if (sinMovimiento()) return;
    const b = (e.target as Element).closest?.('button,.button') as HTMLElement | null;
    if (!b || (b as HTMLButtonElement).disabled || b.classList.contains('theme-toggle')) return;
    const r = b.getBoundingClientRect(),
      s = document.createElement('span');
    s.className = 'ripple';
    s.style.left = e.clientX - r.left + 'px';
    s.style.top = e.clientY - r.top + 'px';
    b.appendChild(s);
    setTimeout(() => s.remove(), 600);
  };
  document.addEventListener('pointerdown', alPresionar);
  return () => document.removeEventListener('pointerdown', alPresionar);
}

/** Celebración al completar un folder. */
export function confeti() {
  avisar('🎉 ¡Folder completo! Revisa todo una vez más antes de llevarlo a Kardex.');
  if (sinMovimiento()) return;
  const colores = ['#2563eb', '#ea7a2a', '#b8963e', '#14b8a6', '#f43f5e', '#facc15'];
  const caja = document.createElement('div');
  caja.className = 'confetti';
  caja.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 90; i++) {
    const p = document.createElement('i');
    p.style.left = Math.random() * 100 + 'vw';
    p.style.background = colores[i % colores.length];
    p.style.setProperty('--x', Math.random() * 160 - 80 + 'px');
    p.style.setProperty('--r', Math.random() * 720 - 360 + 'deg');
    p.style.animationDelay = Math.random() * 0.4 + 's';
    p.style.animationDuration = 1.8 + Math.random() * 1.4 + 's';
    caja.appendChild(p);
  }
  document.body.appendChild(caja);
  setTimeout(() => caja.remove(), 3800);
}

/** Vuelve a disparar la animación de entrada de un elemento. */
export function animarEntrada(el: HTMLElement | null) {
  if (!el || sinMovimiento()) return;
  el.classList.remove('page-in');
  void el.offsetWidth;
  el.classList.add('page-in');
}
