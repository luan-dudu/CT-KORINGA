import type { Handler } from '@netlify/functions';
import { sql, ensureTables, jsonResponse, parseRequest, requireAuth } from './db';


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

const MAX_POSTS = 7;
const MAX_REELS = 3;
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // atualiza o feed a cada 6h
const TOKEN_REFRESH_MS = 7 * 24 * 60 * 60 * 1000; // renova o token longo (60 dias) toda semana

const PROFILE = {
  username: 'ctkoringafightteam',
  name: 'CT KORINGA FIGHT TEAM',
  profileUrl: 'https://www.instagram.com/ctkoringafightteam/',
};

interface CacheRow {
  posts: InstagramPost[];
  reels: InstagramReel[];
  updatedAt: string | null;
  accessToken: string | null;
  tokenRefreshedAt: string | null;
  source: string;
  lastError: string | null;
}

async function readCache(): Promise<CacheRow | null> {
  const [row] = await sql`
    SELECT posts, reels, updated_at AS "updatedAt", access_token AS "accessToken",
           token_refreshed_at AS "tokenRefreshedAt", source, last_error AS "lastError"
    FROM instagram_cache WHERE id = 1
  `;
  return (row as CacheRow) ?? null;
}

async function writeCache(fields: { posts: InstagramPost[]; reels: InstagramReel[]; source: string; lastError?: string | null }) {
  await sql`
    INSERT INTO instagram_cache (id, posts, reels, source, last_error, updated_at)
    VALUES (1, ${JSON.stringify(fields.posts)}::jsonb, ${JSON.stringify(fields.reels)}::jsonb, ${fields.source}, ${fields.lastError ?? null}, NOW())
    ON CONFLICT (id) DO UPDATE SET
      posts = EXCLUDED.posts, reels = EXCLUDED.reels, source = EXCLUDED.source,
      last_error = EXCLUDED.last_error, updated_at = NOW()
  `;
}

/** Renova o token de longa duração do Instagram (válido por 60 dias) */
async function maybeRefreshToken(token: string, refreshedAt: string | null): Promise<string> {
  if (refreshedAt && Date.now() - new Date(refreshedAt).getTime() < TOKEN_REFRESH_MS) return token;
  try {
    const res = await fetch(
      `https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(token)}`,
      { signal: AbortSignal.timeout(8000) }
    );
    const json = await res.json();
    if (res.ok && json.access_token) {
      await sql`UPDATE instagram_cache SET access_token = ${json.access_token}, token_refreshed_at = NOW() WHERE id = 1`;
      return json.access_token as string;
    }
  } catch (err) {
    console.warn('[instagram-feed] Falha ao renovar token:', err);
  }
  return token;
}

/** Busca as últimas publicações pela API oficial do Instagram */
async function fetchFromInstagram(token: string): Promise<{ posts: InstagramPost[]; reels: InstagramReel[] }> {
  const url = `https://graph.instagram.com/me/media?fields=id,caption,media_type,media_url,permalink,thumbnail_url,timestamp&limit=30&access_token=${encodeURIComponent(token)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !Array.isArray(json.data)) {
    throw new Error(json?.error?.message || `Instagram respondeu ${res.status}`);
  }

  const posts: InstagramPost[] = [];
  const reels: InstagramReel[] = [];
  for (const item of json.data) {
    if (item.media_type === 'VIDEO') {
      if (reels.length >= MAX_REELS) continue;
      const match = item.permalink?.match(/\/(?:reel|p)\/([^/?]+)/);
      const code = match ? match[1] : item.id;
      reels.push({
        id: code,
        type: 'reel',
        permalink: item.permalink || `https://www.instagram.com/reel/${code}/`,
        embedUrl: `https://www.instagram.com/reel/${code}/embed/`,
        title: item.caption?.slice(0, 80) || 'Reel do CT Koringa Fight Team',
        thumbnailUrl: item.thumbnail_url || undefined,
      });
    } else if (item.media_url && posts.length < MAX_POSTS) {
      posts.push({
        id: item.id,
        type: item.media_type === 'CAROUSEL_ALBUM' ? 'carousel' : 'photo',
        permalink: item.permalink || PROFILE.profileUrl,
        imageUrl: item.media_url,
        caption: item.caption || 'Treino CT Koringa Fight Team',
        date: item.timestamp ? new Date(item.timestamp).toLocaleDateString('pt-BR') : undefined,
        tall: posts.length === 0,
      });
    }
  }
  if (posts.length === 0 && reels.length === 0) throw new Error('Nenhuma publicação retornada pelo Instagram');
  return { posts, reels };
}

