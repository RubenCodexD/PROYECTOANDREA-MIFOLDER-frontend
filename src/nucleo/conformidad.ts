/* Carta de conformidad de entrega de folder (PDF tamaño carta, con jsPDF). */
import type { Recepcion } from '../api/tipos';
import logoSistemas from '../assets/presentacion/logo-sistemas.webp';
import logoUpea from '../assets/presentacion/logo-upea.webp';

/** Letra de la carta (las que trae jsPDF sin cargar archivos: helvetica, times y courier). */
const FUENTE = 'times';

const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const fechaLarga = (d: Date) => `${d.getDate()} de ${meses[d.getMonth()]} de ${d.getFullYear()}`;
const horaCorta = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

export function parrafoConformidad(r: Recepcion, gestion: number): string {
  const recibido = new Date(r.recibido);
  return (
    `Yo, ${r.nombre}, con C.I. N° ${r.ci} ${r.expedido} y Registro Universitario N° ${r.ru}, ` +
    `estudiante de la Carrera de Ingeniería de Sistemas de la Universidad Pública de El Alto, gestión ${gestion}, ` +
    `declaro que ` +
    `en la fecha recibo CONFORME del Kardex Académico Universitario mi folder del trámite de ` +
    `${r.tipoNombre}${r.requisitoTexto ? ` (${r.requisitoTexto})` : ''}, entregado en recepción el ` +
    `${fechaLarga(recibido)} a horas ${horaCorta(recibido)}.`
  );
}

/** Documentos que entregó el estudiante (los "no aplica" no cuentan). La carta ya no los lista. */
export const documentosEntregados = (r: Recepcion) => (r.documentos ?? []).filter(d => d.estado === 'entregado').map(d => d.titulo);

interface Logo {
  datos: string;
  ancho: number;
  alto: number;
}

/** Carga un logo como imagen (JPEG) sobre fondo blanco. El escudo de la UPEA viene sobre fondo negro: ese fondo se pinta de blanco
 *  (solo el negro conectado con el borde de la imagen, no el que hay dentro del dibujo). */
async function cargarLogo(url: string, quitarFondoNegro: boolean): Promise<Logo> {
  const img = new Image();
  img.src = url;
  await img.decode();
  const lienzo = document.createElement('canvas');
  lienzo.width = img.naturalWidth;
  lienzo.height = img.naturalHeight;
  const ctx = lienzo.getContext('2d');
  if (!ctx) throw Error('No se pudo preparar el logo para la carta.');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, lienzo.width, lienzo.height);
  ctx.drawImage(img, 0, 0);
  if (quitarFondoNegro) {
    const { width: w, height: h } = lienzo;
    const imagen = ctx.getImageData(0, 0, w, h);
    const px = imagen.data;
    const oscuro = (i: number) => px[i * 4] + px[i * 4 + 1] + px[i * 4 + 2] < 150;
    const visto = new Uint8Array(w * h);
    const pila: number[] = [];
    const meter = (i: number) => {
      if (!visto[i] && oscuro(i)) {
        visto[i] = 1;
        pila.push(i);
      }
    };
    for (let x = 0; x < w; x++) {
      meter(x);
      meter((h - 1) * w + x);
    }
    for (let y = 0; y < h; y++) {
      meter(y * w);
      meter(y * w + w - 1);
    }
    while (pila.length) {
      const i = pila.pop()!;
      const x = i % w;
      if (x > 0) meter(i - 1);
      if (x < w - 1) meter(i + 1);
      if (i >= w) meter(i - w);
      if (i < w * (h - 1)) meter(i + w);
    }
    for (let i = 0; i < visto.length; i++) {
      if (visto[i]) px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = 255;
    }
    ctx.putImageData(imagen, 0, 0);
  }
  // Se recortan los márgenes blancos para que el logo ocupe todo el espacio que se le da en la hoja.
  const { width: w, height: h } = lienzo;
  const px = ctx.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (px[i] + px[i + 1] + px[i + 2] < 720) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 <= x0 || y1 <= y0) return { datos: lienzo.toDataURL('image/jpeg', 0.92), ancho: w, alto: h };
  const m = 3;
  x0 = Math.max(0, x0 - m);
  y0 = Math.max(0, y0 - m);
  x1 = Math.min(w - 1, x1 + m);
  y1 = Math.min(h - 1, y1 + m);
  const recorte = document.createElement('canvas');
  recorte.width = x1 - x0 + 1;
  recorte.height = y1 - y0 + 1;
  const rc = recorte.getContext('2d');
  if (!rc) return { datos: lienzo.toDataURL('image/jpeg', 0.92), ancho: w, alto: h };
  rc.drawImage(lienzo, x0, y0, recorte.width, recorte.height, 0, 0, recorte.width, recorte.height);
  return { datos: recorte.toDataURL('image/jpeg', 0.92), ancho: recorte.width, alto: recorte.height };
}

