/* Aviso en todas las páginas para el estudiante cuyo folder ya volvió a Kardex y puede recogerlo. */
import { Link } from 'react-router';

import { useMiTramite, useUsuario } from '../api/consultas';
import './seguir.css';

export function AvisoRecoger() {
  const { usuario, esPersonal } = useUsuario();
  const { data } = useMiTramite(!!usuario && !esPersonal);
  const listos = data?.recepciones.filter(r => r.etapa === 'listo') ?? [];
  if (!listos.length) return null;
  return (
    <div className="aviso-recoger no-print" role="status">
      📬 Tu folder ya volvió a Kardex ({listos.map(r => r.tipoNombre).join(', ')}). Pasa a recogerlo para tu siguiente
      trámite. <Link to="/folders">Ver mi trámite</Link>
    </div>
  );
}
