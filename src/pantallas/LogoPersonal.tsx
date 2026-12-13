/* "Logo y gestión" (solo el Técnico Académico): su propio logo y el año que sale en el pie. */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { api } from '../api/cliente';
import { claves, useCreditos } from '../api/consultas';
import { Errores } from '../componentes/Comunes';
import { useLogoKardex } from '../componentes/LogoKardex';

const LADO = 512;

/** Achica la imagen (máximo 512 px) y la convierte en el navegador, conservando la transparencia. */
function prepararLogo(archivo: File): Promise<string> {
  return new Promise((ok, falla) => {
    if (!/^image\/(png|jpeg|webp)$/.test(archivo.type)) return falla(Error('Elige una imagen PNG, JPG o WebP.'));
    if (archivo.size > 15e6) return falla(Error('La imagen supera 15 MB.'));
    const url = URL.createObjectURL(archivo),
      im = new Image();
    im.onload = () => {
      const k = Math.min(1, LADO / Math.max(im.width, im.height)),
        c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(im.width * k));
      c.height = Math.max(1, Math.round(im.height * k));
      c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      ok(c.toDataURL('image/webp', 0.9)); // si el navegador no hace WebP, entrega PNG
    };
    im.onerror = () => {
      URL.revokeObjectURL(url);
      falla(Error('No se pudo leer la imagen.'));
    };
    im.src = url;
  });
}

export function LogoPersonal() {
  const cliente = useQueryClient();
  const { src, propio } = useLogoKardex();
  const [hecho, setHecho] = useState('');
  const guardar = useMutation({
    mutationFn: async (archivo: File | null) =>
      archivo
        ? api('PUT', 'personal/logo', { imagen: await prepararLogo(archivo) })
        : api('DELETE', 'personal/logo'),
    onSuccess: (_, archivo) => {
      setHecho(archivo ? 'Logo cambiado. Ya se ve en Inicio.' : 'Volviste al logo original.');
      cliente.invalidateQueries({ queryKey: claves.creditos });
    }
  });
  const enviar = (archivo: File | null) => {
    setHecho('');
    guardar.mutate(archivo);
  };
  return (
    <>
    <GestionPersonal />
    <div className="panel logo-personal" style={{ marginTop: 24 }}>
      <h2>Logo de Kardex</h2>
      <p className="muted">Es el que sale en Inicio junto a los escudos de la UPEA y de Sistemas.</p>
      <img className="logo-personal-vista" src={src} alt="Logo de Kardex actual" />
      {guardar.error && (
        <div className="aviso-error">
          <Errores error={guardar.error} />
        </div>
      )}
      {hecho && <p className="aviso-ok">✓ {hecho}</p>}
      <div className="actions">
        <label className="button primary" htmlFor="logo-archivo">
          {guardar.isPending ? 'Guardando…' : 'Subir otro logo'}
        </label>
        <input
          id="logo-archivo"
          type="file"
          hidden
          accept="image/png,image/jpeg,image/webp"
          disabled={guardar.isPending}
          onChange={e => {
            const a = e.target.files?.[0];
            e.target.value = '';
            if (a) enviar(a);
          }}
        />
        {propio && (
          <button type="button" className="button" disabled={guardar.isPending} onClick={() => enviar(null)}>
            Volver al logo original
          </button>
        )}
      </div>
      <small className="muted">PNG, JPG o WebP. Mejor cuadrado; se reduce solo a 512 px.</small>
    </div>
    </>
  );
}

/** El año que sale en el pie de la página. Si no se fija, es el año actual. */
function GestionPersonal() {
  const cliente = useQueryClient();
  const actual = useCreditos().data?.gestion;
  const [escrito, setEscrito] = useState<string | null>(null);
  const [hecho, setHecho] = useState('');
  const guardar = useMutation({
    mutationFn: (gestion: number | null) => api<{ gestion: number }>('PUT', 'personal/gestion', { gestion }),
    onSuccess: r => {
      setEscrito(null);
      setHecho(`El pie de la página dice Gestión ${r.gestion}.`);
      cliente.invalidateQueries({ queryKey: claves.creditos });
    }
  });
  const valor = escrito ?? String(actual ?? '');
  return (
    <form
      className="panel"
      style={{ marginTop: 24 }}
      onSubmit={e => {
        e.preventDefault();
        setHecho('');
        guardar.mutate(Number(valor));
      }}
    >
      <h2>Gestión</h2>
      <p className="muted">Sale en el pie de todas las páginas.</p>
      {guardar.error && (
        <div className="aviso-error">
          <Errores error={guardar.error} />
        </div>
      )}
      {hecho && <p className="aviso-ok">✓ {hecho}</p>}
      <label htmlFor="gestion">Año de la gestión</label>
      <input
        id="gestion"
        type="number"
        min={2000}
        max={2100}
        required
        value={valor}
        onChange={e => setEscrito(e.target.value)}
      />
      <div className="actions">
        <button className="button primary" disabled={guardar.isPending}>
          Guardar gestión
        </button>
        <button
          type="button"
          className="button"
          disabled={guardar.isPending}
          onClick={() => {
            setHecho('');
            guardar.mutate(null);
          }}
        >
          Usar el año actual
        </button>
      </div>
    </form>
  );
}
