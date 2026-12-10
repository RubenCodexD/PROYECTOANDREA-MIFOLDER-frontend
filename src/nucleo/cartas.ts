/* Mi Folder · Cartas de solicitud
   Tipos de carta, texto de la carta y PDF tamaño carta generado con jsPDF
   (sin encabezados ni pies del navegador). jsPDF se descarga solo al generar el PDF. */

export type TipoCarta = 'cert_ts' | 'cert_lic' | 'res_ts' | 'mod_ts' | 'mod_lic';

export const TIPOS_CARTA: Record<TipoCarta, { label: string; subject: string; request: string; purpose: string }> = {
  cert_ts: {
    label: 'Solicitud de calificaciones y conclusión · Técnico Superior',
    subject:
      'Solicitud de certificados de calificaciones y conclusión de estudios a nivel Técnico Universitario Superior',
    request:
      'la emisión de mis certificados de calificaciones y de conclusión de estudios a nivel Técnico Universitario Superior',
    purpose: 'continuar con los trámites para la obtención de dicho título'
  },
  cert_lic: {
    label: 'Solicitud de calificaciones y conclusión · Licenciatura',
    subject: 'Solicitud de certificados de calificaciones y conclusión de estudios a nivel Licenciatura',
    request: 'la emisión de mis certificados de calificaciones y de conclusión de estudios a nivel Licenciatura',
    purpose: 'continuar con los trámites académicos de dicho nivel'
  },
  res_ts: {
    label: 'Solicitud de resolución individual H.C.C. · Técnico Superior',
    subject:
      'Solicitud de resolución individual del H.C.C. para la titulación directa de Técnico Universitario Superior',
    request:
      'la resolución individual del Honorable Consejo de Carrera para la titulación directa del título de Técnico Universitario Superior',
    purpose: 'continuar con la obtención de dicho título'
  },
  mod_ts: {
    label: 'Solicitud de modalidad de graduación · Folder crema TS',
    subject:
      'Solicitud de trámite y firma del certificado de modalidad de graduación de Técnico Universitario Superior',
    request: 'el trámite y la firma de mi certificado de modalidad de graduación de Técnico Universitario Superior',
    purpose: 'lo cual adjunto los requisitos exigidos para esta etapa'
  },
  mod_lic: {
    label: 'Solicitud de modalidad de graduación · Folder crema Licenciatura',
    subject: 'Solicitud de trámite y firma del certificado de modalidad de graduación de Licenciatura',
    request: 'el trámite y la firma de mi certificado de modalidad de graduación de Licenciatura',
    purpose: 'lo cual adjunto los requisitos exigidos para esta etapa'
  }
};
export const esTipoCarta = (x: unknown): x is TipoCarta => typeof x === 'string' && Object.hasOwn(TIPOS_CARTA, x);

/** Requisitos que son una carta: llevan al generador con esa carta ya elegida. */
export const CARTA_DE_REQUISITO: Record<string, TipoCarta> = {
  azul_carta: 'cert_ts',
  naranja_carta: 'cert_lic',
  azul_resolucion: 'res_ts',
  cts_carta: 'mod_ts',
  cl_carta: 'mod_lic'
};

export interface DatosCarta {
  type: TipoCarta;
  name: string;
  ci: string;
  ru: string;
  semester: string;
  phone: string;
  director: string;
  date: string;
}

export const DIRECTOR = 'M. Sc. Ing. William Roque Roque';

export function fechaHoyTexto(): string {
  try {
    return new Date().toLocaleDateString('es-BO', { day: 'numeric', month: 'long', year: 'numeric' });
  } catch {
    return '';
  }
}

export function cartaVacia(tipo: TipoCarta = 'cert_ts'): DatosCarta {
  return { type: tipo, name: '', ci: '', ru: '', semester: '', phone: '', director: DIRECTOR, date: fechaHoyTexto() };
}

