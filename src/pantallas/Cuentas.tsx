import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';

import { api } from '../api/cliente';
import { claves, useCuenta, useUsuario } from '../api/consultas';
import type { Cuenta as DatosCuenta, Permiso, Sesion, Usuario } from '../api/tipos';
import { BotonGoogle } from '../componentes/BotonGoogle';
import { CampoClave, Cargando, ErrorConsulta, Errores } from '../componentes/Comunes';
import { avisar, recienSalio } from '../estado/avisos';
import { cerrarSesion } from '../estado/salir';
import { nuevoSaludo } from '../estado/saludo';
import { registroPrevio } from '../estado/registroPrevio';

const formulario = (e: FormEvent<HTMLFormElement>) => Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
const fechaLarga = (iso: string) => new Date(iso).toLocaleDateString('es-BO');

/** Después de ingresar o registrarse: actualiza "quién soy" en toda la página. */
export function useEntrar() {
  const cliente = useQueryClient();
  return (usuario: Usuario) => {
    recienSalio.poner(false);
    nuevoSaludo(); // cada ingreso saluda distinto
    cliente.setQueryData<Sesion>(claves.sesion, anterior => ({ motivos: anterior?.motivos ?? {}, googleClientId: anterior?.googleClientId, usuario }));
    cliente.removeQueries({ queryKey: ['panel'] });
    cliente.removeQueries({ queryKey: ['mi-tramite'] }); // en una computadora compartida: nada del estudiante anterior
    cliente.removeQueries({ queryKey: claves.cuenta });
  };
}

/** Solo direcciones de esta misma página (nunca a otro sitio). */
const destinoSeguro = (x: string | null) => (x && x.startsWith('/') && !x.startsWith('//') ? x : null);

export function Ingresar() {
  const { usuario } = useUsuario();
  const [params] = useSearchParams();
  const navegar = useNavigate();
  const entrar = useEntrar();
  const ingreso = useMutation({
    mutationFn: (datos: Record<string, unknown>) => api<{ usuario: Usuario }>('POST', 'sesion', datos),
    onSuccess: ({ usuario }) => {
      entrar(usuario);
      // Con la contraseña que le dio Kardex, primero a "Mi cuenta" para cambiarla.
      navegar(usuario.debeCambiarClave ? '/cuenta' : destinoSeguro(params.get('next')) || '/folders', { replace: true });
    }
  });
  if (usuario && !ingreso.isSuccess) return <Navigate to="/folders" replace />;

  const conGoogle = (u: Usuario) => {
    entrar(u);
    navegar(destinoSeguro(params.get('next')) || '/folders', { replace: true });
  };
  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const d = formulario(e);
    ingreso.mutate({ email: d.email, password: d.password, recordar: d.recordar === 'on', ambito: 'estudiante' });
  };
  return (
    <form className="panel cuenta" onSubmit={enviar}>
      <span className="eyebrow">Estudiantes</span>
      <h1>¡Te damos la bienvenida!</h1>
      <p className="muted">Inicia sesión en tu cuenta.</p>
      <Errores error={ingreso.error} />
      <label htmlFor="email">Correo electrónico *</label>
      <input id="email" name="email" type="email" required autoFocus autoComplete="email" />
      <label htmlFor="password">Contraseña *</label>
      <CampoClave id="password" name="password" required autoComplete="current-password" />
      <label className="inline">
        <input type="checkbox" name="recordar" /> Recordarme en este equipo
      </label>
      <button className="primary" style={{ width: '100%', marginTop: 16 }} disabled={ingreso.isPending}>
        {ingreso.isPending ? 'Ingresando…' : 'Iniciar sesión'}
      </button>
      <BotonGoogle alEntrar={conGoogle} separador />
      <div className="caja-inscribete">
        ¿No tienes cuenta? <Link to="/registro">Inscríbete</Link>
      </div>
      <p className="muted">¿Olvidaste tu contraseña? Acércate a Kardex con tu carnet y te darán una nueva.</p>
      <p className="muted">
        ¿Eres personal de Kardex? <Link to="/personal/ingresar">Ingresa aquí</Link>.
      </p>
    </form>
  );
}

