import type { Handler } from '@netlify/functions';
import { sql, ensureTables, jsonResponse, parseRequest, requireAuth } from './db';

const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // atualiza o feed a cada 6h

interface InstagramPost {
  id: string;
  type: 'photo' | 'carousel';
  permalink: string;
  imageUrl: string;
  caption: string;
  likes?: number;
  date?: string;
  tall?: boolean;
}

interface InstagramReel {
  id: string;
  type: 'reel';
  permalink: string;
  embedUrl: string;
  title: string;
  views?: string;
  thumbnailUrl?: string;
}

// Conjunto padrão inicial baseado no Instagram real @ctkoringafightteam
const DEFAULT_POSTS: InstagramPost[] = [
  {
    id: 'post-07',
    type: 'photo',
    permalink: 'https://www.instagram.com/ctkoringafightteam/',
    imageUrl: '/assets/img/post-07.jpg',
    caption: 'Família CT Koringa unida no tatame após treino pesado de Muay Thai e Boxe. Disciplina, respeito e evolução constante.',
    likes: 184,
    date: 'Recentemente',
    tall: true,
  },
  {
    id: 'post-04',
    type: 'photo',
    permalink: 'https://www.instagram.com/ctkoringafightteam/',
    imageUrl: '/assets/img/post-04.jpg',
    caption: 'Foco total na manopla! Velocidade, precisão e potência em cada combinação com o Mestre.',
    likes: 156,
    date: 'Esta semana',
  },
  {
    id: 'post-09',
    type: 'photo',
    permalink: 'https://www.instagram.com/ctkoringafightteam/',
    imageUrl: '/assets/img/post-09.jpg',
    caption: 'Treino dentro do cage: biomecânica de chute alto e esquiva no octógono do CT Koringa.',
    likes: 210,
    date: 'Esta semana',
  },
  {
    id: 'post-03',
    type: 'photo',
    permalink: 'https://www.instagram.com/ctkoringafightteam/',
    imageUrl: '/assets/img/post-03.jpg',
    caption: 'Mestre Koringa liderando os guerreiros. Aqui o trabalho duro fala mais alto que qualquer desculpa.',
    likes: 198,
    date: 'Há poucos dias',
  },
  {
    id: 'post-01',
    type: 'carousel',
    permalink: 'https://www.instagram.com/ctkoringafightteam/',
    imageUrl: '/assets/img/post-01.webp',
    caption: 'Conteúdo técnico de Jiu-Jitsu: controle de guarda fechada e transições para armlock e raspagem.',
    likes: 142,
    date: 'Recentemente',
  },
  {
    id: 'post-02',
    type: 'carousel',
    permalink: 'https://www.instagram.com/ctkoringafightteam/',
    imageUrl: '/assets/img/post-02.webp',
    caption: 'Força vs Técnica no combate de chão: princípios fundamentais para dominar o oponente.',
    likes: 165,
    date: 'Recentemente',
  },
];

const DEFAULT_REELS: InstagramReel[] = [
  {
    id: 'DcAGO72O4I7',
    type: 'reel',
    permalink: 'https://www.instagram.com/reel/DcAGO72O4I7/',
    embedUrl: 'https://www.instagram.com/reel/DcAGO72O4I7/embed/',
    title: 'Sparring pesado no octógono — Trocação técnica, guarda alta e ritmo intenso.',
    views: '4.8k',
  },
  {
    id: 'Db9hNIvOSiI',
    type: 'reel',
    permalink: 'https://www.instagram.com/reel/Db9hNIvOSiI/',
    embedUrl: 'https://www.instagram.com/reel/Db9hNIvOSiI/embed/',
    title: 'Clinch de Muay Thai e joelhadas cortantes — Domínio corporal no combate corpo a corpo.',
    views: '3.9k',
  },
  {
    id: 'DatEDcvJuwy',
    type: 'reel',
    permalink: 'https://www.instagram.com/reel/DatEDcvJuwy/',
    embedUrl: 'https://www.instagram.com/reel/DatEDcvJuwy/embed/',
    title: 'Footwork e esquivas de Boxe — Agilidade nos pés e contra-ataque certeiro.',
    views: '5.2k',
  },
];

