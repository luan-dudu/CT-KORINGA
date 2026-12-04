import React, { useEffect, useRef, useState } from 'react';
import './MobileApp.css';
import {
  MODALIDADES_DATA,
  AUDIENCE_TAGS,
  FALLBACK_POSTS,
  FALLBACK_REELS,
  WHATSAPP_URL,
  whatsappWithText,
  INSTAGRAM_URL,
  INSTAGRAM_REELS_URL,
  ADDRESS_LINE_1,
  ADDRESS_LINE_2,
  MAPS_URL,
  MAPS_EMBED_URL,
  type Modality,
} from '../data/ctContent';
import { getInstagramFeed, type InstagramFeedResponse } from '../services/instagramService';
import { LegalModal, type LegalDoc } from '../views/LegalModal';
import { pushBackHandler } from '../native';

type Tab = 'inicio' | 'modalidades' | 'galeria' | 'contato' | 'conta';

interface MobileAppProps {
  isAuthenticated: boolean;
  onOpenAdmin: () => void;
}

const TAB_KEY = 'koringa_app_tab';
const APP_VERSION = '1.0.0';

// ---------------------------------------------------------------------------
// Ícones
// ---------------------------------------------------------------------------
const Icon = {
  home: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5" />
    </svg>
  ),
  glove: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7 4h6a5 5 0 0 1 5 5v2a4 4 0 0 1-4 4h-3v3a2 2 0 0 1-2 2H8a3 3 0 0 1-3-3V6a2 2 0 0 1 2-2Z" />
      <path d="M5 11h6" />
    </svg>
  ),
  gallery: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="4" />
      <circle cx="9" cy="9" r="2" />
      <path d="m21 15-4.5-4.5L7 20" />
    </svg>
  ),
  pin: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </svg>
  ),
  lock: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="4" y="10" width="16" height="11" rx="2.5" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </svg>
  ),
  back: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="m15 18-6-6 6-6" />
    </svg>
  ),
  chevron: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="m9 18 6-6-6-6" />
    </svg>
  ),
  whatsapp: (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm5.8 14.06c-.25.69-1.44 1.33-1.98 1.38-.53.05-1.02.24-3.44-.72-2.9-1.14-4.73-4.1-4.87-4.29-.14-.19-1.16-1.54-1.16-2.94 0-1.4.73-2.09.99-2.37.26-.29.57-.36.76-.36l.55.01c.17 0 .41-.07.64.49.24.58.81 2 .88 2.15.07.14.12.31.02.5-.09.19-.14.31-.28.48l-.42.49c-.14.14-.28.29-.12.57.16.29.71 1.17 1.52 1.89 1.04.93 1.92 1.22 2.2 1.36.28.14.44.12.6-.07.17-.19.7-.81.88-1.09.19-.29.38-.24.64-.14.26.09 1.66.78 1.94.93.29.14.48.21.55.33.07.12.07.69-.18 1.38Z" />
    </svg>
  ),
  instagram: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
    </svg>
  ),
  close: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  ),
};

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: 'inicio', label: 'Início', icon: Icon.home },
  { id: 'modalidades', label: 'Modalidades', icon: Icon.glove },
  { id: 'galeria', label: 'Galeria', icon: Icon.gallery },
  { id: 'contato', label: 'Contato', icon: Icon.pin },
  { id: 'conta', label: 'Área do CT', icon: Icon.lock },
];

const TAB_TITLES: Record<Tab, string> = {
  inicio: 'CT Koringa',
  modalidades: 'Modalidades',
  galeria: 'Galeria',
  contato: 'Contato',
  conta: 'Área do CT',
};

const ROTATING_WORDS = ['Campeões', 'Disciplina', 'Guerreiros', 'Vitórias'];

