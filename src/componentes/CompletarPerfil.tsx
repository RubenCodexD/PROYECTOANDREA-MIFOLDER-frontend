/* Pide el celular a quien entró con Google (Google no lo entrega) para que Kardex pueda avisarle de su trámite. */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

import { api } from '../api/cliente';
import { claves, useUsuario } from '../api/consultas';
import type { Cuenta, Sesion } from '../api/tipos';
import { Errores } from './Comunes';

const LLAVE = 'perfil-despues';

export function CompletarPerfil() {
  const { usuario, esPersonal } = useUsuario();
  const cliente = useQueryClient();
  const ventana = useRef<HTMLDialogElement>(null);
  const [despues, setDespues] = useState(() => {
    try {
      return sessionStorage.getItem(LLAVE) === '1';
    } catch {
      return false;
    }
  });
  const guardar = useMutation({
    mutationFn: (d: { telefono: string }) =>
      api<Cuenta>('PATCH', 'cuenta', {
        nombre: usuario!.nombre,
        registro_universitario: usuario!.registroUniversitario,
        telefono: d.telefono,
        acepta_contacto: true
      }),
    onSuccess: r => {
      cliente.setQueryData(claves.cuenta, r);
      cliente.setQueryData<Sesion>(claves.sesion, a => a && { ...a, usuario: r.usuario });
    }
  });
  const pedir = !!usuario && !esPersonal && !usuario.telefono && !despues;
  useEffect(() => {
    if (pedir && !ventana.current?.open) ventana.current?.showModal();
  }, [pedir]);
  if (!pedir) return null;
  const cerrar = () => {
    try {
      sessionStorage.setItem(LLAVE, '1');
    } catch {
      /* sin almacenamiento: solo dura esta visita */
    }
    setDespues(true);
  };
  return (
    <dialog ref={ventana} className="ventana-requisito ventana-seguir" onClose={cerrar}>
      <form
        onSubmit={e => {
          e.preventDefault();
          guardar.mutate({ telefono: String(new FormData(e.currentTarget).get('telefono') || '') });
        }}
      >
        <h2>¿A qué celular te avisamos?</h2>
        <p className="muted">
          Kardex te avisa por WhatsApp cuando tu folder tiene un código de seguimiento y cuando puedes venir a recogerlo.
        </p>
        <Errores error={guardar.error} />
        <label htmlFor="perfil-telefono" className="solo-texto">
          Celular
        </label>
        <input id="perfil-telefono" name="telefono" type="tel" inputMode="tel" required autoFocus maxLength={20} placeholder="70012345" autoComplete="tel-national" />
        <label className="inline solo-texto">
          <input type="checkbox" required defaultChecked /> Acepto que Kardex me contacte por mi trámite.
        </label>
        <div className="actions">
          <button className="primary" disabled={guardar.isPending}>
            Guardar mi celular
          </button>
          <button type="button" className="button" onClick={cerrar}>
            Después
          </button>
        </div>
      </form>
    </dialog>
  );
}
