/* Prepara en el navegador el archivo de una convocatoria antes de publicarla: comprueba el tipo y el tamaño, achica las
   fotos y saca la portada (la primera página del PDF) que se ve en la lista. */
import { conPdf } from './record';

export const MAX_MB = 3;
const LADO_FOTO = 2000;
const LADO_PORTADA = 900;

export interface ArchivoConvocatoria {
  archivo: string;
  portada: string;
}

/** Medidas que caben en un cuadrado de `lado`, sin deformar ni agrandar. */
export function encajar(ancho: number, alto: number, lado: number) {
  const k = Math.min(1, lado / Math.max(ancho, alto));
  return { ancho: Math.max(1, Math.round(ancho * k)), alto: Math.max(1, Math.round(alto * k)) };
}

/** Qué está mal con el archivo elegido, o null si sirve. */
export function problemaDe(archivo: { type: string; size: number }): string | null {
  if (archivo.type === 'application/pdf')
    return archivo.size > MAX_MB * 1024 * 1024 ? `El PDF pesa más de ${MAX_MB} MB. Comprímelo y vuelve a intentar.` : null;
  if (!/^image\/(png|jpeg|webp)$/.test(archivo.type)) return 'Elige un PDF o una imagen PNG, JPG o WebP.';
  return archivo.size > 20 * 1024 * 1024 ? 'La imagen pesa más de 20 MB.' : null;
}

const enTexto = (archivo: Blob) =>
  new Promise<string>((ok, falla) => {
    const lector = new FileReader();
    lector.onload = () => ok(String(lector.result));
    lector.onerror = () => falla(Error('No se pudo leer el archivo.'));
    lector.readAsDataURL(archivo);
  });

/** Copia la imagen a un lienzo blanco del tamaño pedido y la entrega comprimida. */
function comprimir(origen: CanvasImageSource, ancho: number, alto: number, lado: number, calidad: number) {
  const m = encajar(ancho, alto, lado);
  const lienzo = document.createElement('canvas');
  lienzo.width = m.ancho;
  lienzo.height = m.alto;
  const ctx = lienzo.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, m.ancho, m.alto);
  ctx.drawImage(origen, 0, 0, m.ancho, m.alto);
  return lienzo.toDataURL('image/jpeg', calidad);
}

async function prepararPdf(archivo: File): Promise<ArchivoConvocatoria> {
  const portada = await conPdf(
    await archivo.arrayBuffer(),
    async pdf => {
      const pagina = await pdf.getPage(1);
      const base = pagina.getViewport({ scale: 1 });
      const vista = pagina.getViewport({ scale: LADO_PORTADA / Math.max(base.width, base.height) });
      const lienzo = document.createElement('canvas');
      lienzo.width = Math.ceil(vista.width);
      lienzo.height = Math.ceil(vista.height);
      await pagina.render({ canvas: lienzo, canvasContext: lienzo.getContext('2d')!, viewport: vista }).promise;
      return comprimir(lienzo, lienzo.width, lienzo.height, LADO_PORTADA, 0.8);
    },
    100
  ).catch(() => {
    throw Error('No se pudo abrir el PDF. Revisa que no esté dañado ni tenga contraseña (máximo 100 páginas).');
  });
  return { archivo: await enTexto(archivo), portada };
}

async function prepararImagen(archivo: File): Promise<ArchivoConvocatoria> {
  const url = URL.createObjectURL(archivo);
  try {
    const im = new Image();
    im.src = url;
    await im.decode().catch(() => {
      throw Error('No se pudo leer la imagen.');
    });
    return {
      archivo: comprimir(im, im.naturalWidth, im.naturalHeight, LADO_FOTO, 0.88),
      portada: comprimir(im, im.naturalWidth, im.naturalHeight, LADO_PORTADA, 0.8)
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function prepararConvocatoria(archivo: File): Promise<ArchivoConvocatoria> {
  const problema = problemaDe(archivo);
  if (problema) throw Error(problema);
  return archivo.type === 'application/pdf' ? prepararPdf(archivo) : prepararImagen(archivo);
}
