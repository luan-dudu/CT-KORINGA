import { API_BASE } from '../platform';
export interface InstagramPost {
  id: string;
  type: 'photo' | 'carousel';
  permalink: string;
  imageUrl: string;
  caption: string;
  likes?: number;
  date?: string;
  tall?: boolean;
}

export interface InstagramReel {
  id: string;
  type: 'reel';
  permalink: string;
  embedUrl: string;
  title: string;
  views?: string;
  thumbnailUrl?: string;
}

export interface InstagramFeedResponse {
  success: boolean;
  profile: {
    username: string;
    name: string;
    profileUrl: string;
    isLive: boolean;
  };
  posts: InstagramPost[];
  reels: InstagramReel[];
  lastUpdated?: string;
}

export const getInstagramFeed = async (force = false): Promise<InstagramFeedResponse> => {
  const url = force ? `${API_BASE}/instagram-feed?force=true` : `${API_BASE}/instagram-feed`;
  const res = await fetch(url).catch(() => null);
  if (!res || !res.ok) {
    // Retorno de contingência caso a rota esteja offline
    return {
      success: true,
      profile: {
        username: 'ctkoringafightteam',
        name: 'CT KORINGA FIGHT TEAM',
        profileUrl: 'https://www.instagram.com/ctkoringafightteam/',
        isLive: true,
      },
      posts: [
        {
          id: 'post-07',
          type: 'photo',
          permalink: 'https://www.instagram.com/ctkoringafightteam/',
          imageUrl: '/assets/img/post-07.jpg',
          caption: 'Família CT Koringa reunida no tatame. Treino pesado com atletas e alunos reais.',
          likes: 184,
          tall: true,
        },
        {
          id: 'post-04',
          type: 'photo',
          permalink: 'https://www.instagram.com/ctkoringafightteam/',
          imageUrl: '/assets/img/post-04.jpg',
          caption: 'Manopla e velocidade no Muay Thai com o Mestre.',
          likes: 156,
        },
        {
          id: 'post-09',
          type: 'photo',
          permalink: 'https://www.instagram.com/ctkoringafightteam/',
          imageUrl: '/assets/img/post-09.jpg',
          caption: 'Biomecânica de chute alto dentro do octógono oficial.',
          likes: 210,
        },
        {
          id: 'post-03',
          type: 'photo',
          permalink: 'https://www.instagram.com/ctkoringafightteam/',
          imageUrl: '/assets/img/post-03.jpg',
          caption: 'Mestre Koringa liderando a tropa.',
          likes: 198,
        },
        {
          id: 'post-01',
          type: 'carousel',
          permalink: 'https://www.instagram.com/ctkoringafightteam/',
          imageUrl: '/assets/img/post-01.webp',
          caption: 'Técnica de Jiu-Jitsu: guarda fechada e finalização.',
          likes: 142,
        },
        {
          id: 'post-02',
          type: 'carousel',
          permalink: 'https://www.instagram.com/ctkoringafightteam/',
          imageUrl: '/assets/img/post-02.webp',
          caption: 'Força vs Técnica no combate de chão.',
          likes: 165,
        },
      ],
      reels: [
        {
          id: 'DcAGO72O4I7',
          type: 'reel',
          permalink: 'https://www.instagram.com/reel/DcAGO72O4I7/',
          embedUrl: 'https://www.instagram.com/reel/DcAGO72O4I7/embed/',
          title: 'Sparring no Octógono — Trocação técnica e ritmo intenso.',
          views: '4.8k',
        },
        {
          id: 'Db9hNIvOSiI',
          type: 'reel',
          permalink: 'https://www.instagram.com/reel/Db9hNIvOSiI/',
          embedUrl: 'https://www.instagram.com/reel/Db9hNIvOSiI/embed/',
          title: 'Clinch de Muay Thai e joelhadas cortantes.',
          views: '3.9k',
        },
        {
          id: 'DatEDcvJuwy',
          type: 'reel',
          permalink: 'https://www.instagram.com/reel/DatEDcvJuwy/',
          embedUrl: 'https://www.instagram.com/reel/DatEDcvJuwy/embed/',
          title: 'Footwork e esquivas de Boxe — Agilidade nos pés.',
          views: '5.2k',
        },
      ],
    };
  }

  return (await res.json()) as InstagramFeedResponse;
};