const WhatsButton: React.FC<{ href: string; children: React.ReactNode; className?: string }> = ({ href, children, className = '' }) => (
  <a className={`m-btn m-btn-neon ${className}`} href={href} target="_blank" rel="noopener noreferrer">
    <span className="m-btn-icon">{Icon.whatsapp}</span>
    <span>{children}</span>
  </a>
);

// ---------------------------------------------------------------------------
// Telas
// ---------------------------------------------------------------------------
const InicioScreen: React.FC<{ goTo: (t: Tab) => void; openModality: (m: Modality) => void }> = ({ goTo, openModality }) => {
  const [wordIndex, setWordIndex] = useState(0);
  const [tagId, setTagId] = useState(AUDIENCE_TAGS[0].id);
  const tag = AUDIENCE_TAGS.find((t) => t.id === tagId) ?? AUDIENCE_TAGS[0];
  const personal = MODALIDADES_DATA.find((m) => m.id === 'personal')!;

  useEffect(() => {
    const t = setInterval(() => setWordIndex((i) => (i + 1) % ROTATING_WORDS.length), 2400);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="m-stack">
      <section className="m-hero">
        <img className="m-hero-logo" src="/assets/img/logo-150.jpg" alt="CT Koringa Fight Team" />
        <span className="m-live-pill">
          <span className="m-live-dot" /> Turmas abertas • Pouso Alegre, MG
        </span>
        <h1>
          Forjando <span className="m-grad" key={wordIndex}>{ROTATING_WORDS[wordIndex]}</span>
        </h1>
        <p>Boxe • Muay Thai • Jiu-Jitsu • MMA • Personal de luta</p>
        <WhatsButton href={whatsappWithText('Olá! Quero agendar uma aula experimental no CT Koringa!')} className="m-btn-block">
          Agendar aula experimental
        </WhatsButton>
      </section>

      <section className="m-quick-grid">
        <button type="button" className="m-quick" onClick={() => goTo('modalidades')}>
          <span>🥊</span>
          <strong>Modalidades</strong>
          <small>5 opções de treino</small>
        </button>
        <button type="button" className="m-quick" onClick={() => openModality(personal)}>
          <span>⭐</span>
          <strong>Personal 1x1</strong>
          <small>Com o Mestre</small>
        </button>
        <button type="button" className="m-quick" onClick={() => goTo('galeria')}>
          <span>📸</span>
          <strong>Galeria</strong>
          <small>Fotos e vídeos</small>
        </button>
        <button type="button" className="m-quick" onClick={() => goTo('contato')}>
          <span>📍</span>
          <strong>Como chegar</strong>
          <small>Endereço e horários</small>
        </button>
      </section>

      <section className="m-card">
        <h2 className="m-card-title">Para quem é?</h2>
        <div className="m-chips">
          {AUDIENCE_TAGS.map((t) => (
            <button key={t.id} type="button" className={`m-chip ${t.id === tagId ? 'active' : ''}`} onClick={() => setTagId(t.id)}>
              {t.emoji} {t.label}
            </button>
          ))}
        </div>
        <p className="m-muted">
          <strong>Turma {tag.label}:</strong> {tag.desc}
        </p>
      </section>

      <section className="m-card m-mestre">
        <img src="/assets/img/mestre.jpg" alt="Mestre Koringa" loading="lazy" />
        <div className="m-mestre-body">
          <span className="m-badge">Quem comanda o tatame</span>
          <h2>Mestre Koringa</h2>
          <p className="m-muted">
            É ele quem conduz todas as aulas — do primeiro treino do iniciante ao plano de luta de quem sobe ao ringue.
          </p>
          <ul className="m-checklist">
            <li>Aulas conduzidas diretamente pelo mestre</li>
            <li>Correção individual dentro das aulas coletivas</li>
            <li>Ambiente respeitoso e familiar</li>
          </ul>
          <WhatsButton href={WHATSAPP_URL}>Falar com o Mestre</WhatsButton>
        </div>
      </section>

      <section className="m-card">
        <h2 className="m-card-title">Como começar</h2>
        <ol className="m-steps">
          <li>
            <strong>Chame no WhatsApp</strong>
            <span>Conte a modalidade e os melhores horários.</span>
          </li>
          <li>
            <strong>Faça a aula experimental</strong>
            <span>Roupa confortável e água — o resto a gente empresta.</span>
          </li>
          <li>
            <strong>Evolua no seu ritmo</strong>
            <span>Escolha o plano e faça parte da família Koringa.</span>
          </li>
        </ol>
      </section>

      <section className="m-card m-event">
        <img src="/assets/img/post-06.jpg" alt="Evento de luta do CT Koringa" loading="lazy" />
        <div>
          <span className="m-badge m-badge-neon">Time em ação</span>
          <h2>Competições e eventos</h2>
          <p className="m-muted">
            Preparação, corner com o mestre e torcida unida — presença constante em eventos como o SGP Fight Night.
          </p>
          <a className="m-btn m-btn-ghost" href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">
            <span className="m-btn-icon">{Icon.instagram}</span>
            <span>Próximos eventos</span>
          </a>
        </div>
      </section>
    </div>
  );
};

const ModalidadesScreen: React.FC<{ openModality: (m: Modality) => void }> = ({ openModality }) => (
  <div className="m-stack">
    <p className="m-intro">Do iniciante ao competidor. Toque numa modalidade para ver a ficha completa.</p>
    {MODALIDADES_DATA.map((m) => (
      <button key={m.id} type="button" className="m-mod-card" style={{ '--mod': m.color } as React.CSSProperties} onClick={() => openModality(m)}>
        <span className="m-mod-icon">{m.iconSvg}</span>
        <span className="m-mod-body">
          <span className="m-mod-badge">{m.badge}</span>
          <strong>{m.name}</strong>
          <span className="m-mod-tagline">{m.tagline}</span>
          <span className="m-mod-stats">
            ⚡ {m.stats.velocidade}% agilidade • 🔥 {m.stats.cardio}
          </span>
        </span>
        <span className="m-chevron">{Icon.chevron}</span>
      </button>
    ))}
  </div>
);

const ModalityDetail: React.FC<{ mod: Modality; onBack: () => void }> = ({ mod, onBack }) => {
  const gauges: [string, number][] = [
    ['🎯 Técnica & Precisão', mod.stats.tecnica],
    ['⚡ Velocidade & Reflexos', mod.stats.velocidade],
    ['🛡️ Defesa Pessoal & Foco', mod.stats.defesaPessoal],
  ];
  return (
    <div className="m-sheet" style={{ '--mod': mod.color } as React.CSSProperties} role="dialog" aria-label={mod.name}>
      <header className="m-topbar">
        <button type="button" className="m-icon-btn" onClick={onBack} aria-label="Voltar">
          {Icon.back}
        </button>
        <span className="m-topbar-title">{mod.name}</span>
        <span className="m-icon-btn-spacer" />
      </header>
      <div className="m-content">
        <div className="m-stack">
          <section className="m-detail-hero">
            <span className="m-mod-icon m-mod-icon-lg">{mod.iconSvg}</span>
            <span className="m-mod-badge">{mod.badge}</span>
            <h1>{mod.title}</h1>
            <p className="m-detail-tagline">“{mod.tagline}”</p>
          </section>

          <p className="m-text">{mod.desc}</p>

          <section className="m-card">
            <h2 className="m-card-title">👥 Indicado para</h2>
            <p className="m-muted">{mod.indicadoPara}</p>
          </section>

          <section className="m-card">
            <h2 className="m-card-title">🎒 Equipamentos</h2>
            <div className="m-chips">
              {mod.equipamentos.map((e) => (
                <span key={e} className="m-chip static">{e}</span>
              ))}
            </div>
          </section>

          <section className="m-card">
            <h2 className="m-card-title">📊 Ficha de desempenho</h2>
            {gauges.map(([label, val]) => (
              <div key={label} className="m-gauge">
                <div className="m-gauge-head">
                  <span>{label}</span>
                  <b>{val}%</b>
                </div>
                <div className="m-gauge-bar">
                  <div style={{ width: `${val}%` }} />
                </div>
              </div>
            ))}
            <div className="m-cardio">
              <span>🔥 Gasto calórico médio</span>
              <b>{mod.stats.cardio}</b>
            </div>
          </section>

          <section className="m-card">
            <h2 className="m-card-title">🥋 Fundamentos trabalhados</h2>
            <div className="m-chips">
              {mod.arsenal.map((a) => (
                <span key={a} className="m-chip static">✓ {a}</span>
              ))}
            </div>
          </section>
        </div>
      </div>
      <footer className="m-sticky-cta">
        <WhatsButton href={whatsappWithText(mod.whatsMsg)} className="m-btn-block">
          Agendar aula de {mod.name}
        </WhatsButton>
      </footer>
    </div>
  );
};

const GaleriaScreen: React.FC<{ feed: InstagramFeedResponse | null; openPhoto: (i: number) => void }> = ({ feed, openPhoto }) => {
  const [segment, setSegment] = useState<'fotos' | 'videos'>('fotos');
  const posts = feed?.posts?.length ? feed.posts : FALLBACK_POSTS;
  const reels = feed?.reels?.length ? feed.reels : FALLBACK_REELS;

  return (
    <div className="m-stack">
      <div className="m-segment" role="tablist">
        <button type="button" role="tab" aria-selected={segment === 'fotos'} className={segment === 'fotos' ? 'active' : ''} onClick={() => setSegment('fotos')}>
          Fotos
        </button>
        <button type="button" role="tab" aria-selected={segment === 'videos'} className={segment === 'videos' ? 'active' : ''} onClick={() => setSegment('videos')}>
          Vídeos
        </button>
      </div>

      {segment === 'fotos' ? (
        <div className="m-photo-grid">
          {posts.map((p, i) => (
            <button key={p.id || i} type="button" className="m-photo" onClick={() => openPhoto(i)} aria-label={p.caption || 'Abrir foto'}>
              <img src={p.imageUrl} alt={p.caption} loading="lazy" />
              {p.type === 'carousel' && <span className="m-photo-tag">▣</span>}
            </button>
          ))}
        </div>
      ) : (
        <div className="m-stack">
          {reels.map((r) => (
            <div key={r.id} className="m-reel">
              <iframe
                src={r.embedUrl || `https://www.instagram.com/reel/${r.id}/embed/`}
                title={r.title || 'Reel do CT Koringa'}
                loading="lazy"
                allowFullScreen
                scrolling="no"
              />
              <div className="m-reel-foot">
                <span>{r.title || 'Reel oficial'}</span>
                <a href={r.permalink} target="_blank" rel="noopener noreferrer">Abrir ↗</a>
              </div>
            </div>
          ))}
          <a className="m-btn m-btn-ghost m-btn-block" href={INSTAGRAM_REELS_URL} target="_blank" rel="noopener noreferrer">
            <span className="m-btn-icon">{Icon.instagram}</span>
            <span>Ver todos os Reels</span>
          </a>
        </div>
      )}

      <a className="m-btn m-btn-ghost m-btn-block" href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">
        <span className="m-btn-icon">{Icon.instagram}</span>
        <span>Seguir @ctkoringafightteam</span>
      </a>
    </div>
  );
};

const PhotoViewer: React.FC<{ feed: InstagramFeedResponse | null; index: number; setIndex: (i: number | null) => void }> = ({ feed, index, setIndex }) => {
  const posts = feed?.posts?.length ? feed.posts : FALLBACK_POSTS;
  const post = posts[index];
  const touchX = useRef<number | null>(null);
  const go = (d: number) => setIndex((index + d + posts.length) % posts.length);
  if (!post) return null;
  return (
    <div
      className="m-viewer"
      role="dialog"
      aria-label="Foto"
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        touchX.current = null;
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
      }}
    >
      <header className="m-viewer-top">
        <span>{index + 1} / {posts.length}</span>
        <button type="button" className="m-icon-btn" onClick={() => setIndex(null)} aria-label="Fechar">
          {Icon.close}
        </button>
      </header>
      <div className="m-viewer-img">
        <img src={post.imageUrl} alt={post.caption} />
        {posts.length > 1 && (
          <>
            <button type="button" className="m-viewer-nav prev" onClick={() => go(-1)} aria-label="Anterior">‹</button>
            <button type="button" className="m-viewer-nav next" onClick={() => go(1)} aria-label="Próxima">›</button>
          </>
        )}
      </div>
      <footer className="m-viewer-foot">
        {post.caption && <p>{post.caption.length > 220 ? `${post.caption.slice(0, 220)}…` : post.caption}</p>}
        <a className="m-btn m-btn-ghost m-btn-block" href={post.permalink} target="_blank" rel="noopener noreferrer">
          <span className="m-btn-icon">{Icon.instagram}</span>
          <span>Ver no Instagram</span>
        </a>
      </footer>
    </div>
  );
};

