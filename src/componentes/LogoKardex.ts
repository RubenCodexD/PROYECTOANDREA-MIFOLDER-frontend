/* Logo de Kardex: el que subió el técnico o, si no hay, el que trae la página. */
import { useCreditos } from '../api/consultas';
import original from '../assets/presentacion/logo-kardex.webp';

export function useLogoKardex() {
  const version = useCreditos().data?.logo;
  return { src: version ? `/api/logo-kardex?v=${version}` : original, propio: !!version };
}