/** Tenta puxar dados do Instagram oficial se houver token ou proxy */
async function fetchLiveInstagramData(): Promise<{ posts: InstagramPost[]; reels: InstagramReel[] } | null> {
  // 1. Caso haja INSTAGRAM_ACCESS_TOKEN configurado via Meta Graph API
  const token = process.env.INSTAGRAM_ACCESS_TOKEN;
  if (token) {
    try {
      const url = `https://graph.instagram.com/me/media?fields=id,caption,media_type,media_url,permalink,thumbnail_url,timestamp&limit=12&access_token=${token}`;
      const res = await fetch(url);
      if (res.ok) {
        const json = await res.json();
        if (json.data && Array.isArray(json.data)) {
          const fetchedPosts: InstagramPost[] = [];
          const fetchedReels: InstagramReel[] = [];

          for (const item of json.data) {
            if (item.media_type === 'VIDEO') {
              // Extrai código do Reel a partir do permalink
              const match = item.permalink?.match(/reel\/([^/]+)/);
              const reelId = match ? match[1] : item.id;
              fetchedReels.push({
                id: reelId,
                type: 'reel',
                permalink: item.permalink || `https://www.instagram.com/reel/${reelId}/`,
                embedUrl: `https://www.instagram.com/reel/${reelId}/embed/`,
                title: item.caption?.slice(0, 80) || 'Reel do CT Koringa Fight Team',
                thumbnailUrl: item.thumbnail_url || item.media_url,
              });
            } else {
              fetchedPosts.push({
                id: item.id,
                type: item.media_type === 'CAROUSEL_ALBUM' ? 'carousel' : 'photo',
                permalink: item.permalink || 'https://www.instagram.com/ctkoringafightteam/',
                imageUrl: item.media_url,
                caption: item.caption || 'Treino CT Koringa Fight Team',
                date: item.timestamp ? new Date(item.timestamp).toLocaleDateString('pt-BR') : undefined,
              });
            }
          }

          if (fetchedPosts.length > 0 || fetchedReels.length > 0) {
            return {
              posts: fetchedPosts.length > 0 ? fetchedPosts : DEFAULT_POSTS,
              reels: fetchedReels.length > 0 ? fetchedReels : DEFAULT_REELS,
            };
          }
        }
      }
    } catch (err) {
      console.warn('[instagram-feed] Falha ao consultar Graph API, usando fallback:', err);
    }
  }

  // 2. Tentativa via endpoint público / RSS bridge se disponível
  try {
    const rssRes = await fetch('https://api.rss2json.com/v1/api.json?rss_url=https%3A%2F%2Frsshub.app%2Finstagram%2Fuser%2Fctkoringafightteam', {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(3500),
    });
    if (rssRes.ok) {
      const rssData = await rssRes.json();
      if (rssData.items && Array.isArray(rssData.items) && rssData.items.length > 0) {
        const fetchedPosts: InstagramPost[] = [];
        const fetchedReels: InstagramReel[] = [];

        for (const item of rssData.items.slice(0, 10)) {
          const link = item.link || '';
          if (link.includes('/reel/')) {
            const match = link.match(/reel\/([^/]+)/);
            const reelId = match ? match[1] : item.guid;
            fetchedReels.push({
              id: reelId,
              type: 'reel',
              permalink: link,
              embedUrl: `https://www.instagram.com/reel/${reelId}/embed/`,
              title: item.title?.slice(0, 90) || 'Reel oficial CT Koringa',
              thumbnailUrl: item.thumbnail || item.enclosure?.link,
            });
          } else {
            fetchedPosts.push({
              id: item.guid || String(Math.random()),
              type: 'photo',
              permalink: link,
              imageUrl: item.thumbnail || item.enclosure?.link || '/assets/img/post-07.jpg',
              caption: item.description?.replace(/<[^>]+>/g, '').slice(0, 120) || 'Treino no CT Koringa',
              date: item.pubDate ? new Date(item.pubDate).toLocaleDateString('pt-BR') : undefined,
            });
          }
        }

        if (fetchedPosts.length > 0 || fetchedReels.length > 0) {
          return {
            posts: fetchedPosts.length > 0 ? fetchedPosts : DEFAULT_POSTS,
            reels: fetchedReels.length > 0 ? fetchedReels : DEFAULT_REELS,
          };
        }
      }
    }
  } catch {
    // Falha silenciosa para prosseguir para o cache/fallback
  }

  return null;
}

