/**
 * Conteúdo institucional do CT Koringa — compartilhado entre o site e o app.
 */
import React from 'react';
import type { InstagramPost, InstagramReel } from '../services/instagramService';

export const WHATSAPP_URL = 'https://wa.me/553591695650';
export const whatsappWithText = (text: string) => `${WHATSAPP_URL}?text=${encodeURIComponent(text)}`;
export const INSTAGRAM_URL = 'https://www.instagram.com/ctkoringafightteam/';
export const INSTAGRAM_REELS_URL = 'https://www.instagram.com/ctkoringafightteam/reels/';
export const ADDRESS_LINE_1 = 'Av. Vereador Antônio da Costa Rios, 926';
export const ADDRESS_LINE_2 = 'Bairro São Geraldo • Pouso Alegre – MG';
export const MAPS_URL =
  'https://www.google.com/maps/search/?api=1&query=Avenida+Vereador+Ant%C3%B4nio+da+Costa+Rios%2C+926+-+S%C3%A3o+Geraldo%2C+Pouso+Alegre+-+MG';
export const MAPS_EMBED_URL =
  'https://www.google.com/maps?q=Avenida%20Vereador%20Ant%C3%B4nio%20da%20Costa%20Rios%2C%20926%20-%20S%C3%A3o%20Geraldo%2C%20Pouso%20Alegre%20-%20MG&output=embed';

export interface Modality {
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

export const MODALIDADES_DATA: Modality[] = [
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

export const AUDIENCE_TAGS = [
  { id: 'Iniciantes', label: 'Iniciantes', emoji: '🌱', desc: 'Nunca lutou? Você aprende do zero com ritmo respeitado e acompanhamento paciente.' },
  { id: 'Adulto', label: 'Adulto', emoji: '🥊', desc: 'Condicionamento físico intenso, desestresse do dia a dia e defesa pessoal de alto nível.' },
  { id: 'Kids', label: 'Kids', emoji: '🥋', desc: 'Disciplina, autoconfiança, desenvolvimento motor e respeito para os pequenos.' },
  { id: 'Feminino', label: 'Feminino', emoji: '🔥', desc: 'Ambiente acolhedor e motivador para desenvolver técnica, queimar calorias e fortalecer o corpo.' },
  { id: 'Competição', label: 'Competição', emoji: '🏆', desc: 'Preparação física avançada, sparrings estratégicos, camp de luta e corner nos eventos.' },
];

/** Fotos exibidas quando o feed do Instagram não está disponível */
export const FALLBACK_POSTS: InstagramPost[] = [
  { id: '1', type: 'photo', permalink: 'https://www.instagram.com/ctkoringafightteam/', imageUrl: '/assets/img/post-07.jpg', caption: 'Turma do CT Koringa reunida no tatame', tall: true },
  { id: '2', type: 'photo', permalink: 'https://www.instagram.com/ctkoringafightteam/', imageUrl: '/assets/img/post-04.jpg', caption: 'Treino de Muay Thai com manopla' },
  { id: '3', type: 'photo', permalink: 'https://www.instagram.com/ctkoringafightteam/', imageUrl: '/assets/img/post-09.jpg', caption: 'Treino de chute dentro do octógono' },
  { id: '4', type: 'photo', permalink: 'https://www.instagram.com/ctkoringafightteam/', imageUrl: '/assets/img/post-03.jpg', caption: 'Mestre Koringa na academia' },
  { id: '5', type: 'carousel', permalink: 'https://www.instagram.com/ctkoringafightteam/', imageUrl: '/assets/img/post-01.webp', caption: 'Conteúdo técnico de Jiu-Jitsu: guarda fechada' },
  { id: '6', type: 'carousel', permalink: 'https://www.instagram.com/ctkoringafightteam/', imageUrl: '/assets/img/post-02.webp', caption: 'Conteúdo técnico de Jiu-Jitsu: força ou técnica' },
];

/** Reels exibidos quando o feed do Instagram não está disponível */
export const FALLBACK_REELS: InstagramReel[] = [
  { id: 'DcAGO72O4I7', type: 'reel', permalink: 'https://www.instagram.com/reel/DcAGO72O4I7/', embedUrl: 'https://www.instagram.com/reel/DcAGO72O4I7/embed/', title: 'Sparring pesado no octógono' },
  { id: 'Db9hNIvOSiI', type: 'reel', permalink: 'https://www.instagram.com/reel/Db9hNIvOSiI/', embedUrl: 'https://www.instagram.com/reel/Db9hNIvOSiI/embed/', title: 'Clinch de Muay Thai e joelhadas cortantes' },
  { id: 'DatEDcvJuwy', type: 'reel', permalink: 'https://www.instagram.com/reel/DatEDcvJuwy/', embedUrl: 'https://www.instagram.com/reel/DatEDcvJuwy/embed/', title: 'Footwork e esquivas de Boxe' },
];