/** Entrada del personal de Kardex: usuario y contraseña que da el Técnico Académico. Sin Google ni registro. */
export function IngresarPersonal() {
  const { usuario } = useUsuario();
  const [params] = useSearchParams();
  const navegar = useNavigate();
  const entrar = useEntrar();
  const ingreso = useMutation({
    mutationFn: (datos: Record<string, unknown>) => api<{ usuario: Usuario }>('POST', 'sesion', datos),
    onSuccess: ({ usuario }) => {
      entrar(usuario);
      navegar(
        destinoSeguro(params.get('next')) ||
          // Contraseña temporal: primero a "Mi cuenta" para cambiarla.
          (usuario.debeCambiarClave ? '/cuenta' : '/kardex'),
        { replace: true }
      );
    }
  });
  if (usuario && !ingreso.isSuccess) return <Navigate to={usuario.rol === 'estudiante' ? '/folders' : '/kardex'} replace />;

  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const d = formulario(e);
    ingreso.mutate({ email: d.usuario, password: d.password, ambito: 'personal' });
  };
  return (
    <form className="panel cuenta" onSubmit={enviar}>
      <span className="eyebrow">Personal de Kardex</span>
      <h1>Acceso del personal</h1>
      <p className="muted">
        Tu usuario y tu contraseña te los da el Técnico Kardex Académico Universitario. Si no los tienes, pídeselos en
        Kardex.
      </p>
      <Errores error={ingreso.error} />
      <label htmlFor="usuario">Usuario *</label>
      <input id="usuario" name="usuario" required autoFocus autoComplete="username" autoCapitalize="none" spellCheck={false} />
      <label htmlFor="password">Contraseña *</label>
      <CampoClave id="password" name="password" required autoComplete="current-password" />
      <button className="primary" style={{ width: '100%', marginTop: 16 }} disabled={ingreso.isPending}>
        {ingreso.isPending ? 'Ingresando…' : 'Iniciar sesión'}
      </button>
      <p className="muted">
        ¿Eres estudiante? <Link to="/ingresar">Ingresa aquí</Link>. Si además estás en el personal, tu cuenta de
        estudiante es aparte de esta.
      </p>
    </form>
  );
}

export function Registro() {
  const { usuario } = useUsuario();
  const navegar = useNavigate();
  const entrar = useEntrar();
  const registro = useMutation({
    mutationFn: (datos: Record<string, unknown>) => api<{ usuario: Usuario }>('POST', 'registro', datos),
    onSuccess: ({ usuario }) => {
      entrar(usuario);
      registroPrevio.poner(null);
      avisar('¡Cuenta creada! Tu avance ahora se guarda en tu cuenta.');
      navegar('/folders', { replace: true });
    }
  });
  const previo = registroPrevio.usar(); // datos del récord, si confirmó su semestre antes de registrarse
  if (usuario && !registro.isSuccess) return <Navigate to="/folders" replace />;

  const conGoogle = (u: Usuario) => {
    entrar(u);
    registroPrevio.poner(null);
    avisar('¡Listo! Tu avance ahora se guarda en tu cuenta.');
    navegar('/folders', { replace: true });
  };

  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const d = formulario(e);
    registro.mutate({ ...d, acepta_contacto: d.acepta_contacto === 'on' });
  };
  return (
    <form className="panel cuenta" onSubmit={enviar}>
      <span className="eyebrow">Estudiantes</span>
      <h1>Inscríbete</h1>
      <p className="muted">Así tu avance se guarda y lo ves desde cualquier computadora.</p>
      <BotonGoogle ru={previo?.ru} alEntrar={conGoogle} separador />
      <Errores error={registro.error} />
      <label htmlFor="nombre">Nombres y apellidos</label>
      <input id="nombre" name="nombre" required maxLength={120} autoComplete="name" defaultValue={previo?.nombre} />
      <label htmlFor="ru">Registro universitario (opcional)</label>
      <input id="ru" name="registro_universitario" maxLength={40} defaultValue={previo?.ru} />
      <label htmlFor="telefono">Celular (para avisarte de tu trámite) *</label>
      <input id="telefono" name="telefono" type="tel" inputMode="tel" required maxLength={20} placeholder="70012345" autoComplete="tel-national" />
      <label className="inline">
        <input type="checkbox" name="acepta_contacto" required /> Acepto que Kardex me contacte por mi trámite
        (WhatsApp o correo).
      </label>
      <label htmlFor="email">Correo</label>
      <input id="email" name="email" type="email" required autoComplete="email" />
      <label htmlFor="password">Contraseña (mínimo 8 caracteres)</label>
      <small className="muted">No uses solo números, una contraseña común ni tu nombre o correo.</small>
      <CampoClave id="password" name="password" required minLength={8} autoComplete="new-password" />
      <label htmlFor="confirmar">Repite la contraseña</label>
      <CampoClave id="confirmar" name="confirmar" required autoComplete="new-password" />
      <button className="primary" style={{ width: '100%', marginTop: 16 }} disabled={registro.isPending}>
        {registro.isPending ? 'Creando…' : 'Crear mi cuenta'}
      </button>
      <p className="muted">
        ¿Ya tienes cuenta? <Link to="/ingresar">Ingresa</Link>. El personal de Kardex no se registra aquí: su cuenta la
        crea el técnico.
      </p>
    </form>
  );
}

export function Cuenta() {
  const { data, error, isPending } = useCuenta();
  if (isPending) return <Cargando />;
  if (error) return <ErrorConsulta error={error} />;
  return <FormularioCuenta cuenta={data} />;
}

