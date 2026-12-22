/* Personal y permisos: solo el Técnico Académico de Kardex.
   Crea las cuentas del auxiliar de Kardex, consultor(a) y becarios, elige qué puede hacer cada uno,
   les da una contraseña nueva si la olvidan y puede desactivar una cuenta (por ejemplo, cuando un
   becario termina). El servidor vuelve a revisar todo: esta pantalla solo muestra y envía. */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';

import { api } from '../api/cliente';
import { claves, usePersonal } from '../api/consultas';
import type { Permiso, Persona, Personal, Rol } from '../api/tipos';
import { Cargando, ErrorConsulta, Errores } from '../componentes/Comunes';
import { recienSalio } from '../estado/avisos';
import { LogoPersonal } from './LogoPersonal';

/** Permisos que están dentro del panel de estudiantes (igual que DENTRO_DEL_PANEL en el backend, models.py). */
const DENTRO_DEL_PANEL: Permiso[] = ['notas', 'claves', 'colacion'];

/** Marca o desmarca un permiso. Notas, contraseñas y colación necesitan "ver_panel": al marcarlas se agrega, y al
    quitar "ver_panel" se quitan solo ellas. Los demás permisos no dependen del panel. */
export function alternarPermiso(lista: Permiso[], permiso: Permiso, orden: Permiso[]): Permiso[] {
  const elegidos = new Set(lista);
  if (elegidos.has(permiso)) {
    elegidos.delete(permiso);
    if (permiso === 'ver_panel') DENTRO_DEL_PANEL.forEach(p => elegidos.delete(p));
  } else {
    elegidos.add(permiso);
    if (DENTRO_DEL_PANEL.includes(permiso)) elegidos.add('ver_panel');
  }
  return orden.filter(p => elegidos.has(p));
}

const fechaLarga = (iso: string) => new Date(iso).toLocaleDateString('es-BO');

type ClaveMostrada = { nombre: string; email: string; clave: string; nueva: boolean };

