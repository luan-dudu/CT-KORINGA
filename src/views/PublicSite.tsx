import React, { useEffect, useState } from 'react';
import './PublicSite.css';
import { LegalModal, type LegalDoc } from './LegalModal';
import {
  getInstagramFeed,
  type InstagramFeedResponse,
  type InstagramPost,
  type InstagramReel,
} from '../services/instagramService';

interface PublicSiteProps {
  onOpenAdmin: () => void;
}

interface Modality {
  id: string;
  num: string;
  name: string;
  badge: string;
  title: string;
  tagline: string;
  desc: string;
  indicadoPara: string;
  equipamentos: string[];
  stats: {
    tecnica: number;
    velocidade: number;
    cardio: string;
    defesaPessoal: number;
  };
  arsenal: string[];
  vibe: string;
  color: string;
  iconSvg: React.ReactNode;
  whatsMsg: string;
}

const MODALIDADES_DATA: Modality[] = [
  {
    id: 'boxe',
    num: '#01',
    name: 'BOXE',
    badge: 'A NOBRE ARTE',
    title: 'BOXE • A NOBRE ARTE',
    tagline: 'Técnica apurada, esquivas ágeis, reflexos rápidos e disciplina.',
    desc: 'Treino completo da Nobre Arte. Aprenda postura correta, movimentação de pernas (footwork), esquivas no tempo certo e combinações de golpes com foco em precisão e condicionamento físico. Ideal para emagrecimento, tônus muscular e alívio do estresse diário.',
    indicadoPara: 'Iniciantes que buscam perder peso, praticantes que querem agilidade e atletas que buscam aperfeiçoar a trocação de mãos.',
    equipamentos: ['Luvas de Boxe', 'Bandagens de mão', 'Protetor bucal', 'Roupas esportivas leves'],
    stats: { tecnica: 96, velocidade: 95, cardio: '850 kcal/h', defesaPessoal: 94 },
    arsenal: ['Jab & Direto Preciso', 'Cruzados & Uppercuts', 'Footwork & Movimentação', 'Esquivas Pendulares', 'Treino de Manopla Dinâmico'],
    vibe: '/// TÉCNICA • RITMO • COORDENAÇÃO ///',
    color: '#00f2fe',
    iconSvg: (
      <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor">
        <path d="M6 4h7a4 4 0 0 1 4 4v3a4 4 0 0 1-4 4H9v2a2 2 0 0 1-2 2H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Zm12 3h1a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-1V7Z" />
      </svg>
    ),
    whatsMsg: 'Olá! Quero agendar uma aula experimental de BOXE no CT Koringa!',
  },
  {
    id: 'muaythai',
    num: '#02',
    name: 'MUAY THAI',
    badge: 'A ARTE DAS 8 ARMAS',
    title: 'MUAY THAI • TRADIÇÃO TAILANDESA',
    tagline: 'Condicionamento físico intenso, socos, chutes, joelhadas e cotoveladas.',
    desc: 'A tradicional arte marcial tailandesa conhecida por sua eficácia e potência. Utiliza socos, cotovelos, joelhos e caneladas, além do trabalho de domínio em clinch. Excelente para queima de gordura, flexibilidade e fortalecimento corporal.',
    indicadoPara: 'Homens e mulheres que buscam condicionamento extremo, fortalecimento de pernas e abdômen, e autodefesa prática.',
    equipamentos: ['Luvas de Muay Thai', 'Bandagens', 'Caneleiras', 'Protetor bucal'],
    stats: { tecnica: 98, velocidade: 90, cardio: '980 kcal/h', defesaPessoal: 97 },
    arsenal: ['Chutes Circulares Potentes', 'Clinch & Domínio de Postura', 'Golpes de Cotovelo & Joelho', 'Treino em Aparadores (Pao)', 'Defesa & Bloqueios'],
    vibe: '/// POTÊNCIA • ENERGIA • DISCIPLINA ///',
    color: '#ff477e',
    iconSvg: (
      <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor">
        <path d="M12 2l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4L4.2 7.7l5.4-.8L12 2Zm-5 16h10l-1 4H8l-1-4Z" />
      </svg>
    ),
    whatsMsg: 'Olá! Quero agendar uma aula experimental de MUAY THAI no CT Koringa!',
  },
  {
    id: 'jiujitsu',
    num: '#03',
    name: 'JIU-JITSU',
    badge: 'ARTE SUAVE & NO-GI',
    title: 'JIU-JITSU • O XADREZ DAS ARTES MARCIAIS',
    tagline: 'Onde a técnica e a alavanca anulam a força física do adversário.',
    desc: 'A arte suave ensina como controlar e finalizar no solo utilizando alavancas, estrangulamentos e chaves articulares. Aulas com kimono e sem kimono (No-Gi), promovendo raciocínio estratégico, respeito mútuo e autoconfiança.',
    indicadoPara: 'Quem deseja aprender a se defender de forma inteligente no chão, crianças, jovens e adultos que buscam autocontrole e camaradagem.',
    equipamentos: ['Kimono (Gi) ou Rashguard/Bermuda (No-Gi)', 'Protetor bucal', 'Faixa de graduação'],
    stats: { tecnica: 99, velocidade: 86, cardio: '820 kcal/h', defesaPessoal: 98 },
    arsenal: ['Passagens de Guarda Técnicas', 'Raspagens & Alavancas', 'Finalizações (Armlock, Triângulo)', 'Quedas & Projeções', 'Controle Posicional'],
    vibe: '/// ESTRATÉGIA • CONTROLE • RESPEITO ///',
    color: '#a855f7',
    iconSvg: (
      <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor">
        <path d="M12 2c1.2 0 2.2.8 2.5 2l3.8 1.8a2 2 0 0 1 1 2.6l-2 4.4-2.2-1 1.5-3.3-2.3-1.1V20a2 2 0 0 1-2 2h-.6a2 2 0 0 1-2-2V7.4L7.4 8.5l1.5 3.3-2.2 1-2-4.4a2 2 0 0 1 1-2.6L9.5 4A2.5 2.5 0 0 1 12 2Z" />
      </svg>
    ),
    whatsMsg: 'Olá! Quero agendar uma aula experimental de JIU-JITSU no CT Koringa!',
  },
  {
    id: 'mma',
    num: '#04',
    name: 'MMA',
    badge: 'OCTÓGONO OFICIAL',
    title: 'MMA • ARTES MARCIAIS MISTAS',
    tagline: 'A integração completa entre trocação, grade e luta de solo.',
    desc: 'A modalidade mais versátil do mundo das lutas, praticada dentro do octógono do CT Koringa. Aprenda as transições entre socos, chutes, entradas de quedas e controle de solo de forma didática, progressiva e segura.',
    indicadoPara: 'Praticantes com alguma experiência prévia em artes marciais ou alunos dispostos a um treinamento multidisciplinar completo.',
    equipamentos: ['Luvas de MMA acolchoadas', 'Protetor bucal', 'Caneleira', 'Coquilha de proteção'],
    stats: { tecnica: 97, velocidade: 94, cardio: '1050 kcal/h', defesaPessoal: 99 },
    arsenal: ['Wrestling de Grade', 'Transições Trocação/Quedas', 'Ground & Pound Técnico', 'Defesa & Saída de Grade', 'Sparring Supervisionado'],
    vibe: '/// VERSATILIDADE • PREPARO TOTAL • FOCO ///',
    color: '#00ff87',
    iconSvg: (
      <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor">
        <path d="M12 2 3 6v6c0 5 3.8 8.9 9 10 5.2-1.1 9-5 9-10V6l-9-4Zm0 4.6 3.2 2.3-1.2 3.8h-4L8.8 8.9 12 6.6Z" />
      </svg>
    ),
    whatsMsg: 'Olá! Quero agendar uma aula experimental de MMA no CT Koringa!',
  },
  {
    id: 'personal',
    num: '#05',
    name: 'PERSONAL FIGHT',
    badge: 'TREINO VIP 1X1',
    title: 'PERSONAL FIGHT • ACOMPANHAMENTO INDIVIDUAL',
    tagline: 'Treinamento exclusivo e personalizado no seu ritmo e horário.',
    desc: 'Mentoria individual diretamente com o Mestre Koringa. O plano de treino é montado sob medida para o seu objetivo — seja queima rápida de gordura, aprendizado técnico acelerado, defesa pessoal ou condicionamento sem rotina de academia comum.',
    indicadoPara: 'Executivos, iniciantes com rotina corrida, pessoas que preferem privacidade ou alunos que buscam evolução técnica acelerada.',
    equipamentos: ['Todo o material esportivo fornecido ou orientado pelo Mestre'],
    stats: { tecnica: 100, velocidade: 98, cardio: '1100 kcal/h', defesaPessoal: 100 },
    arsenal: ['Atenção 100% Individual', 'Horários Flexíveis', 'Biomecânica Ajustada', 'Metodologia Sob Medida', 'Evolução Acelerada'],
    vibe: '/// EXCLUSIVIDADE • RESULTADO • ATENÇÃO TOTAL ///',
    color: '#fbbf24',
    iconSvg: (
      <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor">
        <path d="M12 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6Zm-7 8h14a1 1 0 0 1 1 1.2l-1.1 5.3a2 2 0 0 1-2 1.6h-1.3l.4 3.4-2 .2-.5-3.6H10l-.5 3.6-2-.2.4-3.4H6.6a2 2 0 0 1-2-1.6L3.5 12.2A1 1 0 0 1 4.5 11H5Z" />
      </svg>
    ),
    whatsMsg: 'Olá Mestre Koringa! Gostaria de informações sobre o Personal Fight VIP 1x1!',
  },
];