export async function pdfConformidad(r: Recepcion, gestion: number): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const [upea, sistemas] = await Promise.all([cargarLogo(logoUpea, true), cargarLogo(logoSistemas, false)]);
  const doc = new jsPDF({ unit: 'mm', format: 'letter' });
  const izq = 25,
    ancho = 165,
    limite = 255;
  let y = 52;
  const linea = (texto: string, opciones: { negrita?: boolean; centro?: boolean; tam?: number; alto?: number; ancho?: number } = {}) => {
    doc.setFont(FUENTE, opciones.negrita ? 'bold' : 'normal');
    doc.setFontSize(opciones.tam ?? 12);
    const alto = opciones.alto ?? 6.5;
    for (const t of doc.splitTextToSize(texto, opciones.ancho ?? ancho) as string[]) {
      if (y > limite) {
        doc.addPage();
        y = 24;
      }
      doc.text(t, opciones.centro ? 108 : izq, y, opciones.centro ? { align: 'center' } : undefined);
      y += alto;
    }
  };

  // Encabezado: escudo de la UPEA a la izquierda, logo de la Carrera a la derecha y los nombres al centro.
  const altoLogo = 25;
  doc.addImage(upea.datos, 'JPEG', izq, 12, altoLogo * (upea.ancho / upea.alto), altoLogo);
  const anchoSistemas = altoLogo * (sistemas.ancho / sistemas.alto);
  doc.addImage(sistemas.datos, 'JPEG', izq + ancho - anchoSistemas, 12, anchoSistemas, altoLogo);
  y = 19;
  linea('UNIVERSIDAD PÚBLICA DE EL ALTO', { negrita: true, centro: true, tam: 13, ancho: 100 });
  linea('CARRERA DE INGENIERÍA DE SISTEMAS', { negrita: true, centro: true, tam: 11, ancho: 100, alto: 5.5 });
  linea('KARDEX ACADÉMICO UNIVERSITARIO', { centro: true, tam: 11, ancho: 100 });
  doc.setLineWidth(0.4);
  doc.line(izq, 43, izq + ancho, 43);

  y = 56;
  linea('CARTA DE CONFORMIDAD DE ENTREGA DE FOLDER', { negrita: true, centro: true, tam: 14 });
  y += 6;
  linea(`El Alto, ${fechaLarga(new Date())}`);
  y += 6;
  linea(parrafoConformidad(r, gestion), { alto: 7 });
  y += 6;
  linea('En señal de conformidad firmo la presente.');
  if (y > 215) {
    doc.addPage();
    y = 40;
  }
  y += 32;
  doc.setFontSize(11);
  doc.setFont(FUENTE, 'normal');
  // Solo firma quien recibe el folder.
  doc.line(108 - 40, y, 108 + 40, y);
  doc.text('Firma del estudiante', 108, y + 5, { align: 'center' });
  doc.text(doc.splitTextToSize(`${r.nombre} · C.I. ${r.ci} ${r.expedido}`, 120) as string[], 108, y + 10, { align: 'center' });
  return doc.output('blob');
}
