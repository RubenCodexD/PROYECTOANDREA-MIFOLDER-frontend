import { useEffect } from 'react';
import { Link, useParams } from 'react-router';

import { api } from '../api/cliente';
import { leerEstado } from '../estado/almacen';
import { avisar } from '../estado/avisos';
import { crearAlmacen } from '../estado/crearAlmacen';
import { cartaVacia, esTipoCarta, partesCarta, pdfCarta, textoCarta, TIPOS_CARTA, type DatosCarta } from '../nucleo/cartas';
import { descargar } from '../utilidades/imagenes';

/** Los datos de la carta viven solo en memoria: al cerrar la página se borran. */
export const datosCarta = crearAlmacen<DatosCarta>(cartaVacia());

const contarCarta = (tipo: string) => api('POST', 'cartas', { tipo }).catch(() => {});

export function Cartas() {
  const { tipo } = useParams();
  const desdeFolder = esTipoCarta(tipo);
  const datos = datosCarta.usar();

  // Si se llega desde un requisito (/cartas/<tipo>), esa carta ya viene elegida.
  useEffect(() => {
    if (desdeFolder && datosCarta.leer().type !== tipo) datosCarta.poner({ ...datosCarta.leer(), type: tipo });
  }, [desdeFolder, tipo]);

  const cambiar = (campo: keyof DatosCarta, valor: string) => datosCarta.poner({ ...datos, [campo]: valor });
  const nombreArchivo = (ext: string) => `solicitud-${datos.type}.${ext}`;

  const pdf = async () => {
    try {
      (await pdfCarta(datos)).save(nombreArchivo('pdf'));
      contarCarta(datos.type);
    } catch (e) {
      avisar('No se pudo generar el PDF: ' + (e as Error).message);
    }
  };
  // Se imprime el PDF y no la página: así el navegador no agrega fecha, título ni dirección.
  const imprimir = async () => {
    try {
      const doc = await pdfCarta(datos);
      doc.autoPrint();
      const ventana = window.open(doc.output('bloburl').toString(), '_blank');
      if (!ventana) doc.save(nombreArchivo('pdf'));
      contarCarta(datos.type);
    } catch (e) {
      avisar('No se pudo generar el PDF: ' + (e as Error).message);
    }
  };
  const txt = () => {
    descargar(new Blob([textoCarta(datos)], { type: 'text/plain;charset=utf-8' }), nombreArchivo('txt'));
    contarCarta(datos.type);
  };
  const borrar = () => {
    datosCarta.poner(cartaVacia(desdeFolder ? tipo : 'cert_ts'));
    avisar('Datos personales retirados del generador.');
  };

  const campo = (nombre: keyof DatosCarta, etiqueta: string, maximo: number, extra: object = { autoComplete: 'off' }) => (
    <label>
      {etiqueta}
      <input name={nombre} maxLength={maximo} value={datos[nombre]} onChange={e => cambiar(nombre, e.target.value)} {...extra} />
    </label>
  );

  return (
    <>
      <Link className="back no-print" to={desdeFolder ? `/folder/${leerEstado().level}` : '/folders'}>
        {desdeFolder ? '← Volver a mis documentos' : '← Mis folders'}
      </Link>
      <div className="page-title no-print">
        <div>
          <span className="eyebrow">Modelos editables</span>
          <h1>Prepara tu solicitud</h1>
        </div>
      </div>
      <div className="callout info compact no-print">
        Llena tus datos y verás la carta lista a la derecha. 🔒 Tus datos no se guardan: al cerrar la página se borran.
      </div>
      <div className="letter-layout">
        <form id="letter-form" className="panel no-print" onSubmit={e => e.preventDefault()}>
          <label>
            Tipo de solicitud
            <select name="type" value={datos.type} onChange={e => cambiar('type', e.target.value)}>
              {Object.entries(TIPOS_CARTA).map(([k, t]) => (
                <option key={k} value={k}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          {campo('name', 'Nombres y apellidos', 120)}
          {campo('ci', 'Cédula y expedido', 50)}
          {campo('ru', 'Registro universitario', 40)}
          {campo('semester', 'Semestre o situación actual (opcional)', 100, { placeholder: 'Ejemplo: noveno semestre' })}
          {campo('phone', 'Celular (opcional)', 40)}
          {campo('date', 'Fecha para la carta', 80, { placeholder: '14 de octubre de 2026' })}
          {campo('director', 'Director destinatario', 150, {})}
          <div className="actions" style={{ marginTop: 20 }}>
            <button type="button" className="primary" onClick={pdf}>
              Descargar PDF
            </button>
            <button type="button" onClick={imprimir}>
              Imprimir
            </button>
            <button type="button" onClick={txt}>
              Descargar TXT
            </button>
            <button type="button" onClick={borrar}>
              Borrar mis datos
            </button>
          </div>
        </form>
        <VistaPrevia datos={datos} />
      </div>
    </>
  );
}

function VistaPrevia({ datos }: { datos: DatosCarta }) {
  const p = partesCarta(datos);
  return (
    <section id="letter-preview" className="letter-paper" aria-label="Vista previa de carta">
      <p className="l-date">El Alto, {p.fecha}</p>
      <p className="l-to">
        Señor:
        <br />
        <strong>{p.director}</strong>
        <br />
        DIRECTOR DE LA CARRERA DE INGENIERÍA DE SISTEMAS
        <br />
        UNIVERSIDAD PÚBLICA DE EL ALTO
        <br />
        <u>Presente.</u>
      </p>
      <p className="l-ref">
        <strong>REF.:</strong>{' '}
        <u>
          <strong>{p.asunto}</strong>
        </u>
      </p>
      <p>De mi consideración:</p>
      <p className="l-body">
        Por medio de la presente, yo, <strong>{p.nombre}</strong>, con C.I. {p.ci} y Registro Universitario {p.ru}
        {p.semestre ? ', estudiante de ' + p.semestre : ''}, solicito a su autoridad {p.t.request}, para {p.t.purpose}.
      </p>
      <p>Sin otro particular, agradezco de antemano su atención.</p>
      <p>Atentamente,</p>
      <div className="l-sign">
        <div className="l-line"></div>
        <strong>{p.nombre}</strong>
        <span>C.I.: {p.ci}</span>
        <span>R.U.: {p.ru}</span>
        {p.celular && <span>Cel.: {p.celular}</span>}
      </div>
    </section>
  );
}