/** Sincroniza com o Instagram (se houver token). Retorna o cache atualizado. */
async function sync(cache: CacheRow | null): Promise<CacheRow | null> {
  const token = cache?.accessToken || process.env.INSTAGRAM_ACCESS_TOKEN;
  if (!token) return cache;
  try {
    const fresh = await maybeRefreshToken(token, cache?.tokenRefreshedAt ?? null);
    const live = await fetchFromInstagram(fresh);
    await writeCache({
      posts: live.posts.length > 0 ? live.posts : cache?.posts ?? DEFAULT_POSTS,
      reels: live.reels.length > 0 ? live.reels : cache?.reels ?? DEFAULT_REELS,
      source: 'api',
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn('[instagram-feed] Falha ao sincronizar:', msg);
    // Mantém o conteúdo atual e registra o erro (também adia a próxima tentativa)
    await sql`UPDATE instagram_cache SET last_error = ${msg}, updated_at = NOW() WHERE id = 1`;
  }
  return readCache();
}

/** Normaliza um link de Reel/post colado pelo admin */
function reelFromLink(link: string, title?: string): InstagramReel | null {
  const match = link.match(/instagram\.com\/(?:[^/]+\/)?(?:reel|reels|p|tv)\/([A-Za-z0-9_-]+)/);
  if (!match) return null;
  const code = match[1];
  return {
    id: code,
    type: 'reel',
    permalink: `https://www.instagram.com/reel/${code}/`,
    embedUrl: `https://www.instagram.com/reel/${code}/embed/`,
    title: title?.trim() || 'Reel oficial do CT Koringa',
  };
}

function publicPayload(cache: CacheRow | null) {
  return {
    success: true,
    profile: { ...PROFILE, isLive: cache?.source === 'api' },
    posts: cache?.posts?.length ? cache.posts : DEFAULT_POSTS,
    reels: cache?.reels?.length ? cache.reels : DEFAULT_REELS,
    lastUpdated: cache?.updatedAt ? new Date(cache.updatedAt).toISOString() : new Date().toISOString(),
  };
}

export const handler: Handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return jsonResponse({});

  try {
    await ensureTables();
    const { method, body } = parseRequest(event);

    if (method === 'GET') {
      let cache = await readCache();
      if (!cache) {
        await writeCache({ posts: DEFAULT_POSTS, reels: DEFAULT_REELS, source: 'default' });
        cache = await readCache();
      }

      const isStale = !cache?.updatedAt || Date.now() - new Date(cache.updatedAt).getTime() > CACHE_TTL_MS;
      if (isStale) cache = await sync(cache);

      // Status completo para o painel admin
      if (event.queryStringParameters?.admin === '1') {
        const unauthorized = await requireAuth(event, 'instagram');
        if (unauthorized) return unauthorized;
        return jsonResponse({
          ...publicPayload(cache),
          source: cache?.source ?? 'default',
          hasToken: Boolean(cache?.accessToken || process.env.INSTAGRAM_ACCESS_TOKEN),
          lastError: cache?.lastError ?? null,
          tokenRefreshedAt: cache?.tokenRefreshedAt ?? null,
        });
      }

      return {
        ...jsonResponse(publicPayload(cache)),
        headers: { ...jsonResponse({}).headers, 'Cache-Control': 'public, max-age=300' },
      };
    }

    // POST — somente admin
    if (method === 'POST') {
      const unauthorized = await requireAuth(event, 'instagram');
      if (unauthorized) return unauthorized;

      const { action } = body as { action?: string };
      let cache = await readCache();
      if (!cache) {
        await writeCache({ posts: DEFAULT_POSTS, reels: DEFAULT_REELS, source: 'default' });
        cache = await readCache();
      }

      if (action === 'setToken') {
        const token = String((body as { token?: string }).token ?? '').trim();
        if (token.length < 20) return jsonResponse({ success: false, message: 'Token inválido.' }, 400);
        // Valida o token antes de salvar
        try {
          await fetchFromInstagram(token);
        } catch (err) {
          return jsonResponse({ success: false, message: `O Instagram recusou o token: ${err instanceof Error ? err.message : err}` }, 400);
        }
        await sql`UPDATE instagram_cache SET access_token = ${token}, token_refreshed_at = NULL WHERE id = 1`;
        await sync(await readCache());
        return jsonResponse({ success: true, message: 'Instagram conectado! O feed agora atualiza sozinho a cada 6h.' });
      }

      if (action === 'removeToken') {
        await sql`UPDATE instagram_cache SET access_token = NULL, token_refreshed_at = NULL, source = 'manual' WHERE id = 1`;
        return jsonResponse({ success: true, message: 'Conexão com o Instagram removida.' });
      }

      if (action === 'sync') {
        if (!cache?.accessToken && !process.env.INSTAGRAM_ACCESS_TOKEN) {
          return jsonResponse({ success: false, message: 'Conecte o Instagram (token) para sincronizar automaticamente.' });
        }
        const updated = await sync(cache);
        if (updated?.source === 'api' && !updated.lastError) {
          return jsonResponse({ success: true, message: 'Feed sincronizado com o Instagram!' });
        }
        return jsonResponse({ success: false, message: `Falha ao sincronizar: ${updated?.lastError ?? 'erro desconhecido'}` });
      }

      if (action === 'saveReels') {
        const links = (body as { reels?: { link: string; title?: string }[] }).reels ?? [];
        const reels = links.map((r) => reelFromLink(r.link, r.title)).filter((r): r is InstagramReel => r !== null).slice(0, MAX_REELS);
        if (reels.length === 0) return jsonResponse({ success: false, message: 'Nenhum link de Reel válido.' }, 400);
        await writeCache({ posts: cache?.posts ?? DEFAULT_POSTS, reels, source: cache?.source === 'api' ? 'api' : 'manual', lastError: cache?.lastError });
        return jsonResponse({ success: true, message: 'Reels atualizados no site!' });
      }

      if (action === 'reset') {
        await writeCache({ posts: DEFAULT_POSTS, reels: DEFAULT_REELS, source: 'default' });
        return jsonResponse({ success: true, message: 'Feed restaurado para o padrão.' });
      }

      return jsonResponse({ error: 'Ação inválida' }, 400);
    }

    return jsonResponse({ error: 'Método não suportado' }, 405);
  } catch (err) {
    console.error('[instagram-feed]', err);
    // Em caso de erro, o site público nunca fica sem mídias
    return jsonResponse(publicPayload(null));
  }
};
