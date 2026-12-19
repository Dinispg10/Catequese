import { useEffect, useState } from 'react';

const consulta = '(max-width: 767px)';

/** Ecrã de telemóvel: a app mostra a versão simplificada (presenças, alunos, WhatsApp). */
export function useIsMobile() {
  const [mobile, setMobile] = useState(() => window.matchMedia(consulta).matches);
  useEffect(() => {
    const media = window.matchMedia(consulta);
    const mudou = () => setMobile(media.matches);
    media.addEventListener('change', mudou);
    return () => media.removeEventListener('change', mudou);
  }, []);
  return mobile;
}