const ContatoScreen: React.FC<{ openLegal: (d: LegalDoc) => void }> = ({ openLegal }) => (
  <div className="m-stack">
    <section className="m-card">
      <h2 className="m-card-title">📍 Endereço</h2>
      <p className="m-text">
        {ADDRESS_LINE_1}
        <br />
        {ADDRESS_LINE_2}
      </p>
      <div className="m-map">
        <iframe title="Mapa do CT Koringa" src={MAPS_EMBED_URL} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
      </div>
      <a className="m-btn m-btn-ghost m-btn-block" href={MAPS_URL} target="_blank" rel="noopener noreferrer">
        <span className="m-btn-icon">{Icon.pin}</span>
        <span>Abrir no mapa / traçar rota</span>
      </a>
    </section>

    <section className="m-card">
      <h2 className="m-card-title">⏰ Horários das turmas</h2>
      <p className="m-muted">Aulas de manhã, tarde e noite, de segunda a sábado. Peça a grade atualizada pelo WhatsApp.</p>
    </section>

    <section className="m-card">
      <h2 className="m-card-title">💬 Fale com a gente</h2>
      <div className="m-stack-sm">
        <WhatsButton href={WHATSAPP_URL} className="m-btn-block">
          Chamar no WhatsApp
        </WhatsButton>
        <a className="m-btn m-btn-ghost m-btn-block" href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">
          <span className="m-btn-icon">{Icon.instagram}</span>
          <span>@ctkoringafightteam</span>
        </a>
      </div>
    </section>

    <section className="m-legal">
      <button type="button" onClick={() => openLegal('privacidade')}>Política de Privacidade</button>
      <span aria-hidden="true">•</span>
      <button type="button" onClick={() => openLegal('termos')}>Termos de Uso</button>
      <p>
        CT Koringa Fight Team • v{APP_VERSION}
        <br />
        Desenvolvido por LEB TECH CO
      </p>
    </section>
  </div>
);

