import { useState, useEffect } from 'react';
import { Sidebar } from './components/Sidebar';
import { Dashboard } from './views/Dashboard';
import { Alunos } from './views/Alunos';
import { Presenca } from './views/Presenca';
import { Loja } from './views/Loja';
import { Financeiro } from './views/Financeiro';
import { TelegramConfig } from './views/TelegramConfig';
import { InstagramConfig } from './views/InstagramConfig';
import { Login } from './views/Login';
import { PublicSite } from './views/PublicSite';
import { checkAndNotifyDuePayments } from './services/telegramService';
import { hasValidToken, clearAuthToken, AUTH_EXPIRED_EVENT, getAuthRole, getMe, type Me } from './db/api';
import { Usuarios } from './views/Usuarios';
import { PERMISSION_INFO } from './data/permissions';
import { MobileApp } from './mobile/MobileApp';
import { isAppMode } from './platform';
import { initNative, pushBackHandler } from './native';

/** Telas de app (abas) no Android/iOS e em /app; página longa no site */
const APP_MODE = isAppMode();

interface ToastState {
  message: string;
  isError: boolean;
  visible: boolean;
}

function App() {
  const [activeTab, setActiveTab] = useState<string>('dashboard');

  // Controle de visualização: 'public' (site institucional aberto) ou 'admin' (painel de controle)
  const [currentView, setCurrentView] = useState<'public' | 'admin'>(() => {
    const hash = window.location.hash.toLowerCase();
    const path = window.location.pathname.toLowerCase();
    if (hash === '#admin' || hash.startsWith('#admin') || path === '/admin' || path.startsWith('/admin')) {
      return 'admin';
    }
    return 'public';
  });

  // Controle de recarregamento reativo
  const [triggerRefresh, setTriggerRefresh] = useState<boolean>(false);

  // Toast notifications
  const [toast, setToast] = useState<ToastState>({
    message: '',
    isError: false,
    visible: false,
  });

  // Estado de Autenticação do Admin
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return hasValidToken();
  });

  // Perfil e permissões do login atual (vem do servidor)
  const [me, setMe] = useState<Me | null>(null);
  const [meError, setMeError] = useState(false);
  const permissions: string[] = me?.permissions ?? [];

  useEffect(() => {
    if (!isAuthenticated) {
      setMe(null);
      return;
    }
    let alive = true;
    setMeError(false);
    getMe()
      .then((data) => alive && setMe(data))
      .catch(() => alive && setMeError(true));
    return () => {
      alive = false;
    };
  }, [isAuthenticated]);

  // Se a aba atual não é liberada para o perfil, vai para a primeira permitida
  useEffect(() => {
    if (!me) return;
    if (!me.permissions.includes(activeTab as Me['permissions'][number])) {
      const first = PERMISSION_INFO.find((p) => me.permissions.includes(p.id));
      if (first) setActiveTab(first.id);
    }
  }, [me, activeTab]);

  const homeTab = PERMISSION_INFO.find((p) => permissions.includes(p.id))?.id ?? 'dashboard';

  // Sincroniza a navegação com hash / popstate do navegador
  useEffect(() => {
    const syncViewWithUrl = () => {
      const hash = window.location.hash.toLowerCase();
      const path = window.location.pathname.toLowerCase();
      if (hash === '#admin' || hash.startsWith('#admin') || path === '/admin' || path.startsWith('/admin')) {
        setCurrentView('admin');
      } else {
        setCurrentView('public');
      }
    };

    window.addEventListener('hashchange', syncViewWithUrl);
    window.addEventListener('popstate', syncViewWithUrl);
    return () => {
      window.removeEventListener('hashchange', syncViewWithUrl);
      window.removeEventListener('popstate', syncViewWithUrl);
    };
  }, []);

  const handleOpenAdmin = () => {
    setCurrentView('admin');
    if (window.location.hash !== '#admin') {
      window.location.hash = 'admin';
    }
  };

  const handleBackToPublic = () => {
    setCurrentView('public');
    if (window.location.hash === '#admin' || window.location.hash.startsWith('#admin')) {
      window.history.pushState(null, '', window.location.pathname);
    }
  };

  const handleLogin = () => {
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    clearAuthToken();
  };

  // Se o servidor recusar o token (expirado/inválido), volta para o login
  useEffect(() => {
    const onExpired = () => setIsAuthenticated(false);
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
  }, []);

  // App nativo: barra de status, splash, links externos e botão voltar
  useEffect(() => {
    void initNative();
  }, []);

  // Botão voltar (Android) dentro do painel: volta ao Painel Inicial e depois sai do painel
  useEffect(() => {
    if (currentView !== 'admin') return;
    return pushBackHandler(() => {
      if (isAuthenticated && activeTab !== homeTab) {
        setActiveTab(homeTab);
        return true;
      }
      handleBackToPublic();
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentView, activeTab, isAuthenticated, homeTab]);

  // Verifica cobranças do dia e envia via Telegram automaticamente (apenas quando logado no Admin)
  useEffect(() => {
    if (isAuthenticated && currentView === 'admin' && me?.permissions.includes('telegram')) {
      checkAndNotifyDuePayments().then((result) => {
        if (result.success && result.count > 0) {
          showToast(`📨 Telegram: ${result.count} cobrança(s) enviada(s) automaticamente!`);
        }
      });
    }
  }, [isAuthenticated, currentView, me]);

  const handleRefresh = () => {
    setTriggerRefresh((prev) => !prev);
  };

  const showToast = (message: string, isError = false) => {
    setToast({
      message,
      isError,
      visible: true,
    });
  };

  // Esconde o toast após 3.5 segundos
  useEffect(() => {
    if (toast.visible) {
      const timer = setTimeout(() => {
        setToast((prev) => ({ ...prev, visible: false }));
      }, 3500);
      return () => clearTimeout(timer);
    }
  }, [toast.visible]);

  // Renderizador condicional de abas internas do Admin
  const renderActiveView = () => {
    if (!me) {
      return meError ? (
        <div className="glass-card" style={{ textAlign: 'center' }}>
          <p>Não foi possível carregar o seu perfil de acesso.</p>
          <button className="btn btn-primary" style={{ marginTop: 12 }} onClick={() => window.location.reload()}>
            Tentar de novo
          </button>
        </div>
      ) : (
        <p className="no-data">Carregando…</p>
      );
    }
    if (!permissions.includes(activeTab)) {
      return (
        <div className="glass-card" style={{ textAlign: 'center' }}>
          <p>Seu perfil não tem acesso a nenhuma área do painel. Fale com o Master do CT.</p>
        </div>
      );
    }
    switch (activeTab) {
      case 'usuarios':
        return <Usuarios showToast={showToast} me={me} />;
      case 'alunos':
        return (
          <Alunos
            showToast={showToast}
            triggerRefresh={triggerRefresh}
            onRefresh={handleRefresh}
          />
        );
      case 'presenca':
        return (
          <Presenca
            showToast={showToast}
            triggerRefresh={triggerRefresh}
            onRefresh={handleRefresh}
          />
        );
      case 'loja':
        return (
          <Loja
            showToast={showToast}
            triggerRefresh={triggerRefresh}
            onRefresh={handleRefresh}
          />
        );
      case 'financeiro':
        return (
          <Financeiro
            showToast={showToast}
            triggerRefresh={triggerRefresh}
            onRefresh={handleRefresh}
          />
        );
      case 'instagram':
        return <InstagramConfig showToast={showToast} />;
      case 'telegram':
        return (
          <TelegramConfig
            showToast={showToast}
          />
        );
      case 'dashboard':
      default:
        return (
          <Dashboard
            showToast={showToast}
            triggerRefresh={triggerRefresh}
            onRefresh={handleRefresh}
            permissions={permissions}
          />
        );
    }
  };

  // 1. TELA PÚBLICA (CT Koringa Fight Team)
  if (currentView === 'public') {
    return APP_MODE ? (
      <MobileApp isAuthenticated={isAuthenticated} onOpenAdmin={handleOpenAdmin} />
    ) : (
      <PublicSite onOpenAdmin={handleOpenAdmin} />
    );
  }

  // 2. TELA DE LOGIN DO ADMIN (se não estiver autenticado)
  if (!isAuthenticated) {
    return (
      <>
        <Login
          onLogin={handleLogin}
          showToast={showToast}
          onBackToPublic={handleBackToPublic}
        />
        {toast.visible && (
          <div className={`toast ${toast.isError ? 'toast-error' : ''}`} style={{ zIndex: 100000 }}>
            <div className="toast-content">
              {!toast.isError ? (
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--accent-neon)' }}>
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--accent-danger)' }}>
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              )}
              <span style={{ marginLeft: '10px', fontWeight: 500 }}>{toast.message}</span>
            </div>
          </div>
        )}
      </>
    );
  }

  // 3. PAINEL ADMIN (quando autenticado)
  return (
    <div className="app-container">
      {/* Elementos visuais de fundo - Esferas brilhantes */}
      <div className="glow-orb orb-1"></div>
      <div className="glow-orb orb-2"></div>

      {/* Menu Lateral de Navegação (inclui topbar mobile e drawer) */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onLogout={handleLogout}
        onBackToPublic={handleBackToPublic}
        permissions={permissions}
        userLabel={me ? { nome: me.nome, perfil: me.roleName } : undefined}
      />

      {/* Conteúdo Principal */}
      <main className="main-content" style={{ maxWidth: '100%' }}>
        {getAuthRole() === 'demo' && (
          <div className="demo-banner" role="status">
            🧪 Modo demonstração — todos os alunos e valores são fictícios.
          </div>
        )}
        {renderActiveView()}
      </main>

      {/* Toast Notification Neon Pop-up */}
      {toast.visible && (
        <div className={`toast ${toast.isError ? 'toast-error' : ''}`}>
          <div className="toast-content">
            {!toast.isError ? (
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--accent-neon)' }}>
                <polyline points="20 6 9 17 4 12" />
              </svg>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--accent-danger)' }}>
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            )}
            <span style={{ marginLeft: '10px', fontWeight: 500 }}>{toast.message}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
