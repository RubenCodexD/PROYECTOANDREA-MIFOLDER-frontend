/* Lista de estudiantes inscritos: la carga el Técnico Académico y el auxiliar busca por C.I. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { api } from '../api/cliente';
import type { EstadoInscritos, Inscrito } from '../api/tipos';
import { Errores } from '../componentes/Comunes';
import { leerExcel } from '../nucleo/documentos';
import { inscritosDeExcel } from '../nucleo/listas';

const CLAVE = ['panel', 'inscritos'] as const;
export const useInscritos = () => useQuery({ queryKey: CLAVE, queryFn: () => api<EstadoInscritos>('GET', 'inscritos') });

export function CargarInscritos() {
  const cliente = useQueryClient();
  const { data } = useInscritos();
  const [hecho, setHecho] = useState('');
  const cargar = useMutation({
    mutationFn: async (archivo: File) => {
      const filas = inscritosDeExcel(await leerExcel(await archivo.arrayBuffer()));
      return api<EstadoInscritos>('POST', 'personal/inscritos', { archivo: archivo.name, filas });
    },
    onSuccess: r => {
      cliente.setQueryData(CLAVE, r);
      setHecho(`Lista cargada: ${r.total} estudiantes.${r.omitidas ? ` Se omitieron ${r.omitidas} filas sin C.I., R.U. o nombre.` : ''}`);
    }
  });
  const borrar = useMutation({
    mutationFn: () => api<EstadoInscritos>('DELETE', 'personal/inscritos'),
    onSuccess: r => {
      cliente.setQueryData(CLAVE, r);
      setHecho('Lista borrada.');
    }
  });
  return (
    <div className="panel" style={{ marginTop: 20 }}>
      <h2>📋 Lista de estudiantes inscritos</h2>
      <p className="muted">
        {data?.total
          ? `${data.total} estudiantes (${data.archivo}), cargada por ${data.cargadoPor} el ${new Date(data.cargado!).toLocaleDateString('es-BO')}.`
          : 'Todavía no hay lista. Sube el Excel "Lista de estudiantes inscritos con asignaturas tomadas".'}{' '}
        Al subir otra, reemplaza a la anterior.
      </p>
      {(cargar.error || borrar.error) && (
        <div className="aviso-error">
          <Errores error={cargar.error || borrar.error} />
        </div>
      )}
      {hecho && <p className="aviso-ok">✓ {hecho}</p>}
      <div className="actions">
        <label className="button primary" htmlFor="inscritos-xlsx">
          {cargar.isPending ? 'Cargando…' : 'Subir lista (.xlsx)'}
        </label>
        <input
          id="inscritos-xlsx"
          type="file"
          hidden
          accept=".xlsx"
          disabled={cargar.isPending}
          onChange={e => {
            const a = e.target.files?.[0];
            e.target.value = '';
            if (a) {
              setHecho('');
              cargar.mutate(a);
            }
          }}
        />
        {!!data?.total && (
          <button type="button" className="button" onClick={() => confirm('¿Borrar la lista de inscritos?') && borrar.mutate()}>
            Borrar lista
          </button>
        )}
      </div>
    </div>
  );
}

export function BuscarPorCI({ alEncontrar }: { alEncontrar: (i: Inscrito) => void }) {
  const [ci, setCi] = useState('');
  const [mensaje, setMensaje] = useState<{ ok?: string; error?: string }>({});
  const buscar = useMutation({
    mutationFn: () => api<{ inscrito: Inscrito | null }>('GET', `inscritos/buscar?ci=${encodeURIComponent(ci.trim())}`),
    onSuccess: r => {
      if (!r.inscrito) return setMensaje({ error: 'Ese C.I. no está en la lista de inscritos. Escribe los datos a mano.' });
      alEncontrar(r.inscrito);
      setMensaje({
        ok: `${r.inscrito.nombre}${r.inscrito.materias ? ` · materias inscritas ${r.inscrito.gestion}: ${r.inscrito.materias}` : ''}`
      });
    },
    onError: (e: Error) => setMensaje({ error: e.message })
  });
  return (
    <div className="buscar-ci">
      <label htmlFor="buscar-ci">Buscar en la lista por C.I.</label>
      <div>
        <input
          id="buscar-ci"
          inputMode="numeric"
          value={ci}
          placeholder="C.I. del estudiante"
          autoComplete="off"
          onChange={e => setCi(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (ci.trim()) buscar.mutate();
            }
          }}
        />
        <button type="button" className="button" disabled={!ci.trim() || buscar.isPending} onClick={() => buscar.mutate()}>
          🔎 Buscar
        </button>
      </div>
      {mensaje.ok && <p className="aviso-ok">✓ {mensaje.ok}</p>}
      {mensaje.error && <p className="aviso-error">{mensaje.error}</p>}
    </div>
  );
}
