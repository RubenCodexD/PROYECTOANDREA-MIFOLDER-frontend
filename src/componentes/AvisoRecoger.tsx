/* Avisos en todas las páginas para el estudiante: su folder ya volvió a Kardex o tiene un mensaje sin leer. */
import { Link, useLocation } from 'react-router';

import { useMiTramite, useUsuario } from '../api/consultas';
import './seguir.css';

export function AvisoRecoger() {
  const { usuario, esPersonal } = useUsuario();
  const { data } = useMiTramite(!!usuario && !esPersonal);
  const listos = data?.recepciones.filter(r => r.etapa === 'listo') ?? [];
  const sinLeer = data?.comunicados?.filter(c => !c.leido).length ?? 0;
  const { pathname } = useLocation();
  if (!listos.length)
    // En Mis folders el mensaje ya está a la vista.
    return sinLeer && pathname !== '/folders' ? (
      <div className="aviso-recoger no-print" role="status">
        📨 {sinLeer === 1 ? 'Kardex te dejó un mensaje' : `Kardex te dejó ${sinLeer} mensajes`}. <Link to="/folders">Leer</Link>
      </div>
    ) : null;
  return (
    <div className="aviso-recoger no-print" role="status">
      📬 Tu folder ya volvió a Kardex ({listos.map(r => r.tipoNombre).join(', ')}). Pasa a recogerlo para tu siguiente
      trámite. <Link to="/folders">Ver mi trámite</Link>
    </div>
  );
}
