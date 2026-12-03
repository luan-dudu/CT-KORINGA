import React, { useEffect, useState } from 'react';
import { getInstagramAdminStatus, instagramAction, type InstagramAdminStatus } from '../db/api';

interface InstagramConfigProps {
  showToast: (message: string, isError?: boolean) => void;
}

const SOURCE_LABEL: Record<InstagramAdminStatus['source'], { text: string; cls: string }> = {
  api: { text: 'Sincronizado automaticamente', cls: 'badge-active' },
  manual: { text: 'Reels definidos manualmente', cls: 'badge-pending' },
  default: { text: 'Conteúdo padrão (fixo)', cls: 'badge-inactive' },
};

export const InstagramConfig: React.FC<InstagramConfigProps> = ({ showToast }) => {
  const [status, setStatus] = useState<InstagramAdminStatus | null>(null);
  const [token, setToken] = useState('');
  const [reelLinks, setReelLinks] = useState<{ link: string; title: string }[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  const load = async () => {
    try {
      const s = await getInstagramAdminStatus();
      setStatus(s);
      setReelLinks(s.reels.map((r) => ({ link: r.permalink, title: r.title })));
    } catch {
      showToast('Erro ao carregar status do Instagram.', true);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const run = async (key: string, fn: () => Promise<{ success: boolean; message: string }>) => {
    setBusy(key);
    try {
      const res = await fn();
      showToast(res.message, !res.success);
      if (res.success) await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro inesperado.', true);
    } finally {
      setBusy(null);
    }
  };

  const updateReel = (i: number, field: 'link' | 'title', value: string) =>
    setReelLinks((prev) => prev.map((r, idx) => (idx === i ? { ...r, [field]: value } : r)));

  const label = status ? SOURCE_LABEL[status.source] ?? SOURCE_LABEL.default : null;

  return (
    <div>
      <div className="view-header">
        <div>
          <h1>Instagram do Site</h1>
          <p className="section-subtitle">Fotos da galeria e Reels exibidos na página pública</p>
        </div>
        {label && <span className={`badge ${label.cls}`}>{label.text}</span>}
      </div>

      {status?.lastError && (
        <div className="glass-card" style={{ borderColor: 'var(--accent-danger)', marginBottom: 20 }}>
          <strong>Última sincronização falhou:</strong> {status.lastError}
          <p className="section-subtitle" style={{ marginTop: 6 }}>
            Se o token expirou ou foi revogado, gere um novo e conecte novamente abaixo.
          </p>
        </div>
      )}

      <div className="layout-split">
        {/* Conexão automática */}
        <div className="glass-card">
          <h2 style={{ marginBottom: 6 }}>Sincronização automática</h2>
          <p className="section-subtitle" style={{ marginBottom: 16 }}>
            Com o token da API oficial do Instagram, o site puxa as últimas fotos e Reels sozinho a cada 6 horas e
            renova o token automaticamente.
          </p>

          {status?.hasToken ? (
            <>
              <p style={{ marginBottom: 16 }}>
                ✅ Instagram conectado.
                {status.lastUpdated && (
                  <> Última atualização: {new Date(status.lastUpdated).toLocaleString('pt-BR')}</>
                )}
              </p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button className="btn btn-primary" disabled={busy !== null} onClick={() => run('sync', () => instagramAction('sync'))}>
                  {busy === 'sync' ? 'Sincronizando...' : '↻ Sincronizar agora'}
                </button>
                <button
                  className="btn btn-danger"
                  disabled={busy !== null}
                  onClick={() => {
                    if (window.confirm('Desconectar o Instagram? O site manterá as últimas publicações salvas.')) {
                      void run('remove', () => instagramAction('removeToken'));
                    }
                  }}
                >
                  Desconectar
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="form-group">
                <label htmlFor="ig-token">Token de acesso (Instagram API)</label>
                <input
                  id="ig-token"
                  className="form-control"
                  type="password"
                  placeholder="IGAA..."
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  autoComplete="off"
                />
              </div>
              <button
                className="btn btn-primary"
                disabled={busy !== null || token.trim().length < 20}
                onClick={() => run('token', () => instagramAction('setToken', { token }))}
              >
                {busy === 'token' ? 'Validando...' : 'Conectar Instagram'}
              </button>
              <details style={{ marginTop: 18 }}>
                <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Como gerar o token?</summary>
                <ol style={{ marginTop: 10, paddingLeft: 20, lineHeight: 1.7 }}>
                  <li>A conta @ctkoringafightteam precisa ser <strong>Profissional</strong> (Criador ou Empresa).</li>
                  <li>
                    Acesse <a href="https://developers.facebook.com/apps" target="_blank" rel="noopener noreferrer">developers.facebook.com/apps</a> e
                    crie um app do tipo <strong>Empresa</strong>.
                  </li>
                  <li>Adicione o produto <strong>Instagram</strong> → “API com login do Instagram”.</li>
                  <li>Em “Gerar tokens de acesso”, adicione a conta do CT e clique em <strong>Gerar token</strong>.</li>
                  <li>Copie o token (começa com <code>IGAA</code>) e cole acima.</li>
                </ol>
              </details>
            </>
          )}
        </div>

        {/* Reels manuais */}
        <div className="glass-card">
          <h2 style={{ marginBottom: 6 }}>Reels em destaque</h2>
          <p className="section-subtitle" style={{ marginBottom: 16 }}>
            Cole o link de até 3 Reels para aparecerem na seção “No Ritmo da Luta”.
            {status?.hasToken && ' Com o Instagram conectado, eles são substituídos pelos mais recentes na próxima sincronização.'}
          </p>
          {reelLinks.map((r, i) => (
            <div key={i} className="form-group" style={{ display: 'grid', gap: 6 }}>
              <label>Reel {i + 1}</label>
              <input
                className="form-control"
                placeholder="https://www.instagram.com/reel/..."
                value={r.link}
                onChange={(e) => updateReel(i, 'link', e.target.value)}
              />
              <input
                className="form-control"
                placeholder="Título (opcional)"
                value={r.title}
                onChange={(e) => updateReel(i, 'title', e.target.value)}
              />
            </div>
          ))}
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {reelLinks.length < 3 && (
              <button className="btn btn-secondary" onClick={() => setReelLinks((p) => [...p, { link: '', title: '' }])}>
                + Adicionar Reel
              </button>
            )}
            <button
              className="btn btn-primary"
              disabled={busy !== null}
              onClick={() => run('reels', () => instagramAction('saveReels', { reels: reelLinks.filter((r) => r.link.trim()) }))}
            >
              {busy === 'reels' ? 'Salvando...' : 'Salvar Reels'}
            </button>
          </div>
        </div>
      </div>

      {status && status.posts.length > 0 && (
        <div className="glass-card" style={{ marginTop: 20 }}>
          <h2 style={{ marginBottom: 12 }}>Fotos exibidas na galeria</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: 10 }}>
            {status.posts.map((p) => (
              <a key={p.id} href={p.permalink} target="_blank" rel="noopener noreferrer" title={p.caption}>
                <img src={p.imageUrl} alt={p.caption} style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 10 }} loading="lazy" />
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