export function PanelPersonal() {
  const { data, error, isPending } = usePersonal();
  const [clave, setClave] = useState<ClaveMostrada | null>(null);
  if (isPending) return <Cargando />;
  if (error) return <ErrorConsulta error={error} />;

  return (
    <>
      <Link to="/panel">← Volver al panel</Link>
      <span className="eyebrow" style={{ display: 'block', marginTop: 12 }}>
        Técnico Académico de Kardex
      </span>
      <h1>Personal y permisos</h1>
      <p className="lead">
        Crea las cuentas del auxiliar de Kardex, consultor(a) y becarios (ingresan en «Personal de Kardex» con su usuario y contraseña), y marca qué puede hacer cada uno. Los cambios
        valen desde su próximo clic: no hace falta que vuelvan a ingresar.
      </p>

      {clave && (
        <div className="panel clave-nueva" role="status">
          <p>
            🔑 {clave.nueva ? 'Cuenta creada. Contraseña' : 'Nueva contraseña'} de <strong>{clave.nombre}</strong> (
            {clave.email}):
          </p>
          <b>{clave.clave}</b>
          <p className="muted">
            Entrégasela en persona. No se volverá a mostrar. Al ingresar, la página le pedirá cambiarla.
          </p>
          <button className="button" onClick={() => setClave(null)}>
            Listo, ya la anoté
          </button>
        </div>
      )}

      <NuevaPersona datos={data} alCrear={setClave} />

      <div className="panel" style={{ marginTop: 24 }}>
        <h2>Personal de Kardex</h2>
        <div className="personal-lista">
          {data.personas.map(p => (
            <TarjetaPersona key={p.id} p={p} datos={data} alDarClave={setClave} />
          ))}
        </div>
        {data.personas.length === 1 && (
          <p className="muted">Todavía no agregaste a nadie. Usa el formulario de arriba.</p>
        )}
      </div>

      <LogoPersonal />

      <EntregarCargo datos={data} />

      <div className="panel" style={{ marginTop: 24 }}>
        <h2>Historial del personal</h2>
        <p className="muted">Quién creó cada cuenta, le cambió permisos o la desactivó.</p>
        {!data.cambios.length ? (
          <p className="muted">Todavía no hay cambios.</p>
        ) : (
          <ul className="historial">
            {data.cambios.map(c => (
              <li key={c.id}>
                <small className="muted">
                  {new Date(c.creado).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' })} · {c.nombre}
                </small>
                <b>{c.persona}</b>
                <span>{c.resumen}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

function CasillasPermisos({
  datos,
  elegidos,
  alCambiar,
  deshabilitado = false,
  prefijo
}: {
  datos: Personal;
  elegidos: Permiso[];
  alCambiar: (p: Permiso[]) => void;
  deshabilitado?: boolean;
  prefijo: string;
}) {
  const orden = datos.permisos.map(p => p.clave);
  return (
    <fieldset className="permisos-lista" disabled={deshabilitado}>
      <legend>Puede…</legend>
      {datos.permisos.map(p => (
        <label key={p.clave} htmlFor={`${prefijo}-${p.clave}`}>
          <input
            type="checkbox"
            id={`${prefijo}-${p.clave}`}
            checked={elegidos.includes(p.clave)}
            onChange={() => alCambiar(alternarPermiso(elegidos, p.clave, orden))}
          />
          {p.texto}
        </label>
      ))}
    </fieldset>
  );
}

function NuevaPersona({ datos, alCrear }: { datos: Personal; alCrear: (c: ClaveMostrada) => void }) {
  const cliente = useQueryClient();
  const primero = datos.cargos[0];
  const [rol, setRol] = useState<Rol>(primero.clave);
  const [permisos, setPermisos] = useState<Permiso[]>(primero.permisosIniciales);
  const crear = useMutation({
    mutationFn: (d: { nombre: string; email: string }) =>
      api<{ persona: Persona; clave: string }>('POST', 'personal', { ...d, rol, permisos }),
    onSuccess: r => {
      alCrear({ nombre: r.persona.nombre, email: r.persona.email, clave: r.clave, nueva: true });
      cliente.invalidateQueries({ queryKey: claves.personal });
      cliente.invalidateQueries({ queryKey: claves.creditos }); // nombres del pie
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });

  const cambiarCargo = (nuevo: Rol) => {
    setRol(nuevo);
    setPermisos(datos.cargos.find(c => c.clave === nuevo)?.permisosIniciales ?? []);
  };
  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    crear.mutate(
      { nombre: String(f.get('nombre') || ''), email: String(f.get('email') || '') },
      {
        onSuccess: () => {
          form.reset();
          cambiarCargo(primero.clave);
        }
      }
    );
  };

  return (
    <details className="panel nueva-persona" open={datos.personas.length === 1 || undefined}>
      <summary>➕ Agregar a alguien del personal</summary>
      {crear.error && (
        <div className="aviso-error">
          <Errores error={crear.error} />
        </div>
      )}
      <form onSubmit={enviar}>
        <div className="nueva-persona-campos">
          <div>
            <label htmlFor="np-nombre">Nombres y apellidos</label>
            <input id="np-nombre" name="nombre" required maxLength={120} placeholder="Lic. Miguel Angel Guarachi" />
          </div>
          <div>
            <label htmlFor="np-email">Usuario (con este ingresa)</label>
            <input
              id="np-email"
              name="email"
              required
              maxLength={160}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="marina.gonzales"
              aria-describedby="np-email-ayuda"
            />
            <small id="np-email-ayuda" className="muted">
              Sin espacios, por ejemplo marina.gonzales. No uses el correo con el que la persona ingresa como estudiante.
            </small>
          </div>
          <div>
            <label htmlFor="np-cargo">Cargo</label>
            <select id="np-cargo" value={rol} onChange={e => cambiarCargo(e.target.value as Rol)}>
              {datos.cargos.map(c => (
                <option key={c.clave} value={c.clave}>
                  {c.texto}
                </option>
              ))}
            </select>
          </div>
        </div>
        <CasillasPermisos datos={datos} elegidos={permisos} alCambiar={setPermisos} prefijo="np" />
        <button className="primary" disabled={crear.isPending}>
          Crear cuenta
        </button>
      </form>
    </details>
  );
}

function TarjetaPersona({
  p,
  datos,
  alDarClave
}: {
  p: Persona;
  datos: Personal;
  alDarClave: (c: ClaveMostrada) => void;
}) {
  const cliente = useQueryClient();
  const actualizar = (persona: Persona) =>
    cliente.setQueryData<Personal>(
      claves.personal,
      a => a && { ...a, personas: a.personas.map(x => (x.id === persona.id ? persona : x)) }
    );
  const cambiar = useMutation({
    mutationFn: (d: Partial<{ rol: Rol; permisos: Permiso[]; activo: boolean; cargoTexto: string }>) =>
      api<{ persona: Persona }>('PATCH', `personal/${p.id}`, d),
    onSuccess: r => {
      actualizar(r.persona);
      cliente.invalidateQueries({ queryKey: claves.personal });
      cliente.invalidateQueries({ queryKey: claves.creditos }); // nombres del pie
    }
  });
  const clave = useMutation({
    mutationFn: () => api<{ clave: string }>('POST', `personal/${p.id}/clave`),
    onSuccess: r => {
      alDarClave({ nombre: p.nombre, email: p.email, clave: r.clave, nueva: false });
      cliente.invalidateQueries({ queryKey: claves.personal });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });

  if (p.esTecnico)
    return (
      <article className="persona tecnico">
        <div className="persona-cabeza">
          <div>
            <strong>{p.nombre}</strong>
            <small className="muted">{p.email}</small>
          </div>
          <span className="etiqueta">{p.cargo}</span>
        </div>
        <p className="muted">Puede todo: ve el panel, anota, da contraseñas, edita la guía y da permisos al personal.</p>
      </article>
    );

  return (
    <article className={'persona' + (p.activo ? '' : ' inactiva')}>
      <div className="persona-cabeza">
        <div>
          <strong>{p.nombre}</strong>
          <small className="muted">
            {p.email} · desde {fechaLarga(p.creado)}
          </small>
        </div>
        {p.activo ? (
          p.debeCambiarClave && <span className="etiqueta por_vencer">Aún no cambió su contraseña</span>
        ) : (
          <span className="etiqueta vencida">Cuenta desactivada</span>
        )}
      </div>
      {cambiar.error && (
        <div className="aviso-error">
          <Errores error={cambiar.error} />
        </div>
      )}
      <label htmlFor={`cargo-${p.id}`}>Cargo</label>
      <select
        id={`cargo-${p.id}`}
        value={p.rol}
        disabled={!p.activo || cambiar.isPending}
        onChange={e => cambiar.mutate({ rol: e.target.value as Rol })}
      >
        {datos.cargos.map(c => (
          <option key={c.clave} value={c.clave}>
            {c.texto}
          </option>
        ))}
      </select>
      <label htmlFor={`cargo-texto-${p.id}`}>Cómo sale su cargo en el pie de la página (opcional)</label>
      <input
        id={`cargo-texto-${p.id}`}
        defaultValue={p.cargoTexto}
        maxLength={80}
        placeholder={datos.cargos.find(c => c.clave === p.rol)?.texto}
        disabled={!p.activo || cambiar.isPending}
        onBlur={e => e.target.value.trim() !== p.cargoTexto && cambiar.mutate({ cargoTexto: e.target.value.trim() })}
      />
      <CasillasPermisos
        datos={datos}
        elegidos={p.permisos}
        alCambiar={permisos => cambiar.mutate({ permisos })}
        deshabilitado={!p.activo || cambiar.isPending}
        prefijo={`p${p.id}`}
      />
      <div className="actions">
        {p.activo && (
          <button
            className="button"
            disabled={clave.isPending}
            onClick={() => confirm(`¿Darle una contraseña nueva a ${p.nombre}? La anterior dejará de funcionar.`) && clave.mutate()}
          >
            🔑 Contraseña nueva
          </button>
        )}
        <button
          className={p.activo ? 'danger' : 'primary'}
          disabled={cambiar.isPending}
          onClick={() =>
            p.activo
              ? confirm(`¿Desactivar la cuenta de ${p.nombre}? Ya no podrá ingresar. Puedes volver a activarla.`) &&
                cambiar.mutate({ activo: false })
              : cambiar.mutate({ activo: true })
          }
        >
          {p.activo ? 'Desactivar cuenta' : 'Volver a activar'}
        </button>
      </div>
      {clave.error && (
        <div className="aviso-error">
          <Errores error={clave.error} />
        </div>
      )}
    </article>
  );
}

/** Cambio de gestión: el técnico entrega su cargo a alguien del personal y su cuenta se desactiva. */
function EntregarCargo({ datos }: { datos: Personal }) {
  const cliente = useQueryClient();
  const navegar = useNavigate();
  const candidatos = datos.personas.filter(p => !p.esTecnico && p.activo);
  const [persona, setPersona] = useState('');
  const entregar = useMutation({
    mutationFn: (clave: string) => api('POST', 'personal/entregar-cargo', { persona: Number(persona), clave }),
    onSuccess: () => {
      // La cuenta del técnico anterior queda desactivada: se cierra su sesión.
      cliente.clear();
      recienSalio.poner(true);
      navegar('/', { replace: true });
    }
  });
  return (
    <details className="panel" style={{ marginTop: 24 }}>
      <summary>🔁 Cambio de gestión: entregar el cargo de técnico</summary>
      <p className="muted">
        Cuando llega el nuevo Técnico Kardex Académico Universitario: primero crea su cuenta arriba (con cualquier cargo),
        luego elígelo aquí. Pasará a tener todos los permisos y tu cuenta quedará desactivada. El historial se conserva y el
        pie de la página mostrará su nombre.
      </p>
      {entregar.error && (
        <div className="aviso-error">
          <Errores error={entregar.error} />
        </div>
      )}
      {!candidatos.length ? (
        <p className="muted">Primero crea la cuenta de la persona que te reemplaza.</p>
      ) : (
        <form
          onSubmit={e => {
            e.preventDefault();
            const clave = String(new FormData(e.currentTarget).get('clave') || '');
            const nombre = candidatos.find(c => String(c.id) === persona)?.nombre;
            if (nombre && confirm(`¿Entregar el cargo de técnico a ${nombre}? Tu cuenta quedará desactivada.`)) entregar.mutate(clave);
          }}
        >
          <label htmlFor="entregar-a">Nuevo técnico</label>
          <select id="entregar-a" required value={persona} onChange={e => setPersona(e.target.value)}>
            <option value="">Elige a la persona…</option>
            {candidatos.map(c => (
              <option key={c.id} value={c.id}>
                {c.nombre} ({c.cargo})
              </option>
            ))}
          </select>
          <label htmlFor="entregar-clave">Tu contraseña (para confirmar)</label>
          <input id="entregar-clave" name="clave" type="password" required autoComplete="current-password" />
          <button className="danger" style={{ marginTop: 12 }} disabled={entregar.isPending}>
            Entregar el cargo
          </button>
        </form>
      )}
    </details>
  );
}
