/* Vincular la cuenta de un estudiante: el personal comprueba con el carnet que el R.U. es suyo. Hasta entonces la cuenta
   no ve su trámite ni sus mensajes, porque el R.U. y el nombre los puede escribir cualquiera al registrarse. */
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '../api/cliente';
import type { CuentaDeRecepcion } from '../api/tipos';
import { Errores } from './Comunes';

/** Botón para vincular (o deshacer). Lo usan la recepción y la ficha del estudiante. */
export function BotonVincular({ id, nombre, vinculada }: { id: number; nombre: string; vinculada: boolean }) {
  const cliente = useQueryClient();
  const cambiar = useMutation({
    mutationFn: (v: boolean) => api('POST', `panel/estudiantes/${id}/vincular`, { vinculada: v }),
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['panel'] })
  });
  return (
    <>
      {vinculada ? (
        <button
          type="button"
          className="button small"
          disabled={cambiar.isPending}
          onClick={() => confirm(`¿Quitar el vínculo de la cuenta de ${nombre}? Dejará de ver su trámite.`) && cambiar.mutate(false)}
        >
          Quitar vínculo
        </button>
      ) : (
        <button
          type="button"
          className="button small primary"
          disabled={cambiar.isPending}
          onClick={() => confirm(`¿Viste el carnet de ${nombre} y su R.U. es correcto? La cuenta podrá ver su trámite.`) && cambiar.mutate(true)}
        >
          Vi su carnet: vincular
        </button>
      )}
      {cambiar.error && (
        <div className="aviso-error">
          <Errores error={cambiar.error} />
        </div>
      )}
    </>
  );
}

export function CuentasDeRecepcion({ cuentas }: { cuentas: CuentaDeRecepcion[] }) {
  return (
    <div className="panel" style={{ marginTop: 20 }}>
      <h2>👤 Cuenta del estudiante</h2>
      <p className="muted">
        {cuentas.length
          ? 'Pídele su carnet y pregúntale con qué correo se registró. Vincula solo esa cuenta: desde ese momento verá en su página su trámite y tus mensajes.'
          : 'Todavía no hay una cuenta con este R.U. y nombre. Cuando se registre, vuelve aquí para vincularla con su carnet.'}
      </p>
      {cuentas.length > 0 && (
        <ul className="lista-comunicar">
          {cuentas.map(c => (
            <li key={c.id} className="fila-comunicar">
              <div className="fila-comunicar-cab">
                <div>
                  <b>{c.nombre}</b>
                  <br />
                  <small className="muted">
                    {c.email} · creada el {new Date(c.creado).toLocaleDateString('es-BO')}
                  </small>
                </div>
                <div className="fila-comunicar-estado">
                  <span className={`etiqueta ${c.vinculada ? 'ok' : 'pausa'}`}>{c.vinculada ? '✓ Vinculada' : 'Sin vincular'}</span>
                </div>
              </div>
              <div className="actions">
                <BotonVincular id={c.id} nombre={c.nombre} vinculada={c.vinculada} />
                {c.vinculadaPor && <small className="muted">La vinculó {c.vinculadaPor}</small>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
