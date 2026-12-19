import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useAnoAtivo, useSincronizarAno } from '../lib/anoAtivo';

const icons = {
  presencas: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 11l3 3L22 4" />
      <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
    </svg>
  ),
  alunos: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  ),
  whatsapp: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
    </svg>
  ),
  sair: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  )
};

/**
 * A app no telemóvel: só o que se usa fora do computador. Uma barra fixa em baixo
 * (ao alcance do polegar) em vez de um menu escondido, porque são só três destinos.
 */
export default function MobileShell() {
  const { signOut } = useAuth();
  const { anoAtivo, error: erroAno } = useAnoAtivo();
  useSincronizarAno();

  const sair = () => {
    if (window.confirm('Terminar sessão neste telemóvel?')) signOut();
  };

  return (
    <div className="m-shell">
      <header className="m-topo">
        <div className="m-marca">
          <span className="m-marca-icone">
            <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16">
              <path d="M11 2h2v5h5v2h-5v13h-2v-13h-5v-2h5z" />
            </svg>
          </span>
          <span>Catequese</span>
          {anoAtivo !== undefined && <span className="m-ano">{anoAtivo}</span>}
        </div>
        <button type="button" className="m-icone-btn" onClick={sair} aria-label="Terminar sessão">
          {icons.sair}
        </button>
      </header>

      <main className="m-conteudo">
        {erroAno && (
          <div className="alert" style={{ marginBottom: 12 }}>
            Não foi possível ler o ano ativo. ({erroAno.message})
          </div>
        )}
        <Outlet />
      </main>

      <nav className="m-tabs">
        <NavLink to="/presencas" className={({ isActive }) => `m-tab${isActive ? ' m-tab--ativa' : ''}`}>
          {icons.presencas}
          <span>Presenças</span>
        </NavLink>
        <NavLink to="/alunos" className={({ isActive }) => `m-tab${isActive ? ' m-tab--ativa' : ''}`}>
          {icons.alunos}
          <span>Alunos</span>
        </NavLink>
        <NavLink to="/convites" className={({ isActive }) => `m-tab${isActive ? ' m-tab--ativa' : ''}`}>
          {icons.whatsapp}
          <span>WhatsApp</span>
        </NavLink>
      </nav>
    </div>
  );
}
