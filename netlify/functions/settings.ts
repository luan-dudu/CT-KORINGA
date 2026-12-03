import type { Handler } from '@netlify/functions';
import { sql, ensureTables, jsonResponse, parseRequest, requireAuth } from './db';

/** Chaves que o painel pode ler/gravar */
const ALLOWED = ['geminiApiKey', 'geminiModel'] as const;
type Key = (typeof ALLOWED)[number];

// GET/POST /api/settings — configurações do sistema (somente admin logado)
export const handler: Handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return jsonResponse({});

  const unauthorized = requireAuth(event);
  if (unauthorized) return unauthorized;

  try {
    await ensureTables();
    const { method, body } = parseRequest(event);

    if (method === 'GET') {
      const rows = await sql`SELECT key, value FROM app_settings WHERE key = ANY(${ALLOWED as unknown as string[]})`;
      const out: Record<string, string | null> = { geminiApiKey: null, geminiModel: null };
      for (const r of rows) out[r.key] = r.value;
      // Permite definir a chave também pela variável de ambiente do Netlify
      if (!out.geminiApiKey && process.env.GEMINI_API_KEY) out.geminiApiKey = process.env.GEMINI_API_KEY;
      return jsonResponse(out);
    }

    if (method === 'POST') {
      for (const key of ALLOWED) {
        if (!(key in body)) continue;
        const raw = (body as Record<Key, unknown>)[key];
        const value = typeof raw === 'string' && raw.trim() ? raw.trim().slice(0, 300) : null;
        await sql`
          INSERT INTO app_settings (key, value, updated_at) VALUES (${key}, ${value}, NOW())
          ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
        `;
      }
      return jsonResponse({ success: true });
    }

    return jsonResponse({ error: 'Método não suportado' }, 405);
  } catch (err) {
    console.error('[settings]', err);
    return jsonResponse({ error: 'Erro interno do servidor' }, 500);
  }
};
