/* Mensajes que el personal de Kardex dejó en la página del estudiante (pestaña "Comunicar"). */
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '../api/cliente';
import { useMiTramite, useUsuario } from '../api/consultas';
import { Errores } from './Comunes';
import './seguir.css';

export function MensajesKardex() {
  const cliente = useQueryClient();
  const { usuario, esPersonal } = useUsuario();
  const { data } = useMiTramite(!!usuario && !esPersonal);
  const leer = useMutation({
    mutationFn: (id: number) => api('POST', `comunicados/${id}/leido`),
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['mi-tramite'] })
  });
  const todos = data?.comunicados ?? [];
  if (!usuario || esPersonal || !todos.length) return null;
  const nuevos = todos.filter(c => !c.leido);
  const leidos = todos.filter(c => c.leido);
  const fecha = (iso: string) => new Date(iso).toLocaleString('es-BO', { dateStyle: 'medium', timeStyle: 'short' });
  return (
    <section className="panel mensajes-kardex no-print" id="mensajes">
      <h2>📨 Mensajes de Kardex</h2>
      {nuevos.map(c => (
        <article key={c.id} className="mensaje-nuevo">
          <small className="muted">{fecha(c.creado)}</small>
          <p className="mensaje-kardex">{c.mensaje}</p>
          <button type="button" className="button primary" disabled={leer.isPending} onClick={() => leer.mutate(c.id)}>
            Entendido ✓
          </button>
        </article>
      ))}
      {leer.error && (
        <div className="aviso-error">
          <Errores error={leer.error} />
        </div>
      )}
      {leidos.length > 0 && (
        <details>
          <summary>Mensajes que ya leíste ({leidos.length})</summary>
          {leidos.map(c => (
            <article key={c.id} className="mensaje-leido">
              <small className="muted">{fecha(c.creado)}</small>
              <p className="mensaje-kardex">{c.mensaje}</p>
            </article>
          ))}
        </details>
      )}
    </section>
  );
}