const ContaScreen: React.FC<{ isAuthenticated: boolean; onOpenAdmin: () => void }> = ({ isAuthenticated, onOpenAdmin }) => (
  <div className="m-stack">
    <section className="m-card m-conta">
      <span className="m-conta-icon">{Icon.lock}</span>
      <h2>Área da equipe</h2>
      <p className="m-muted">
        Acesso exclusivo da equipe do CT: alunos, presenças (inclusive check-in pela foto da turma), loja, financeiro e cobranças.
      </p>
      <button type="button" className="m-btn m-btn-purple m-btn-block" onClick={onOpenAdmin}>
        {isAuthenticated ? 'Abrir painel' : 'Entrar com e-mail e senha'}
      </button>
    </section>
    <section className="m-card">
      <h2 className="m-card-title">É aluno?</h2>
      <p className="m-muted">Dúvidas sobre plano, mensalidade ou horários? Fale direto com a recepção.</p>
      <WhatsButton href={whatsappWithText('Olá! Sou aluno do CT Koringa e tenho uma dúvida.')} className="m-btn-block">
        Falar com a recepção
      </WhatsButton>
    </section>
  </div>
);

// ---------------------------------------------------------------------------
// App
// ---------------------------------------------------------------------------
export const MobileApp: React.FC<MobileAppProps> = ({ isAuthenticated, onOpenAdmin }) => {
  const [tab, setTab] = useState<Tab>(() => {
    const saved = sessionStorage.getItem(TAB_KEY) as Tab | null;
    return saved && TABS.some((t) => t.id === saved) ? saved : 'inicio';
  });
  const [detail, setDetail] = useState<Modality | null>(null);
  const [photoIndex, setPhotoIndex] = useState<number | null>(null);
  const [legalDoc, setLegalDoc] = useState<LegalDoc | null>(null);
  const [feed, setFeed] = useState<InstagramFeedResponse | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    getInstagramFeed().then(setFeed).catch(() => undefined);
  }, []);

  const goTo = (t: Tab) => {
    setTab(t);
    sessionStorage.setItem(TAB_KEY, t);
    contentRef.current?.scrollTo({ top: 0 });
  };

  // Botão voltar do Android: fecha camadas abertas, depois volta ao Início
  const stateRef = useRef({ tab, detail, photoIndex, legalDoc });
  stateRef.current = { tab, detail, photoIndex, legalDoc };
  useEffect(
    () =>
      pushBackHandler(() => {
        const s = stateRef.current;
        if (s.legalDoc) return setLegalDoc(null), true;
        if (s.photoIndex !== null) return setPhotoIndex(null), true;
        if (s.detail) return setDetail(null), true;
        if (s.tab !== 'inicio') return goTo('inicio'), true;
        return false;
      }),
    [],
  );

  return (
    <div className="m-app">
      <header className="m-topbar">
        <img className="m-topbar-logo" src="/assets/img/logo-150.jpg" alt="" />
        <span className="m-topbar-title">{TAB_TITLES[tab]}</span>
        <a className="m-icon-btn m-icon-btn-wa" href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp">
          {Icon.whatsapp}
        </a>
      </header>

      <main className="m-content" ref={contentRef}>
        {tab === 'inicio' && <InicioScreen goTo={goTo} openModality={setDetail} />}
        {tab === 'modalidades' && <ModalidadesScreen openModality={setDetail} />}
        {tab === 'galeria' && <GaleriaScreen feed={feed} openPhoto={setPhotoIndex} />}
        {tab === 'contato' && <ContatoScreen openLegal={setLegalDoc} />}
        {tab === 'conta' && <ContaScreen isAuthenticated={isAuthenticated} onOpenAdmin={onOpenAdmin} />}
      </main>

      <nav className="m-tabbar" aria-label="Navegação principal">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`m-tab ${tab === t.id ? 'active' : ''}`}
            onClick={() => goTo(t.id)}
            aria-current={tab === t.id ? 'page' : undefined}
          >
            <span className="m-tab-icon">{t.icon}</span>
            <span className="m-tab-label">{t.label}</span>
          </button>
        ))}
      </nav>

      {detail && <ModalityDetail mod={detail} onBack={() => setDetail(null)} />}
      {photoIndex !== null && <PhotoViewer feed={feed} index={photoIndex} setIndex={setPhotoIndex} />}
      {legalDoc && <LegalModal doc={legalDoc} onClose={() => setLegalDoc(null)} onSwitch={setLegalDoc} />}
    </div>
  );
};
