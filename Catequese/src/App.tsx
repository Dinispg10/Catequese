import { Navigate, Route, Routes } from 'react-router-dom';
import Login from './pages/Login';
import Alunos from './pages/Alunos';
import Definicoes from './pages/Definicoes';
import Presencas from './pages/Presencas';
import Listagens from './pages/Listagens';
import AnosAnteriores from './pages/AnosAnteriores';
import Convites from './pages/Convites';
import PresencasMobile from './pages/mobile/PresencasMobile';
import AlunosMobile from './pages/mobile/AlunosMobile';
import AppShell from './components/AppShell';
import MobileShell from './components/MobileShell';
import { useAuth } from './lib/auth';
import { useIsMobile } from './lib/useIsMobile';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { session, loading } = useAuth();
  if (loading) {
    return <div className="page">A carregar...</div>;
  }
  if (!session) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  // No telemóvel só há presenças, consulta de alunos e WhatsApp; o resto é no computador.
  const mobile = useIsMobile();
  const soComputador = (pagina: React.ReactNode) => (mobile ? <Navigate to="/presencas" replace /> : pagina);

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            {mobile ? <MobileShell /> : <AppShell />}
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to={mobile ? '/presencas' : '/alunos'} replace />} />
        <Route path="alunos" element={mobile ? <AlunosMobile /> : <Alunos />} />
        <Route path="presencas" element={mobile ? <PresencasMobile /> : <Presencas />} />
        <Route path="convites" element={<Convites />} />
        <Route path="definicoes" element={soComputador(<Definicoes />)} />
        <Route path="listagens" element={soComputador(<Listagens />)} />
        <Route path="anos-anteriores" element={soComputador(<AnosAnteriores />)} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