function FormularioCuenta({ cuenta }: { cuenta: DatosCuenta }) {
  const cliente = useQueryClient();
  const navegar = useNavigate();
  const u = cuenta.usuario,
    esPersonal = u.rol !== 'estudiante',
    puede = (p: Permiso) => u.permisos.includes(p);
  const [hecho, setHecho] = useState('');

  const datos = useMutation({
    mutationFn: (d: Record<string, unknown>) => api<DatosCuenta>('PATCH', 'cuenta', d),
    onSuccess: r => {
      cliente.setQueryData(claves.cuenta, r);
      cliente.invalidateQueries({ queryKey: claves.creditos }); // si el personal cambia su nombre
      cliente.setQueryData<Sesion>(claves.sesion, a => a && { ...a, usuario: r.usuario });
      setHecho('Datos guardados.');
    }
  });
  const clave = useMutation({
    mutationFn: (d: Record<string, string>) => api('POST', 'cuenta/clave', d),
    onSuccess: () => {
      setHecho('Contraseña cambiada.');
      cliente.invalidateQueries({ queryKey: claves.sesion });
      cliente.invalidateQueries({ queryKey: claves.cuenta });
    }
  });
  const salir = useMutation({
    mutationFn: () => {
      // Sin esto, la página protegida ("Mi cuenta") mandaría a "Ingresar" en vez del inicio.
      recienSalio.poner(true);
      return cerrarSesion(cliente);
    },
    onSuccess: () => {
      navegar('/', { replace: true });
      avisar(esPersonal ? 'Cerraste sesión.' : 'Cerraste sesión. Tu avance quedó guardado en tu cuenta.');
    },
    onError: (e: Error) => {
      recienSalio.poner(false);
      avisar('No se pudo cerrar sesión: ' + e.message);
    }
  });

  return (
    <div className="panel cuenta">
      <span className="eyebrow">{u.cargo ?? 'Estudiante'}</span>
      <h1>Mi cuenta</h1>
      {hecho && <p className="ok">✓ {hecho}</p>}
      {u.debeCambiarClave && !hecho && (
        <p className="aviso-error">
          ⚠️ Esta contraseña te la dio {esPersonal ? 'el Técnico Académico de Kardex' : 'Kardex'}. Cámbiala abajo, en "Cambiar mi contraseña", para
          que solo tú la conozcas.
        </p>
      )}
      <Errores error={datos.error} />

      <dl className="datos">
        <dt>Correo</dt>
        <dd>{u.email}</dd>
        {!esPersonal && (
          <>
            <dt>Documentos marcados</dt>
            <dd>{cuenta.marcados}</dd>
          </>
        )}
        <dt>Cuenta creada</dt>
        <dd>{fechaLarga(u.creado)}</dd>
      </dl>

      <form
        onSubmit={e => {
          e.preventDefault();
          setHecho('');
          const d = formulario(e);
          datos.mutate({ ...d, acepta_contacto: d.acepta_contacto === 'on' });
        }}
      >
        <label htmlFor="nombre">Nombres y apellidos</label>
        <input id="nombre" name="nombre" defaultValue={u.nombre} required maxLength={120} />
        {!esPersonal && (
          <>
            <label htmlFor="ru">Registro universitario</label>
            <input id="ru" name="registro_universitario" defaultValue={u.registroUniversitario} maxLength={40} />
            <label htmlFor="telefono">Celular (para avisarte de tu trámite)</label>
            <input id="telefono" name="telefono" type="tel" inputMode="tel" defaultValue={u.telefono} maxLength={20} placeholder="70012345" />
            <label className="inline">
              <input type="checkbox" name="acepta_contacto" defaultChecked={!!u.telefono} /> Acepto que Kardex me contacte
              por mi trámite (WhatsApp o correo).
            </label>
          </>
        )}
        <button style={{ marginTop: 14 }} disabled={datos.isPending}>
          Guardar cambios
        </button>
      </form>

      <details className="cambiar-clave" open={!!clave.error || u.debeCambiarClave || undefined}>
        <summary>🔑 Cambiar mi contraseña</summary>
        <Errores error={clave.error} />
        <form
          onSubmit={e => {
            e.preventDefault();
            setHecho('');
            const form = e.currentTarget;
            clave.mutate(formulario(e), { onSuccess: () => form.reset() });
          }}
        >
          <label htmlFor="clave_actual">Contraseña actual</label>
          <CampoClave id="clave_actual" name="clave_actual" required autoComplete="current-password" />
          <label htmlFor="password">Contraseña nueva (mínimo 8 caracteres)</label>
          <small className="muted">No uses solo números, una contraseña común ni tu nombre o correo.</small>
          <CampoClave id="password" name="password" required minLength={8} autoComplete="new-password" />
          <label htmlFor="confirmar">Repite la contraseña nueva</label>
          <CampoClave id="confirmar" name="confirmar" required autoComplete="new-password" />
          <button style={{ marginTop: 14 }} disabled={clave.isPending}>
            Cambiar contraseña
          </button>
        </form>
      </details>

      <div className="acciones">
        {esPersonal ? (
          <>
            <Link className="button primary" to="/kardex">
              Ir a Kardex
            </Link>
            {puede('ver_panel') && (
              <Link className="button" to="/panel">
                Seguimiento de estudiantes
              </Link>
            )}
            {puede('guia') && (
              <Link className="button" to="/editor">
                Editar la guía
              </Link>
            )}
          </>
        ) : (
          <Link className="button primary" to="/folders">
            Ir a mis folders
          </Link>
        )}
        <button className="danger" onClick={() => salir.mutate()} disabled={salir.isPending}>
          Cerrar sesión
        </button>
      </div>
    </div>
  );
}
