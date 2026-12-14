/* Fondo tecnológico: puntos que se mueven y se conectan, con señales que viajan por las líneas.
   Es solo un adorno (no recibe clics ni lo leen los lectores de pantalla) y está pensado para no
   gastar batería: pocos puntos en el celular, 30 cuadros por segundo y quieto si el sistema pide
   "reducir movimiento". El color es el --accent de la pantalla (cambia con el tema y el folder). */
import { useEffect, useRef } from 'react';
import './fondo.css';

interface Punto {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}
interface Senal {
  de: Punto;
  a: Punto;
  t: number;
}

const azar = (desde: number, hasta: number) => desde + Math.random() * (hasta - desde);

/** `franja`: versión para el encabezado y el pie (dentro de ellos, con menos puntos y más tenue). */
export function FondoConexiones({ franja = false }: { franja?: boolean }) {
  const lienzo = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = lienzo.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const quieto = window.matchMedia('(prefers-reduced-motion: reduce)');
    let puntos: Punto[] = [];
    let senales: Senal[] = [];
    let ancho = 0;
    let alto = 0;
    let cuadro = 0;
    let antes = 0;
    let visible = true;

    function medir() {
      const w = canvas!.clientWidth;
      const h = canvas!.clientHeight;
      if (!w || !h) return;
      // Con más de 1.5 píxeles por punto no se nota la diferencia y sí cuesta el doble.
      const escala = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas!.width = Math.round(w * escala);
      canvas!.height = Math.round(h * escala);
      ctx!.setTransform(escala, 0, 0, escala, 0, 0);
      // En el celular la barra del navegador cambia el alto al desplazar: se conservan los puntos.
      if (w !== ancho || Math.abs(h - alto) > alto * 0.25) {
        const cantidad = franja
          ? Math.round(Math.max(14, Math.min(55, (w * h) / 6500)))
          : Math.round(Math.max(24, Math.min(90, (w * h) / 15000)));
        puntos = Array.from({ length: cantidad }, () => ({
          x: azar(0, w),
          y: azar(0, h),
          vx: azar(-14, 14), // píxeles por segundo
          vy: azar(-14, 14),
          r: Math.random() < 0.15 ? 3 : azar(1.2, 2.2)
        }));
        senales = [];
      }
      ancho = w;
      alto = h;
      dibujar(0);
    }

    function dibujar(segundos: number) {
      const color = getComputedStyle(document.getElementById('app') || canvas!).getPropertyValue('--accent').trim();
      const fuerza = (document.documentElement.dataset.theme === 'dark' ? 1 : 0.8) * (franja ? 0.75 : 1);
      const alcance = ancho < 600 ? 105 : 140;
      ctx!.clearRect(0, 0, ancho, alto);
      ctx!.strokeStyle = ctx!.fillStyle = color || '#14b8a6';
      ctx!.lineWidth = 1;

      for (const p of puntos) {
        p.x += p.vx * segundos;
        p.y += p.vy * segundos;
        if (p.x < 0 || p.x > ancho) p.vx = p.x < 0 ? Math.abs(p.vx) : -Math.abs(p.vx);
        if (p.y < 0 || p.y > alto) p.vy = p.y < 0 ? Math.abs(p.vy) : -Math.abs(p.vy);
      }

      for (let i = 0; i < puntos.length; i++) {
        const a = puntos[i];
        for (let j = i + 1; j < puntos.length; j++) {
          const b = puntos[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d >= alcance) continue;
          ctx!.globalAlpha = (1 - d / alcance) * 0.34 * fuerza;
          ctx!.beginPath();
          ctx!.moveTo(a.x, a.y);
          ctx!.lineTo(b.x, b.y);
          ctx!.stroke();
          if (segundos && senales.length < (ancho < 600 ? 2 : 5) && Math.random() < 0.0008)
            senales.push({ de: a, a: b, t: 0 });
        }
      }

      for (const p of puntos) {
        ctx!.globalAlpha = 0.6 * fuerza;
        ctx!.beginPath();
        ctx!.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx!.fill();
        if (p.r === 3) {
          // Los nodos grandes llevan un aro.
          ctx!.globalAlpha = 0.22 * fuerza;
          ctx!.beginPath();
          ctx!.arc(p.x, p.y, 8, 0, Math.PI * 2);
          ctx!.stroke();
        }
      }

      senales = senales.filter(s => (s.t += segundos * 0.9) < 1);
      ctx!.globalAlpha = 0.95 * fuerza;
      for (const s of senales) {
        ctx!.beginPath();
        ctx!.arc(s.de.x + (s.a.x - s.de.x) * s.t, s.de.y + (s.a.y - s.de.y) * s.t, 2.4, 0, Math.PI * 2);
        ctx!.fill();
      }
      ctx!.globalAlpha = 1;
    }

    // El navegador ya detiene la animación cuando la pestaña no se ve.
    function animar(ahora: number) {
      cuadro = requestAnimationFrame(animar);
      if (!visible || ahora - antes < 32) return;
      dibujar(Math.min((ahora - antes) / 1000, 0.05));
      antes = ahora;
    }
    function arrancar() {
      cancelAnimationFrame(cuadro);
      if (quieto.matches) dibujar(0);
      else cuadro = requestAnimationFrame(animar);
    }

    medir();
    arrancar();
    const tamano = new ResizeObserver(medir);
    tamano.observe(canvas);
    // Si el pie o el encabezado quedan fuera de la pantalla, no se dibuja.
    const mirada = new IntersectionObserver(e => (visible = e[e.length - 1].isIntersecting));
    mirada.observe(canvas);
    const tema = new MutationObserver(() => dibujar(0));
    tema.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    quieto.addEventListener('change', arrancar);
    return () => {
      cancelAnimationFrame(cuadro);
      tamano.disconnect();
      tema.disconnect();
      mirada.disconnect();
      quieto.removeEventListener('change', arrancar);
    };
  }, [franja]);

  return (
    <canvas ref={lienzo} className={`fondo-conexiones no-print${franja ? ' franja' : ''}`} aria-hidden="true" />
  );
}
