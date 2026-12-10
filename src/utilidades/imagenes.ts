/* Imágenes de ejemplo de cada documento. Dos formas de tenerlas:
   1) El personal de Kardex las sube desde el editor. Quedan guardadas en ESE navegador (IndexedDB).
   2) Para que salgan en cualquier computadora: copiar la imagen en public/ejemplos/
      con el nombre del requisito, por ejemplo  ejemplos/azul_ci.jpg  (el editor muestra el nombre). */

const BASE = 'mi-folder-imagenes';

function abrir(): Promise<IDBDatabase> {
  return new Promise((ok, falla) => {
    if (!window.indexedDB) return falla(Error('Este navegador no permite guardar imágenes.'));
    const r = indexedDB.open(BASE, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('ejemplos');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => falla(r.error || Error('No se pudo abrir el almacén de imágenes.'));
  });
}

export async function leerImagen(id: string): Promise<string | null> {
  try {
    const db = await abrir();
    return await new Promise(ok => {
      const q = db.transaction('ejemplos').objectStore('ejemplos').get(id);
      q.onsuccess = () => ok((q.result as string) || null);
      q.onerror = () => ok(null);
    });
  } catch {
    return null;
  }
}

export async function guardarImagen(id: string, valor: string | null): Promise<void> {
  const db = await abrir();
  await new Promise<void>((ok, falla) => {
    const t = db.transaction('ejemplos', 'readwrite');
    if (valor) t.objectStore('ejemplos').put(valor, id);
    else t.objectStore('ejemplos').delete(id);
    t.oncomplete = () => ok();
    t.onerror = () => falla(t.error);
  });
}

/** Achica la imagen a 1400 px como máximo y la convierte a JPG. */
export function achicarImagen(archivo: File): Promise<string> {
  return new Promise((ok, falla) => {
    if (!/^image\//.test(archivo.type)) return falla(Error('Elige una imagen (JPG o PNG).'));
    if (archivo.size > 15e6) return falla(Error('La imagen supera 15 MB.'));
    const url = URL.createObjectURL(archivo),
      im = new Image();
    im.onload = () => {
      const k = Math.min(1, 1400 / Math.max(im.width, im.height)),
        c = document.createElement('canvas');
      c.width = Math.round(im.width * k);
      c.height = Math.round(im.height * k);
      const x = c.getContext('2d')!;
      x.fillStyle = '#fff';
      x.fillRect(0, 0, c.width, c.height);
      x.drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      ok(c.toDataURL('image/jpeg', 0.82));
    };
    im.onerror = () => {
      URL.revokeObjectURL(url);
      falla(Error('No se pudo leer la imagen.'));
    };
    im.src = url;
  });
}

/** Dirección pública de la imagen de ejemplo (/ejemplos/<id>.jpg). */
export const urlEjemplo = (id: string) => import.meta.env.BASE_URL + 'ejemplos/' + encodeURIComponent(id) + '.jpg';

/** Descarga un archivo generado en el navegador. */
export function descargar(contenido: Blob, nombre: string) {
  const url = URL.createObjectURL(contenido),
    a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
