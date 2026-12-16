/* Carta de conformidad de entrega de folder (PDF tamaño carta, con jsPDF). */
import type { Recepcion } from '../api/tipos';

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
    `${fechaLarga(recibido)} a horas ${horaCorta(recibido)}, con la documentación que se detalla a continuación:`
  );
}

/** Documentos que van en la carta: los que el estudiante entregó (los "no aplica" no se listan). */
export const documentosEntregados = (r: Recepcion) => (r.documentos ?? []).filter(d => d.estado === 'entregado').map(d => d.titulo);

export async function pdfConformidad(r: Recepcion, gestion: number): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'letter' });
  const izq = 25,
    ancho = 165,
    limite = 260;
  let y = 24;
  const linea = (texto: string, opciones: { negrita?: boolean; centro?: boolean; tam?: number; alto?: number } = {}) => {
    doc.setFont('helvetica', opciones.negrita ? 'bold' : 'normal');
    doc.setFontSize(opciones.tam ?? 11);
    const alto = opciones.alto ?? 6;
    for (const t of doc.splitTextToSize(texto, ancho) as string[]) {
      if (y > limite) {
        doc.addPage();
        y = 24;
      }
      doc.text(t, opciones.centro ? 108 : izq, y, opciones.centro ? { align: 'center' } : undefined);
      y += alto;
    }
  };
  linea('UNIVERSIDAD PÚBLICA DE EL ALTO', { negrita: true, centro: true });
  linea('CARRERA DE INGENIERÍA DE SISTEMAS · KARDEX ACADÉMICO UNIVERSITARIO', { centro: true, tam: 10 });
  y += 8;
  linea('CARTA DE CONFORMIDAD DE ENTREGA DE FOLDER', { negrita: true, centro: true, tam: 13 });
  y += 4;
  linea(`El Alto, ${fechaLarga(new Date())}`);
  y += 4;
  linea(parrafoConformidad(r, gestion));
  y += 3;
  const entregados = documentosEntregados(r);
  if (!entregados.length) linea('(Sin documentos marcados como entregados.)');
  entregados.forEach((t, i) => linea(`${i + 1}. ${t}`, { alto: 5.5 }));
  y += 3;
  linea('En señal de conformidad firmo la presente.');
  if (y > 225) {
    doc.addPage();
    y = 40;
  }
  y += 28;
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  // Solo firma quien recibe el folder.
  doc.line(108 - 40, y, 108 + 40, y);
  doc.text('Firma del estudiante', 108, y + 5, { align: 'center' });
  doc.text(doc.splitTextToSize(`${r.nombre} · C.I. ${r.ci} ${r.expedido}`, 120) as string[], 108, y + 10, { align: 'center' });
  return doc.output('blob');
}