export const PublicSite: React.FC<PublicSiteProps> = ({ onOpenAdmin }) => {
  const [isHeaderSolid, setIsHeaderSolid] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // Estados Dinâmicos de Modalidades
  const [selectedModId, setSelectedModId] = useState<string>('boxe');
  const [modalDetailModality, setModalDetailModality] = useState<Modality | null>(null);

  // Estados do Feed do Instagram
  const [instaFeed, setInstaFeed] = useState<InstagramFeedResponse | null>(null);


  // Política de Privacidade / Termos (abre também por #privacidade e #termos)
  const hashToDoc = (): LegalDoc | null => {
    const h = window.location.hash.toLowerCase();
    return h === '#privacidade' ? 'privacidade' : h === '#termos' ? 'termos' : null;
  };
  const [legalDoc, setLegalDoc] = useState<LegalDoc | null>(hashToDoc);
  useEffect(() => {
    const onHash = () => setLegalDoc(hashToDoc());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const openLegal = (doc: LegalDoc) => {
    setLegalDoc(doc);
    window.history.replaceState(null, '', '#' + doc);
  };
  const closeLegal = () => {
    setLegalDoc(null);
    window.history.replaceState(null, '', window.location.pathname);
  };

  const loadInstagram = async () => {
    try {
      setInstaFeed(await getInstagramFeed());
    } catch (err) {
      console.warn('Erro ao carregar feed do Instagram:', err);
    }
  };

  useEffect(() => {
    void loadInstagram();
  }, []);

  const activeModality = MODALIDADES_DATA.find((m) => m.id === selectedModId) || MODALIDADES_DATA[0];

  const displayPosts: InstagramPost[] = instaFeed?.posts && instaFeed.posts.length > 0
    ? instaFeed.posts
    : [
      { id: '1', type: 'photo', permalink: 'https://www.instagram.com/ctkoringafightteam/', imageUrl: '/assets/img/post-07.jpg', caption: 'Turma do CT Koringa reunida no tatame', tall: true },
      { id: '2', type: 'photo', permalink: 'https://www.instagram.com/ctkoringafightteam/', imageUrl: '/assets/img/post-04.jpg', caption: 'Treino de Muay Thai com manopla' },
      { id: '3', type: 'photo', permalink: 'https://www.instagram.com/ctkoringafightteam/', imageUrl: '/assets/img/post-09.jpg', caption: 'Treino de chute dentro do octógono' },
      { id: '4', type: 'photo', permalink: 'https://www.instagram.com/ctkoringafightteam/', imageUrl: '/assets/img/post-03.jpg', caption: 'Mestre Koringa na academia' },
      { id: '5', type: 'carousel', permalink: 'https://www.instagram.com/ctkoringafightteam/', imageUrl: '/assets/img/post-01.webp', caption: 'Conteúdo técnico de Jiu-Jitsu: guarda fechada' },
      { id: '6', type: 'carousel', permalink: 'https://www.instagram.com/ctkoringafightteam/', imageUrl: '/assets/img/post-02.webp', caption: 'Conteúdo técnico de Jiu-Jitsu: força ou técnica' },
    ];

  const displayReels: InstagramReel[] = instaFeed?.reels && instaFeed.reels.length > 0
    ? instaFeed.reels
    : [
      { id: 'DcAGO72O4I7', type: 'reel', permalink: 'https://www.instagram.com/reel/DcAGO72O4I7/', embedUrl: 'https://www.instagram.com/reel/DcAGO72O4I7/embed/', title: 'Sparring pesado no octógono' },
      { id: 'Db9hNIvOSiI', type: 'reel', permalink: 'https://www.instagram.com/reel/Db9hNIvOSiI/', embedUrl: 'https://www.instagram.com/reel/Db9hNIvOSiI/embed/', title: 'Clinch de Muay Thai e joelhadas cortantes' },
      { id: 'DatEDcvJuwy', type: 'reel', permalink: 'https://www.instagram.com/reel/DatEDcvJuwy/', embedUrl: 'https://www.instagram.com/reel/DatEDcvJuwy/embed/', title: 'Footwork e esquivas de Boxe' },
    ];

  // Header solid on scroll
  useEffect(() => {
    const handleScroll = () => {
      setIsHeaderSolid(window.scrollY > 30);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Lock body scroll when mobile menu, lightbox or modality modal is open
  useEffect(() => {
    if (isMobileMenuOpen || lightboxIndex !== null || modalDetailModality !== null) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isMobileMenuOpen, lightboxIndex, modalDetailModality]);

  // Keyboard navigation for lightbox
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (lightboxIndex === null) {
        if (e.key === 'Escape' && isMobileMenuOpen) {
          setIsMobileMenuOpen(false);
        }
        return;
      }

      if (e.key === 'Escape') {
        setLightboxIndex(null);
      } else if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) => (prev! - 1 + displayPosts.length) % displayPosts.length);
      } else if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) => (prev! + 1) % displayPosts.length);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxIndex, isMobileMenuOpen, displayPosts.length]);

  const closeMenu = () => {
    setIsMobileMenuOpen(false);
  };

  const rotatingWords = [
    { text: 'Campeões', gradientClass: 'word-grad-neon' },
    { text: 'Disciplina', gradientClass: 'word-grad-purple' },
    { text: 'Alta Performance', gradientClass: 'word-grad-cyan' },
    { text: 'Guerreiros', gradientClass: 'word-grad-gold' },
    { text: 'Vitórias', gradientClass: 'word-grad-emerald' },
  ];

  const [wordIndex, setWordIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setWordIndex((prev) => (prev + 1) % rotatingWords.length);
    }, 2500);
    return () => clearInterval(timer);
  }, [rotatingWords.length]);

  const audienceTags = [
    { id: 'Iniciantes', label: 'Iniciantes', emoji: '🌱', desc: 'Nunca lutou? Você aprende do zero com ritmo respeitado e acompanhamento paciente.' },
    { id: 'Adulto', label: 'Adulto', emoji: '🥊', desc: 'Condicionamento físico intenso, desestresse do dia a dia e defesa pessoal de alto nível.' },
    { id: 'Kids', label: 'Kids', emoji: '🥋', desc: 'Disciplina, autoconfiança, desenvolvimento motor e respeito para os pequenos.' },
    { id: 'Feminino', label: 'Feminino', emoji: '🔥', desc: 'Ambiente acolhedor e motivador para desenvolver técnica, queimar calorias e fortalecer o corpo.' },
    { id: 'Competição', label: 'Competição', emoji: '🏆', desc: 'Preparação física avançada, sparrings estratégicos, camp de luta e corner nos eventos.' },
  ];

  const [activeTagId, setActiveTagId] = useState<string>('Iniciantes');
  const currentTag = audienceTags.find((t) => t.id === activeTagId) || audienceTags[0];

  return (
    <div className="public-site">
      {/* Esferas de luz e brilho ambiente idênticas ao painel Admin */}
      <div className="glow-orb orb-1" style={{ position: 'fixed', top: '-120px', right: '-80px', opacity: 0.25 }}></div>
      <div className="glow-orb orb-2" style={{ position: 'fixed', bottom: '15%', left: '-120px', opacity: 0.2 }}></div>

      {/* ============ HEADER ============ */}
      <header className={`pub-header ${isHeaderSolid ? 'solid' : ''}`} id="header">
        <div className="public-wrap pub-header-inner">
          <a className="pub-brand" href="#topo">
            <div className="pub-brand-logo">
              <img src="/assets/img/logo-150.jpg" alt="Logo CT Koringa" />
            </div>
            <div className="pub-brand-text">
              <strong>CT KORINGA</strong>
              <small>FIGHT TEAM</small>
            </div>
          </a>

          <nav className={`pub-nav ${isMobileMenuOpen ? 'open' : ''}`} id="nav">
            <ul className="pub-nav-links">
              <li><a href="#modalidades" onClick={closeMenu}>Modalidades</a></li>
              <li><a href="#mestre" onClick={closeMenu}>Mestre Koringa</a></li>
              <li><a href="#personal" onClick={closeMenu}>Personal</a></li>
              <li><a href="#galeria" onClick={closeMenu}>Galeria</a></li>
              <li><a href="#videos" onClick={closeMenu}>Vídeos</a></li>
              <li><a href="#contato" onClick={closeMenu}>Contato</a></li>
            </ul>

            <div className="pub-header-actions">
              <a
                className="pub-btn pub-btn-neon"
                href="https://wa.me/message/GPEABUU6M7QJJ1"
                target="_blank"
                rel="noopener noreferrer"
                onClick={closeMenu}
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm5.8 14.06c-.25.69-1.44 1.33-1.98 1.38-.53.05-1.02.24-3.44-.72-2.9-1.14-4.73-4.1-4.87-4.29-.14-.19-1.16-1.54-1.16-2.94 0-1.4.73-2.09.99-2.37.26-.29.57-.36.76-.36l.55.01c.17 0 .41-.07.64.49.24.58.81 2 .88 2.15.07.14.12.31.02.5-.09.19-.14.31-.28.48l-.42.49c-.14.14-.28.29-.12.57.16.29.71 1.17 1.52 1.89 1.04.93 1.92 1.22 2.2 1.36.28.14.44.12.6-.07.17-.19.7-.81.88-1.09.19-.29.38-.24.64-.14.26.09 1.66.78 1.94.93.29.14.48.21.55.33.07.12.07.69-.18 1.38Z" />
                </svg>
                Agendar aula
              </a>

              <button
                type="button"
                className="pub-btn pub-btn-login pub-btn-admin"
                onClick={() => {
                  closeMenu();
                  onOpenAdmin();
                }}
                title="Acessar Sistema"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                  <polyline points="10 17 15 12 10 7" />
                  <line x1="15" y1="12" x2="3" y2="12" />
                </svg>
                Login
              </button>
            </div>
          </nav>

          <button
            className="pub-burger"
            id="burger"
            aria-label="Abrir menu"
            aria-expanded={isMobileMenuOpen}
            onClick={() => setIsMobileMenuOpen((prev) => !prev)}
          >
            <span></span>
            <span></span>
            <span></span>
          </button>
        </div>
      </header>

      {/* ============ HERO DINÂMICO & ANIMADO ============ */}
      <section className="pub-hero" id="topo">
        <div className="pub-hero-bg"></div>
        <div className="pub-hero-overlay"></div>
        <div className="pub-hero-grid-pattern"></div>

        <div className="public-wrap pub-hero-content">
          {/* Logo com anéis de pulso de radar */}
          <div className="hero-radar-wrapper">
            <div className="hero-radar-ring ring-1"></div>
            <div className="hero-radar-ring ring-2"></div>
            <div className="pub-hero-logo">
              <img src="/assets/img/logo-150.jpg" alt="CT Koringa" style={{ width: '100%', height: '100%', borderRadius: '22px', objectFit: 'cover' }} />
            </div>
          </div>

          {/* Badge ao vivo com radar ping piscante */}
          <div className="pub-live-pill">
            <span className="live-dot-ping">
              <span className="ping-wave"></span>
              <span className="ping-dot"></span>
            </span>
            <span>Turmas Abertas &bull; Pouso Alegre, MG</span>
            <span className="live-pill-tag">Ativo</span>
          </div>

          {/* Título Principal com Palavra Rotativa Animada */}
          <h1 className="hero-dynamic-heading">
            Forjando{' '}
            <span className={`rotating-word ${rotatingWords[wordIndex].gradientClass}`} key={wordIndex}>
              {rotatingWords[wordIndex].text}
            </span>
          </h1>

          <p className="pub-hero-desc">
            Boxe &bull; Muay Thai &bull; Jiu-Jitsu &bull; MMA &bull; Personal de luta<br />
            <b>Disciplina &bull; Respeito &bull; Evolução Constante</b>
          </p>

          {/* Badges Flutuantes de Destaque Rápido */}
          <div className="hero-floating-badges">
            <div className="hero-float-pill float-1">
              <span>🥊</span> 4 Modalidades de Elite
            </div>
            <div className="hero-float-pill float-2">
              <span>⚡</span> Aulas com Mestre Koringa
            </div>
            <div className="hero-float-pill float-3">
              <span>🏆</span> Do Iniciante ao Octógono
            </div>
          </div>

          <div className="pub-hero-actions">
            <a
              className="pub-btn pub-btn-neon pub-btn-lg hero-cta-shimmer"
              href="https://wa.me/message/GPEABUU6M7QJJ1"
              target="_blank"
              rel="noopener noreferrer"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm5.8 14.06c-.25.69-1.44 1.33-1.98 1.38-.53.05-1.02.24-3.44-.72-2.9-1.14-4.73-4.1-4.87-4.29-.14-.19-1.16-1.54-1.16-2.94 0-1.4.73-2.09.99-2.37.26-.29.57-.36.76-.36l.55.01c.17 0 .41-.07.64.49.24.58.81 2 .88 2.15.07.14.12.31.02.5-.09.19-.14.31-.28.48l-.42.49c-.14.14-.28.29-.12.57.16.29.71 1.17 1.52 1.89 1.04.93 1.92 1.22 2.2 1.36.28.14.44.12.6-.07.17-.19.7-.81.88-1.09.19-.29.38-.24.64-.14.26.09 1.66.78 1.94.93.29.14.48.21.55.33.07.12.07.69-.18 1.38Z" />
              </svg>
              <span>Agendar aula experimental</span>
            </a>

            <a className="pub-btn pub-btn-ghost pub-btn-lg" href="#modalidades">
              Ver modalidades
            </a>
          </div>

          {/* Seletor Dinâmico Interativo de Público */}
          <div className="hero-interactive-audience">
            <p className="audience-caption">Escolha o seu perfil para ver como funciona:</p>
            <div className="audience-pills">
              {audienceTags.map((tag) => (
                <button
                  key={tag.id}
                  type="button"
                  className={`audience-pill-btn ${activeTagId === tag.id ? 'active' : ''}`}
                  onClick={() => setActiveTagId(tag.id)}
                >
                  <span>{tag.emoji}</span>
                  <span>{tag.label}</span>
                </button>
              ))}
            </div>

            <div className="audience-info-card">
              <span className="info-icon">{currentTag.emoji}</span>
              <div className="info-text">
                <strong>Turma {currentTag.label}:</strong> {currentTag.desc}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============ MARQUEE TICKER ============ */}
      <div className="pub-ticker" aria-hidden="true">
        <div className="pub-ticker-track">
          <div className="pub-ticker-half">
            <span>DISCIPLINA</span><i>◆</i><span>RESPEITO</span><i>◆</i><span>EVOLUÇÃO</span><i>◆</i>
            <span>ALTA PERFORMANCE</span><i>◆</i><span>FAMÍLIA KORINGA</span><i>◆</i>
            <span>DISCIPLINA</span><i>◆</i><span>RESPEITO</span><i>◆</i><span>EVOLUÇÃO</span><i>◆</i>
            <span>ALTA PERFORMANCE</span><i>◆</i><span>FAMÍLIA KORINGA</span><i>◆</i>
          </div>
          <div className="pub-ticker-half">
            <span>DISCIPLINA</span><i>◆</i><span>RESPEITO</span><i>◆</i><span>EVOLUÇÃO</span><i>◆</i>
            <span>ALTA PERFORMANCE</span><i>◆</i><span>FAMÍLIA KORINGA</span><i>◆</i>
            <span>DISCIPLINA</span><i>◆</i><span>RESPEITO</span><i>◆</i><span>EVOLUÇÃO</span><i>◆</i>
            <span>ALTA PERFORMANCE</span><i>◆</i><span>FAMÍLIA KORINGA</span><i>◆</i>
          </div>
        </div>
      </div>

      {/* ============ MODALIDADES (ARENA DINÂMICA DE ARTES MARCIAIS) ============ */}
      <section className="pub-section" id="modalidades">
        <div className="public-wrap">
          {/* Faixa Marcial de Disciplina & Respeito */}
          <div className="martial-banner-bar" aria-hidden="true">
            <span>CT KORINGA FIGHT TEAM</span>
            <span>◆ DISCIPLINA</span>
            <span>◆ TÉCNICA</span>
            <span>◆ RESPEITO</span>
            <span>◆ EVOLUÇÃO</span>
          </div>

          <div className="section-head" style={{ marginBottom: '24px' }}>
            <span className="public-badge badge-purple">Artes Marciais & Condicionamento</span>
            <h2>Modalidades no <span className="gradient-title">CT Koringa</span></h2>
            <p>
              Treinos estruturados para todos os níveis — do aluno iniciante ao competidor.
              Escolha a sua modalidade abaixo para ver a ficha técnica e agendar sua aula experimental.
            </p>
          </div>

          {/* Abas Interativas das Modalidades */}
          <div className="modality-nav-tabs">
            {MODALIDADES_DATA.map((mod) => (
              <button
                key={mod.id}
                type="button"
                className={`modality-nav-tab ${selectedModId === mod.id ? 'active' : ''}`}
                onClick={() => {
                  setSelectedModId(mod.id);
                  const el = document.getElementById(`mod-card-${mod.id}`);
                  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }}
                style={{
                  borderColor: selectedModId === mod.id ? mod.color : undefined,
                  boxShadow: selectedModId === mod.id ? `0 0 20px ${mod.color}33` : undefined,
                }}
              >
                <span className="mod-tab-icon" style={{ color: mod.color }}>
                  {mod.iconSvg}
                </span>
                <span className="mod-tab-name">{mod.name}</span>
              </button>
            ))}
          </div>

          {/* Painel Spotlight Interativo da Modalidade Ativa */}
          <div className="martial-spotlight-arena" style={{ borderColor: `${activeModality.color}66` }}>
            <div className="martial-watermark-bg">{activeModality.num}</div>

            <div className="martial-spotlight-inner">
              <div className="martial-spotlight-left">
                <div className="martial-spotlight-header">
                  <span
                    className="public-badge"
                    style={{
                      background: `${activeModality.color}20`,
                      color: activeModality.color,
                      borderColor: `${activeModality.color}60`,
                    }}
                  >
                    {activeModality.badge}
                  </span>
                  <h3 style={{ fontSize: 'clamp(1.5rem, 2.5vw, 2.1rem)', fontWeight: 800, marginTop: '8px', color: '#ffffff' }}>
                    {activeModality.title}
                  </h3>
                </div>

                <p className="martial-tagline-quote" style={{ color: activeModality.color }}>
                  &ldquo;{activeModality.tagline}&rdquo;
                </p>

                <p className="martial-spotlight-desc">
                  {activeModality.desc}
                </p>

                <div className="martial-detail-pills">
                  <div className="martial-detail-pill">
                    <span className="pill-title">👥 Indicado Para:</span>
                    <span className="pill-desc">{activeModality.indicadoPara}</span>
                  </div>
                  <div className="martial-detail-pill">
                    <span className="pill-title">🥊 Equipamentos:</span>
                    <span className="pill-desc">{activeModality.equipamentos.join(' • ')}</span>
                  </div>
                </div>

                <div style={{ marginBottom: '8px', fontSize: '0.78rem', fontWeight: 800, textTransform: 'uppercase', color: '#94a3b8', letterSpacing: '1px' }}>
                  Fundamentos & Técnicas Trabalhadas:
                </div>
                <div className="martial-arsenal-cloud">
                  {activeModality.arsenal.map((item, idx) => (
                    <span key={idx} className="martial-arsenal-chip" style={{ borderColor: `${activeModality.color}40` }}>
                      ✓ {item}
                    </span>
                  ))}
                </div>

                <div className="martial-spotlight-actions">
                  <a
                    className="pub-btn pub-btn-neon pub-btn-lg"
                    href={`https://wa.me/message/GPEABUU6M7QJJ1?text=${encodeURIComponent(activeModality.whatsMsg)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm5.8 14.06c-.25.69-1.44 1.33-1.98 1.38-.53.05-1.02.24-3.44-.72-2.9-1.14-4.73-4.1-4.87-4.29-.14-.19-1.16-1.54-1.16-2.94 0-1.4.73-2.09.99-2.37.26-.29.57-.36.76-.36l.55.01c.17 0 .41-.07.64.49.24.58.81 2 .88 2.15.07.14.12.31.02.5-.09.19-.14.31-.28.48l-.42.49c-.14.14-.28.29-.12.57.16.29.71 1.17 1.52 1.89 1.04.93 1.92 1.22 2.2 1.36.28.14.44.12.6-.07.17-.19.7-.81.88-1.09.19-.29.38-.24.64-.14.26.09 1.66.78 1.94.93.29.14.48.21.55.33.07.12.07.69-.18 1.38Z" />
                    </svg>
                    <span>Agendar Aula de {activeModality.name} no WhatsApp</span>
                  </a>

                  <button
                    type="button"
                    className="pub-btn pub-btn-ghost pub-btn-lg"
                    onClick={() => setModalDetailModality(activeModality)}
                  >
                    🔍 Ver Ficha Completa
                  </button>
                </div>
              </div>

              {/* Medidores de Desempenho e Saúde */}
              <div className="martial-gauges-panel">
                <div className="martial-gauges-top">
                  <span className="gauges-title">📊 Ficha de Desempenho</span>
                  <span className="gauges-vibe" style={{ color: activeModality.color }}>{activeModality.vibe}</span>
                </div>

                <div>
                  <div className="martial-gauge-header">
                    <span>🎯 Técnica & Precisão</span>
                    <span className="martial-gauge-val" style={{ color: activeModality.color }}>{activeModality.stats.tecnica}%</span>
                  </div>
                  <div className="martial-gauge-bar">
                    <div className="martial-gauge-fill" style={{ width: `${activeModality.stats.tecnica}%`, backgroundColor: activeModality.color }}></div>
                  </div>
                </div>

                <div>
                  <div className="martial-gauge-header">
                    <span>⚡ Velocidade & Reflexos</span>
                    <span className="martial-gauge-val" style={{ color: activeModality.color }}>{activeModality.stats.velocidade}%</span>
                  </div>
                  <div className="martial-gauge-bar">
                    <div className="martial-gauge-fill" style={{ width: `${activeModality.stats.velocidade}%`, backgroundColor: activeModality.color }}></div>
                  </div>
                </div>

                <div>
                  <div className="martial-gauge-header">
                    <span>🛡️ Defesa Pessoal & Foco</span>
                    <span className="martial-gauge-val" style={{ color: activeModality.color }}>{activeModality.stats.defesaPessoal}%</span>
                  </div>
                  <div className="martial-gauge-bar">
                    <div className="martial-gauge-fill" style={{ width: `${activeModality.stats.defesaPessoal}%`, backgroundColor: activeModality.color }}></div>
                  </div>
                </div>

                <div className="martial-cardio-box">
                  <span className="cardio-label">🔥 Gasto Calórico Médio:</span>
                  <span className="cardio-val">{activeModality.stats.cardio}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Grid de Cards de Cada Luta com Clique Direto */}
          <div className="modality-cards-grid">
            {MODALIDADES_DATA.map((mod) => (
              <div
                key={mod.id}
                id={`mod-card-${mod.id}`}
                className={`mod-fight-card ${selectedModId === mod.id ? 'active' : ''}`}
                onClick={() => setSelectedModId(mod.id)}
              >
                <div className="mod-fight-card-top">
                  <span
                    className="mod-fight-card-badge"
                    style={{
                      background: `${mod.color}18`,
                      color: mod.color,
                      borderColor: `${mod.color}50`,
                    }}
                  >
                    {mod.badge}
                  </span>
                  <span className="mod-fight-card-num">{mod.num}</span>
                </div>

                <div className="mod-fight-card-icon" style={{ color: mod.color }}>
                  {mod.iconSvg}
                </div>

                <h4 className="mod-fight-card-title">{mod.name}</h4>
                <p className="mod-fight-card-tagline">{mod.tagline}</p>

                <div className="mod-fight-card-stats">
                  <span>⚡ {mod.stats.velocidade}% Agilidade</span>
                  <span>🔥 {mod.stats.cardio}</span>
                </div>

                {/* BOTÕES COM CLIQUE DIRETO CORRESPONDENTE À LUTA */}
                <div className="mod-fight-card-actions">
                  <a
                    className="pub-btn pub-btn-neon mod-fight-btn-wa"
                    href={`https://wa.me/message/GPEABUU6M7QJJ1?text=${encodeURIComponent(mod.whatsMsg)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    title={`Agendar aula experimental de ${mod.name} no WhatsApp`}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm5.8 14.06c-.25.69-1.44 1.33-1.98 1.38-.53.05-1.02.24-3.44-.72-2.9-1.14-4.73-4.1-4.87-4.29-.14-.19-1.16-1.54-1.16-2.94 0-1.4.73-2.09.99-2.37.26-.29.57-.36.76-.36l.55.01c.17 0 .41-.07.64.49.24.58.81 2 .88 2.15.07.14.12.31.02.5-.09.19-.14.31-.28.48l-.42.49c-.14.14-.28.29-.12.57.16.29.71 1.17 1.52 1.89 1.04.93 1.92 1.22 2.2 1.36.28.14.44.12.6-.07.17-.19.7-.81.88-1.09.19-.29.38-.24.64-.14.26.09 1.66.78 1.94.93.29.14.48.21.55.33.07.12.07.69-.18 1.38Z" />
                    </svg>
                    <span>Agendar {mod.name}</span>
                  </a>

                  <button
                    type="button"
                    className="pub-btn pub-btn-ghost mod-fight-btn-detail"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedModId(mod.id);
                      setModalDetailModality(mod);
                    }}
                    title="Ver detalhes e requisitos"
                  >
                    <span>Detalhes</span>
                    <span>➔</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============ MESTRE KORINGA ============ */}
      <section className="pub-section pub-section-alt" id="mestre">
        <div className="public-wrap mestre-grid">
          <div className="mestre-visual">
            <div className="mestre-img-wrapper">
              <img src="/assets/img/mestre.jpg" alt="Mestre Koringa, professor do CT Koringa Fight Team" loading="lazy" />
            </div>
            <div className="mestre-badge-box">
              <small>Liderança & Tatame</small>
              <strong>MESTRE KORINGA</strong>
            </div>
          </div>

          <div className="mestre-info">
            <span className="public-badge badge-purple">Quem Comanda o Tatame</span>
            <h2>
              Liderança e Dedicação com o <span className="gradient-title">Mestre Koringa</span>
            </h2>
            <p>
              É ele quem conduz as aulas. Boxe, Muay Thai, Jiu-Jitsu e MMA — a mesma mão experiente que ajusta a guarda do iniciante no primeiro dia é a que desenha o plano de luta de quem sobe ao ringue.
            </p>
            <p>
              No CT Koringa ninguém é jogado no sparring sem preparo. A régua é a disciplina técnica, o clima é de acolhimento e respeito mútuo, e os resultados aparecem treino após treino.
            </p>

            <ul className="mestre-checklist">
              <li>
                <span className="mestre-checklist-icon">✓</span>
                Aulas conduzidas diretamente pelo mestre em todas as turmas
              </li>
              <li>
                <span className="mestre-checklist-icon">✓</span>
                Correção e acompanhamento individual dentro das aulas coletivas
              </li>
              <li>
                <span className="mestre-checklist-icon">✓</span>
                Atletas formados e preparados para eventos amadores e profissionais
              </li>
              <li>
                <span className="mestre-checklist-icon">✓</span>
                Ambiente respeitoso e familiar para todas as idades
              </li>
            </ul>

            <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap' }}>
              <a
                className="pub-btn pub-btn-neon"
                href="https://wa.me/message/GPEABUU6M7QJJ1"
                target="_blank"
                rel="noopener noreferrer"
              >
                Falar com o Mestre
              </a>
              <a
                className="pub-btn pub-btn-ghost"
                href="https://www.instagram.com/ctkoringafightteam/"
                target="_blank"
                rel="noopener noreferrer"
              >
                Instagram do CT
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ============ PERSONAL VIP STRIP ============ */}
      <section className="pub-strip" id="personal">
        <div className="public-wrap pub-strip-inner">
          <div className="pub-strip-text">
            <span className="public-badge">Aulas Particulares</span>
            <h2>Seu Treino, Seus Horários, Seu Ritmo</h2>
            <p>
              O Personal de Luta com o Mestre Koringa se encaixa na sua rotina com atenção 100% dedicada aos seus objetivos físicos e técnicos.
            </p>
          </div>
          <a
            className="pub-btn pub-btn-neon pub-btn-lg"
            href="https://wa.me/message/GPEABUU6M7QJJ1"
            target="_blank"
            rel="noopener noreferrer"
          >
            Consultar Horários e Valores
          </a>
        </div>
      </section>

      {/* ============ COMO COMEÇAR ============ */}
      <section className="pub-section" id="comecar">
        <div className="public-wrap">
          <div className="section-head">
            <span className="public-badge badge-purple">Passo a Passo</span>
            <h2>É Muito Simples <span className="gradient-title">Começar</span></h2>
            <p>Você não precisa estar em forma ou ter experiência prévia. O primeiro passo é apenas aparecer.</p>
          </div>

          <div className="steps-grid">
            <div className="pub-card step-card">
              <span className="step-number">01</span>
              <h3>Chame no WhatsApp</h3>
              <p>Conte qual modalidade você gostaria de praticar e os melhores horários para a sua rotina semanal.</p>
            </div>

            <div className="pub-card step-card">
              <span className="step-number">02</span>
              <h3>Faça a Aula Experimental</h3>
              <p>Venha com uma roupa confortável e uma garrafinha de água. Fornecemos os equipamentos para a sua primeira aula.</p>
            </div>

            <div className="pub-card step-card">
              <span className="step-number">03</span>
              <h3>Evolua no Seu Ritmo</h3>
              <p>Escolha o seu plano, defina a sua frequência semanal e faça parte da família CT Koringa.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ============ GALERIA (DENTRO DO TATAME • SINCRONIZADO COM INSTAGRAM) ============ */}
      <section className="pub-section pub-section-alt" id="galeria">
        <div className="public-wrap">
          <div className="section-head">
            <div className="insta-sync-header">
              <a
                className="insta-live-pill"
                href="https://www.instagram.com/ctkoringafightteam/"
                target="_blank"
                rel="noopener noreferrer"
              >
                <span className="insta-live-dot"></span>
                {instaFeed?.profile.isLive ? 'Sincronizado com o Instagram' : 'Instagram'} &bull; @ctkoringafightteam
              </a>
            </div>
            <h2>Dentro do <span className="gradient-title">Tatame</span></h2>
            <p>
              Treino de verdade com atletas e alunos reais, puxado diretamente do feed do nosso Instagram. Clique nas fotos para ampliar ou abra o post original.
            </p>
          </div>

          <div className="pub-gallery-grid">
            {displayPosts.map((post, i) => (
              <div
                key={post.id || i}
                className={`gallery-card ${post.tall ? 'tall' : ''}`}
                onClick={() => setLightboxIndex(i)}
              >
                <div className="insta-card-badge">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                  </svg>
                  <span>{post.type === 'carousel' ? 'Carrossel' : 'Post'}</span>
                </div>
                <img src={post.imageUrl} alt={post.caption} loading="lazy" />
                <div className="gallery-overlay-street">
                  <p>{post.caption?.slice(0, 110)}...</p>
                  <div className="gallery-overlay-actions">
                    <button type="button" className="gallery-btn-action zoom">
                      🔍 Ampliar
                    </button>
                    <a
                      href={post.permalink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="gallery-btn-action insta"
                      onClick={(e) => e.stopPropagation()}
                    >
                      ↗ Ver no Instagram
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div style={{ textAlign: 'center', marginTop: '24px' }}>
            <a
              className="pub-btn pub-btn-ghost"
              href="https://www.instagram.com/ctkoringafightteam/"
              target="_blank"
              rel="noopener noreferrer"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
              </svg>
              <span>Seguir @ctkoringafightteam no Instagram</span>
            </a>
          </div>
        </div>
      </section>

      {/* ============ VÍDEOS (NO RITMO DA LUTA • REELS SINCRONIZADOS) ============ */}
      <section className="pub-section" id="videos">
        <div className="public-wrap">
          <div className="section-head">
            <span className="public-badge badge-purple">Reels & Treinos</span>
            <h2>No Ritmo da <span className="gradient-title">Luta</span></h2>
            <p>
              Acompanhe a adrenalina dos sparrings, técnicas de clinch e footwork carregados direto do Instagram oficial do CT Koringa.
            </p>
          </div>

          <div className="pub-videos-grid">
            {displayReels.map((reel) => (
              <div key={reel.id} className="pub-video-card">
                <iframe
                  src={reel.embedUrl || `https://www.instagram.com/reel/${reel.id}/embed/`}
                  title={reel.title || 'Reel oficial do CT Koringa Fight Team'}
                  loading="lazy"
                  allowFullScreen
                  scrolling="no"
                ></iframe>
                <div className="insta-reel-footer">
                  <span>{reel.views ? `👁️ ${reel.views} visualizações` : 'Reel Oficial'}</span>
                  <a href={reel.permalink} target="_blank" rel="noopener noreferrer">
                    Assistir Reel ↗
                  </a>
                </div>
              </div>
            ))}
          </div>

          <div style={{ textAlign: 'center', marginTop: '28px' }}>
            <a
              className="pub-btn pub-btn-ghost"
              href="https://www.instagram.com/ctkoringafightteam/reels/"
              target="_blank"
              rel="noopener noreferrer"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
              </svg>
              <span>Ver todos os Reels no Instagram</span>
            </a>
          </div>
        </div>
      </section>

      {/* ============ EVENTOS ============ */}
      <section className="pub-section pub-section-alt" id="eventos">
        <div className="public-wrap event-box">
          <div>
            <span className="public-badge">Time em Ação</span>
            <h2 style={{ fontSize: 'clamp(2rem, 3.5vw, 2.6rem)', fontWeight: 800, marginBottom: '18px' }}>
              Competições e <span className="gradient-title">Eventos Oficiais</span>
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '1.02rem', lineHeight: 1.65, marginBottom: '18px' }}>
              Quem busca o circuito competitivo encontra infraestrutura completa: preparação cardiovascular e técnica de alto nível, corner com o mestre e torcida unida no dia da luta.
            </p>
            <p style={{ color: 'var(--text-muted)', fontSize: '1.02rem', lineHeight: 1.65, marginBottom: '26px' }}>
              O CT marca presença constante nos grandes eventos da região, como o <b>SGP Fight Night</b>, levando atletas de destaque no Muay Thai, Jiu-Jitsu e MMA.
            </p>
            <a
              className="pub-btn pub-btn-neon"
              href="https://www.instagram.com/ctkoringafightteam/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Acompanhar Próximos Eventos
            </a>
          </div>

          <div className="event-media-wrap">
            <img src="/assets/img/post-06.jpg" alt="Cartaz de evento de luta do CT Koringa" loading="lazy" />
          </div>
        </div>
      </section>

      {/* ============ CONTATO ============ */}
      <section className="pub-section" id="contato">
        <div className="public-wrap">
          <div className="section-head">
            <span className="public-badge badge-purple">Localização</span>
            <h2>Onde nos <span className="gradient-title">Encontrar</span></h2>
            <p>Venha nos visitar em Pouso Alegre ou mande uma mensagem para marcar seu primeiro treino.</p>
          </div>

          <div className="contact-container">
            <div className="contact-cards-col">
              <div className="pub-card contact-card-item">
                <h3>📍 Endereço</h3>
                <p>
                  Av. Vereador Antônio da Costa Rios, 926<br />
                  Bairro São Geraldo &bull; Pouso Alegre &ndash; MG
                </p>
                <a
                  className="contact-link-route"
                  href="https://www.google.com/maps/search/?api=1&query=Avenida+Vereador+Ant%C3%B4nio+da+Costa+Rios%2C+926+-+S%C3%A3o+Geraldo%2C+Pouso+Alegre+-+MG"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Abrir no Google Maps &rarr;
                </a>
              </div>

              <div className="pub-card contact-card-item">
                <h3>⏰ Horários das Turmas</h3>
                <p>
                  Aulas de manhã, tarde e noite de segunda a sábado.<br />
                  Solicite a grade detalhada atualizada diretamente pelo WhatsApp.
                </p>
              </div>

              <div className="pub-card contact-card-item">
                <h3>💬 Contato Direto</h3>
                <ul className="contact-social-list">
                  <li>
                    <a href="https://wa.me/message/GPEABUU6M7QJJ1" target="_blank" rel="noopener noreferrer">
                      <span className="text-neon">WhatsApp:</span> Fale Conosco
                    </a>
                  </li>
                  <li>
                    <a href="https://www.instagram.com/ctkoringafightteam/" target="_blank" rel="noopener noreferrer">
                      <span className="text-purple">Instagram:</span> @ctkoringafightteam
                    </a>
                  </li>
                </ul>
              </div>
            </div>

            <div className="contact-map-frame">
              <iframe
                title="Mapa do CT Koringa"
                src="https://www.google.com/maps?q=Avenida%20Vereador%20Ant%C3%B4nio%20da%20Costa%20Rios%2C%20926%20-%20S%C3%A3o%20Geraldo%2C%20Pouso%20Alegre%20-%20MG&output=embed"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              ></iframe>
            </div>
          </div>
        </div>
      </section>

      {/* ============ CTA FINAL ============ */}
      <section className="pub-cta-final">
        <div className="public-wrap">
          <div className="cta-box-glow">
            <h2>A Primeira Aula é o Seu Primeiro Round.</h2>
            <p>Dê o primeiro passo rumo à sua melhor versão física e mental com a gente.</p>
            <a
              className="pub-btn pub-btn-neon pub-btn-lg"
              href="https://wa.me/message/GPEABUU6M7QJJ1"
              target="_blank"
              rel="noopener noreferrer"
            >
              Agendar Minha Aula Agora
            </a>
          </div>
        </div>
      </section>

      {/* ============ FOOTER ============ */}
      <footer className="pub-footer">
        <div className="public-wrap pub-footer-grid">
          <div className="pub-footer-brand">
            <div className="pub-brand" style={{ pointerEvents: 'none' }}>
              <div className="pub-brand-logo">
                <img src="/assets/img/logo-150.jpg" alt="Logo CT Koringa" />
              </div>
              <div className="pub-brand-text">
                <strong>CT KORINGA</strong>
                <small>FIGHT TEAM</small>
              </div>
            </div>
            <p>
              Centro de Treinamento especializado em Boxe, Muay Thai, Jiu-Jitsu e MMA em Pouso Alegre/MG. Disciplina, respeito e evolução para todos os níveis.
            </p>
          </div>

          <div className="pub-footer-col">
            <h4>Navegação</h4>
            <ul>
              <li><a href="#modalidades">Modalidades</a></li>
              <li><a href="#mestre">Mestre Koringa</a></li>
              <li><a href="#personal">Aulas de Personal</a></li>
              <li><a href="#galeria">Galeria de Fotos</a></li>
              <li><a href="#contato">Localização</a></li>
            </ul>
          </div>

          <div className="pub-footer-col">
            <h4>Acesso Rápido</h4>
            <ul>
              <li>
                <a
                  href="#admin"
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenAdmin();
                  }}
                  style={{ color: '#c084fc', display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600 }}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                    <polyline points="10 17 15 12 10 7" />
                    <line x1="15" y1="12" x2="3" y2="12" />
                  </svg>
                  Login
                </a>
              </li>
              <li><a href="https://wa.me/message/GPEABUU6M7QJJ1" target="_blank" rel="noopener noreferrer">Falar no WhatsApp</a></li>
              <li><a href="https://www.instagram.com/ctkoringafightteam/" target="_blank" rel="noopener noreferrer">Instagram Oficial</a></li>
            </ul>
          </div>
        </div>

        <div className="public-wrap pub-footer-bottom">
          <span>&copy; {new Date().getFullYear()} CT Koringa Fight Team. Todos os direitos reservados.</span>
          <span className="pub-footer-legal">
            <a href="#privacidade" onClick={(e) => { e.preventDefault(); openLegal('privacidade'); }}>Política de Privacidade</a>
            <span aria-hidden="true"> • </span>
            <a href="#termos" onClick={(e) => { e.preventDefault(); openLegal('termos'); }}>Termos de Uso</a>
          </span>
          <span>
            Desenvolvido por <span style={{ color: '#c084fc', fontWeight: 600 }}>LEB TECH CO</span>
          </span>
        </div>
      </footer>

      {legalDoc && <LegalModal doc={legalDoc} onClose={closeLegal} onSwitch={openLegal} />}

      {/* Botão Flutuante do WhatsApp */}
      <a
        className="pub-wa-float"
        href="https://wa.me/message/GPEABUU6M7QJJ1"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Falar no WhatsApp"
      >
        <svg viewBox="0 0 24 24">
          <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm5.8 14.06c-.25.69-1.44 1.33-1.98 1.38-.53.05-1.02.24-3.44-.72-2.9-1.14-4.73-4.1-4.87-4.29-.14-.19-1.16-1.54-1.16-2.94 0-1.4.73-2.09.99-2.37.26-.29.57-.36.76-.36l.55.01c.17 0 .41-.07.64.49.24.58.81 2 .88 2.15.07.14.12.31.02.5-.09.19-.14.31-.28.48l-.42.49c-.14.14-.28.29-.12.57.16.29.71 1.17 1.52 1.89 1.04.93 1.92 1.22 2.2 1.36.28.14.44.12.6-.07.17-.19.7-.81.88-1.09.19-.29.38-.24.64-.14.26.09 1.66.78 1.94.93.29.14.48.21.55.33.07.12.07.69-.18 1.38Z" />
        </svg>
      </a>

      {/* Lightbox Modal */}
      {lightboxIndex !== null && displayPosts[lightboxIndex] && (
        <div className="pub-lightbox" onClick={() => setLightboxIndex(null)}>
          <button
            className="lb-btn-close"
            onClick={(e) => {
              e.stopPropagation();
              setLightboxIndex(null);
            }}
            aria-label="Fechar"
          >
            &times;
          </button>
          <button
            className="lb-btn-nav lb-btn-prev"
            onClick={(e) => {
              e.stopPropagation();
              setLightboxIndex((prev) => (prev! - 1 + displayPosts.length) % displayPosts.length);
            }}
            aria-label="Anterior"
          >
            &#8249;
          </button>
          <img
            src={displayPosts[lightboxIndex].imageUrl}
            alt={displayPosts[lightboxIndex].caption || 'Foto do CT Koringa'}
            onClick={(e) => e.stopPropagation()}
          />
          <button
            className="lb-btn-nav lb-btn-next"
            onClick={(e) => {
              e.stopPropagation();
              setLightboxIndex((prev) => (prev! + 1) % displayPosts.length);
            }}
            aria-label="Próxima"
          >
            &#8250;
          </button>
        </div>
      )}

      {/* Modal de Detalhes da Modalidade com Ação Direta */}
      {modalDetailModality && (
        <div className="mod-detail-modal-backdrop" onClick={() => setModalDetailModality(null)}>
          <div
            className="mod-detail-modal-card"
            style={{ borderColor: `${modalDetailModality.color}88` }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="mod-detail-modal-close"
              onClick={() => setModalDetailModality(null)}
              aria-label="Fechar modal"
            >
              &times;
            </button>

            <div className="mod-detail-modal-head">
              <span
                className="mod-fight-card-badge"
                style={{
                  background: `${modalDetailModality.color}20`,
                  color: modalDetailModality.color,
                  borderColor: `${modalDetailModality.color}60`,
                }}
              >
                {modalDetailModality.badge}
              </span>
              <div className="mod-detail-modal-icon" style={{ color: modalDetailModality.color }}>
                {modalDetailModality.iconSvg}
              </div>
              <h3>{modalDetailModality.title}</h3>
              <p className="mod-detail-modal-tagline" style={{ color: modalDetailModality.color }}>
                &ldquo;{modalDetailModality.tagline}&rdquo;
              </p>
            </div>

            <div className="mod-detail-modal-body">
              <p className="mod-detail-modal-desc">{modalDetailModality.desc}</p>

              <div className="mod-detail-modal-grid">
                <div className="mod-detail-box">
                  <strong>👥 Para quem é indicado:</strong>
                  <p>{modalDetailModality.indicadoPara}</p>
                </div>
                <div className="mod-detail-box">
                  <strong>🥊 Equipamentos utilizados:</strong>
                  <p>{modalDetailModality.equipamentos.join(', ')}</p>
                </div>
              </div>

              <div className="mod-detail-stats-row">
                <div className="mod-stat-chip">
                  <small>Gasto Calórico Médio</small>
                  <strong style={{ color: '#00ff87' }}>{modalDetailModality.stats.cardio}</strong>
                </div>
                <div className="mod-stat-chip">
                  <small>Técnica & Precisão</small>
                  <strong style={{ color: modalDetailModality.color }}>{modalDetailModality.stats.tecnica}%</strong>
                </div>
                <div className="mod-stat-chip">
                  <small>Velocidade & Reflexos</small>
                  <strong style={{ color: modalDetailModality.color }}>{modalDetailModality.stats.velocidade}%</strong>
                </div>
                <div className="mod-stat-chip">
                  <small>Defesa Pessoal</small>
                  <strong style={{ color: modalDetailModality.color }}>{modalDetailModality.stats.defesaPessoal}%</strong>
                </div>
              </div>

              <div style={{ marginTop: '16px' }}>
                <strong style={{ fontSize: '0.82rem', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Fundamentos & Técnicas Trabalhadas:
                </strong>
                <div className="martial-arsenal-cloud" style={{ marginTop: '8px' }}>
                  {modalDetailModality.arsenal.map((item, idx) => (
                    <span key={idx} className="martial-arsenal-chip" style={{ borderColor: `${modalDetailModality.color}40` }}>
                      ✓ {item}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="mod-detail-modal-footer">
              <a
                className="pub-btn pub-btn-neon pub-btn-lg"
                href={`https://wa.me/message/GPEABUU6M7QJJ1?text=${encodeURIComponent(modalDetailModality.whatsMsg)}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flex: 1, justifyContent: 'center' }}
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm5.8 14.06c-.25.69-1.44 1.33-1.98 1.38-.53.05-1.02.24-3.44-.72-2.9-1.14-4.73-4.1-4.87-4.29-.14-.19-1.16-1.54-1.16-2.94 0-1.4.73-2.09.99-2.37.26-.29.57-.36.76-.36l.55.01c.17 0 .41-.07.64.49.24.58.81 2 .88 2.15.07.14.12.31.02.5-.09.19-.14.31-.28.48l-.42.49c-.14.14-.28.29-.12.57.16.29.71 1.17 1.52 1.89 1.04.93 1.92 1.22 2.2 1.36.28.14.44.12.6-.07.17-.19.7-.81.88-1.09.19-.29.38-.24.64-.14.26.09 1.66.78 1.94.93.29.14.48.21.55.33.07.12.07.69-.18 1.38Z" />
                </svg>
                <span>Agendar Aula de {modalDetailModality.name} no WhatsApp</span>
              </a>

              <button
                type="button"
                className="pub-btn pub-btn-ghost"
                onClick={() => setModalDetailModality(null)}
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