/** Partes de la carta ya con los textos de reemplazo cuando falta un dato. */
export function partesCarta(d: DatosCarta) {
  const t = TIPOS_CARTA[d.type] || TIPOS_CARTA.cert_ts,
    v = (x: string, porDefecto: string) => x.trim() || porDefecto;
  return {
    t,
    asunto: t.subject.toLocaleUpperCase('es'),
    nombre: v(d.name, '[NOMBRES Y APELLIDOS]'),
    ci: v(d.ci, '[C.I. Y EXPEDIDO]'),
    ru: v(d.ru, '[REGISTRO UNIVERSITARIO]'),
    fecha: v(d.date, '[FECHA]'),
    director: v(d.director, '[DIRECTOR DE CARRERA]'),
    semestre: d.semester.trim(),
    celular: d.phone.trim()
  };
}

export function textoCarta(d: DatosCarta): string {
  const p = partesCarta(d);
  return `El Alto, ${p.fecha}\n\nSeñor:\n${p.director}\nDIRECTOR DE LA CARRERA DE INGENIERÍA DE SISTEMAS\nUNIVERSIDAD PÚBLICA DE EL ALTO\nPresente.\n\nREF.: ${p.asunto}\n\nDe mi consideración:\n\nPor medio de la presente, yo, ${p.nombre}, con C.I. ${p.ci} y Registro Universitario ${p.ru}${p.semestre ? ', actualmente inscrito/a en ' + p.semestre : ''}, solicito a su autoridad ${p.t.request}, para ${p.t.purpose}.\n\nAgradezco la atención a mi solicitud.\n\nAtentamente,\n\n\n____________________________\nFirma\n${p.nombre}\nR.U.: ${p.ru}\nC.I.: ${p.ci}${p.celular ? '\nCelular: ' + p.celular : ''}`;
}

/** PDF tamaño carta. */
export async function pdfCarta(d: DatosCarta) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'letter' });
  const p = partesCarta(d);
  const left = 30,
    right = 215.9 - 25,
    width = right - left,
    center = (left + right) / 2,
    line = 6;
  let y = 30;
  const write = (text: string, opts: { bold?: boolean; x?: number; align?: 'left' | 'center' | 'right' } = {}) => {
    doc.setFont('times', opts.bold ? 'bold' : 'normal');
    doc.text(text, opts.x ?? left, y, opts.align ? { align: opts.align } : undefined);
    y += line;
  };
  const underline = (text: string, x: number, yy: number) => {
    doc.setLineWidth(0.3);
    doc.line(x, yy + 1, x + doc.getTextWidth(text), yy + 1);
  };

  doc.setFontSize(12);
  write('El Alto, ' + p.fecha, { x: right, align: 'right' });
  y += line;
  write('Señor:');
  write(p.director, { bold: true });
  write('DIRECTOR DE LA CARRERA DE INGENIERÍA DE SISTEMAS');
  write('UNIVERSIDAD PÚBLICA DE EL ALTO');
  underline('Presente.', left, y);
  write('Presente.');
  y += line;

  doc.setFont('times', 'bold');
  const label = 'REF.: ',
    indent = left + doc.getTextWidth(label);
  doc.text(label, left, y);
  (doc.splitTextToSize(p.asunto, right - indent) as string[]).forEach(parte => {
    doc.text(parte, indent, y);
    underline(parte, indent, y);
    y += line;
  });
  y += line;

  write('De mi consideración:');
  y += 2;
  const cuerpo =
    `Por medio de la presente, yo, ${p.nombre}, con C.I. ${p.ci} y Registro Universitario ${p.ru}` +
    (p.semestre ? ', estudiante de ' + p.semestre : '') +
    `, solicito a su autoridad ${p.t.request}, para ${p.t.purpose}.`;
  doc.setFont('times', 'normal');
  const lineas = doc.splitTextToSize(cuerpo, width) as string[];
  doc.text(lineas, left, y, { align: 'justify', maxWidth: width, lineHeightFactor: 1.5 });
  y += lineas.length * line + line;

  write('Sin otro particular, agradezco de antemano su atención.');
  y += line;
  write('Atentamente,');

  y += 28;
  doc.setLineWidth(0.3);
  doc.line(center - 35, y, center + 35, y);
  y += line;
  write(p.nombre, { bold: true, x: center, align: 'center' });
  write('C.I.: ' + p.ci, { x: center, align: 'center' });
  write('R.U.: ' + p.ru, { x: center, align: 'center' });
  if (p.celular) write('Cel.: ' + p.celular, { x: center, align: 'center' });

  doc.setProperties({ title: 'Solicitud' });
  return doc;
}