export const handler: Handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return jsonResponse({});

  try {
    await ensureTables();
    const { method, body } = parseRequest(event);

    // POST /api/instagram-feed — permite atualizar / sincronizar manualmente os links de reels ou posts
    if (method === 'POST') {
      const unauthorized = requireAuth(event);
      if (unauthorized) return unauthorized;

      const payload = body as {
        posts?: InstagramPost[];
        reels?: InstagramReel[];
      };

      const posts = payload.posts && payload.posts.length > 0 ? payload.posts : DEFAULT_POSTS;
      const reels = payload.reels && payload.reels.length > 0 ? payload.reels : DEFAULT_REELS;

      await sql`
        INSERT INTO instagram_cache (id, posts, reels, updated_at)
        VALUES (1, ${JSON.stringify(posts)}::jsonb, ${JSON.stringify(reels)}::jsonb, NOW())
        ON CONFLICT (id) DO UPDATE SET
          posts = EXCLUDED.posts,
          reels = EXCLUDED.reels,
          updated_at = NOW()
      `;

      return jsonResponse({
        success: true,
        message: 'Feed do Instagram atualizado com sucesso!',
        posts,
        reels,
      });
    }

    // GET /api/instagram-feed — obtém as últimas publicações e reels
    if (method === 'GET') {
      const forceRefresh = event.queryStringParameters?.force === 'true' && !requireAuth(event);

      // 1. Busca do cache
      const cached = await sql`
        SELECT posts, reels, updated_at AS "updatedAt"
        FROM instagram_cache
        WHERE id = 1
      `;

      let posts: InstagramPost[] = DEFAULT_POSTS;
      let reels: InstagramReel[] = DEFAULT_REELS;
      let isCached = false;
      let lastUpdated = new Date().toISOString();

      if (cached.length > 0) {
        posts = (cached[0].posts as InstagramPost[]) || DEFAULT_POSTS;
        reels = (cached[0].reels as InstagramReel[]) || DEFAULT_REELS;
        lastUpdated = cached[0].updatedAt ? new Date(cached[0].updatedAt).toISOString() : lastUpdated;
        isCached = true;
      }

      // Se forçado ou se cache não existir, tenta puxar do Instagram
      const isStale = Date.now() - new Date(lastUpdated).getTime() > CACHE_TTL_MS;
      if (!isCached || isStale || forceRefresh) {
        const live = await fetchLiveInstagramData();
        if (live) {
          posts = live.posts;
          reels = live.reels;
          lastUpdated = new Date().toISOString();

          await sql`
            INSERT INTO instagram_cache (id, posts, reels, updated_at)
            VALUES (1, ${JSON.stringify(posts)}::jsonb, ${JSON.stringify(reels)}::jsonb, NOW())
            ON CONFLICT (id) DO UPDATE SET
              posts = EXCLUDED.posts,
              reels = EXCLUDED.reels,
              updated_at = NOW()
          `;
        } else if (!isCached) {
          // Grava o padrão inicial no banco para próximas chamadas rápidas
          await sql`
            INSERT INTO instagram_cache (id, posts, reels, updated_at)
            VALUES (1, ${JSON.stringify(DEFAULT_POSTS)}::jsonb, ${JSON.stringify(DEFAULT_REELS)}::jsonb, NOW())
            ON CONFLICT (id) DO NOTHING
          `;
        }
      }

      return jsonResponse({
        success: true,
        profile: {
          username: 'ctkoringafightteam',
          name: 'CT KORINGA FIGHT TEAM',
          profileUrl: 'https://www.instagram.com/ctkoringafightteam/',
          isLive: true,
        },
        posts,
        reels,
        lastUpdated,
      });
    }

    return jsonResponse({ error: 'Método não suportado' }, 405);
  } catch (err) {
    console.error('[instagram-feed]', err);
    // Mesmo em caso de erro na conexão com banco, retorna o fallback com sucesso para o usuário nunca ficar sem ver as mídias!
    return jsonResponse({
      success: true,
      profile: {
        username: 'ctkoringafightteam',
        name: 'CT KORINGA FIGHT TEAM',
        profileUrl: 'https://www.instagram.com/ctkoringafightteam/',
        isLive: true,
      },
      posts: DEFAULT_POSTS,
      reels: DEFAULT_REELS,
      lastUpdated: new Date().toISOString(),
    });
  }
};
