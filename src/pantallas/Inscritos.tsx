/* Lista de estudiantes inscritos: la carga el Técnico Académico; recepción, informes TUS y Comunicar la usan. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { api } from '../api/cliente';
import type { EstadoInscritos, Inscrito } from '../api/tipos';
import { Errores } from '../componentes/Comunes';
import { leerExcel } from '../nucleo/documentos';
import { inscritosDeExcel } from '../nucleo/listas';
import './buscador.css';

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
      cliente.invalidateQueries({ queryKey: ['panel', 'comunicados'] });
      setHecho(`Lista cargada: ${r.total} estudiantes.${r.omitidas ? ` Se omitieron ${r.omitidas} filas sin C.I., R.U. o nombre.` : ''}`);
    }
  });
  const borrar = useMutation({
    mutationFn: () => api<EstadoInscritos>('DELETE', 'personal/inscritos'),
    onSuccess: r => {
      cliente.setQueryData(CLAVE, r);
      cliente.invalidateQueries({ queryKey: ['panel', 'comunicados'] });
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
        Al subir otra, reemplaza a la anterior. Si el Excel tiene una columna CELULAR, sirve para avisar por WhatsApp.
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

/** Resalta en el texto lo que se escribió (sin distinguir mayúsculas). */
function Resaltado({ texto, buscado }: { texto: string; buscado: string }) {
  const escapado = buscado
    .trim()
    .split(/\s+/)
    .map(p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|');
  if (!escapado) return texto;
  return texto.split(new RegExp(`(${escapado})`, 'i')).map((t, i) => (i % 2 ? <mark key={i}>{t}</mark> : t));
}

/** Buscador con sugerencias mientras se escribe (C.I., R.U. o nombre), como el de Google. */
export function BuscarInscrito({ alEncontrar }: { alEncontrar: (i: Inscrito) => void }) {
  const [texto, setTexto] = useState('');
  const [consulta, setConsulta] = useState('');
  const [abierto, setAbierto] = useState(false);
  const [marcada, setMarcada] = useState(0);
  const [elegido, setElegido] = useState<Inscrito | null>(null);

  // Se consulta cuando se deja de escribir un momento.
  useEffect(() => {
    const espera = setTimeout(() => setConsulta(texto.trim()), 250);
    return () => clearTimeout(espera);
  }, [texto]);

  const { data, error, isFetching } = useQuery({
    queryKey: [...CLAVE, 'buscar', consulta],
    queryFn: () => api<{ inscritos: Inscrito[] }>('GET', `inscritos/buscar?q=${encodeURIComponent(consulta)}`),
    enabled: consulta.length >= 3,
    staleTime: 60_000
  });
  const lista = consulta.length >= 3 ? (data?.inscritos ?? []) : [];
  const alDia = consulta === texto.trim() && !isFetching;

  const elegir = (i: Inscrito) => {
    setElegido(i);
    setTexto(i.nombre);
    setAbierto(false);
    alEncontrar(i);
  };

  return (
    <div className="buscador-inscritos">
      <label htmlFor="buscar-inscrito">Buscar en la lista del Excel (C.I., R.U. o nombre)</label>
      <div className="buscador-caja">
        <span aria-hidden="true">🔎</span>
        <input
          id="buscar-inscrito"
          role="combobox"
          aria-expanded={abierto && lista.length > 0}
          aria-controls="sugerencias-inscritos"
          aria-activedescendant={abierto && lista[marcada] ? `sugerencia-${marcada}` : undefined}
          aria-autocomplete="list"
          autoComplete="off"
          value={texto}
          placeholder="Escribe al menos 3 letras o números"
          onChange={e => {
            setTexto(e.target.value);
            setElegido(null);
            setMarcada(0);
            setAbierto(true);
          }}
          onFocus={() => setAbierto(true)}
          onBlur={() => setAbierto(false)}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              e.preventDefault(); // no envía el formulario donde está el buscador
              if (abierto && lista[marcada]) elegir(lista[marcada]);
            } else if (e.key === 'Escape') setAbierto(false);
            else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && lista.length) {
              e.preventDefault();
              setAbierto(true);
              setMarcada(m => (m + (e.key === 'ArrowDown' ? 1 : lista.length - 1)) % lista.length);
            }
          }}
        />
      </div>
      {abierto && lista.length > 0 && (
        <ul className="sugerencias" id="sugerencias-inscritos" role="listbox">
          {lista.map((i, n) => (
            <li
              key={i.ci}
              id={`sugerencia-${n}`}
              role="option"
              aria-selected={n === marcada}
              onMouseDown={e => e.preventDefault()} // el campo no pierde el foco antes del clic
              onMouseEnter={() => setMarcada(n)}
              onClick={() => elegir(i)}
            >
              <span className="sugerencia-nombre">
                <Resaltado texto={i.nombre} buscado={consulta} />
              </span>
              <small>
                C.I. <Resaltado texto={i.ci} buscado={consulta} /> · R.U. <Resaltado texto={i.ru} buscado={consulta} />
              </small>
            </li>
          ))}
        </ul>
      )}
      {error && <p className="aviso-error">{(error as Error).message}</p>}
      {!elegido && !error && alDia && consulta.length >= 3 && !lista.length && (
        <p className="aviso-error">No está en la lista de inscritos. Escribe los datos a mano.</p>
      )}
      {elegido && (
        <p className="aviso-ok">✓ {elegido.nombre}</p>
      )}
    </div>
  );
}
