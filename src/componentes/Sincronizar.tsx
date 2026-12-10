import { useEffect, useRef } from 'react';

import { useCatalogo, useSesion } from '../api/consultas';
import { cambiarCuenta, ponerGuia } from '../estado/almacen';
import { avisar } from '../estado/avisos';

/** No dibuja nada: mantiene el estado del navegador al día con el servidor.
    1) Primero pone la guía que llegó de la base de datos.
    2) Después, cada vez que cambia quién inició sesión, trae (o sube) su avance.
    El orden importa: el avance se valida contra la guía. */
export function Sincronizar() {
  const catalogo = useCatalogo();
  const sesion = useSesion();
  const guiaLista = catalogo.isSuccess || catalogo.isError;
  const cuentaAnterior = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (catalogo.data) ponerGuia(catalogo.data);
  }, [catalogo.data]);

  useEffect(() => {
    if (catalogo.isError) avisar('Sin conexión con el servidor: se usa la guía guardada en este navegador.');
  }, [catalogo.isError]);

  const usuario = sesion.data?.usuario ?? null;
  useEffect(() => {
    if (!guiaLista || !sesion.isSuccess) return;
    const quien = usuario ? 'u' + usuario.id : '';
    if (cuentaAnterior.current === quien) return;
    cuentaAnterior.current = quien;
    cambiarCuenta(usuario).catch((e: Error) => avisar('No se pudo cargar tu avance: ' + e.message));
  }, [guiaLista, sesion.isSuccess, usuario]);

  return null;
}
