import type { Handler } from '@netlify/functions';
import { sql, ensureTables, jsonResponse, parseRequest, requireAuth, todayBR, isDemoRequest } from './db';

/** Chaves que o painel pode ler/gravar */
const ALLOWED = ['geminiApiKey', 'geminiModel'] as const;
type Key = (typeof ALLOWED)[number];

// GET/POST /api/settings — configurações do sistema (somente admin logado)
export const handler: Handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return jsonResponse({});

  let isAction = false;
  try {
    isAction = event.httpMethod === 'POST' && Boolean(JSON.parse(event.body || '{}').action);
  } catch {
    /* corpo inválido — tratado adiante */
  }
  const unauthorized = await requireAuth(event, isAction ? undefined : 'presenca');
  if (unauthorized) return unauthorized;

  try {
    await ensureTables();
    const { method, body } = parseRequest(event);

    if (method === 'GET') {
      const rows = await sql`SELECT key, value FROM app_settings WHERE key = ANY(${ALLOWED as unknown as string[]})`;
      const out: Record<string, string | null> = { geminiApiKey: null, geminiModel: null };
      for (const r of rows) out[r.key] = r.value;
      // Permite definir a chave também pela variável de ambiente do Netlify
      if (!out.geminiApiKey && !isDemoRequest() && process.env.GEMINI_API_KEY) out.geminiApiKey = process.env.GEMINI_API_KEY;
      return jsonResponse(out);
    }

    if (method === 'POST' && (body as { action?: string }).action) {
      // Controle diário do envio automático de cobranças no Telegram — fica no servidor
      // para que cada aparelho/navegador não reenvie as mesmas cobranças no mesmo dia.
      const action = (body as { action?: string }).action;
      const today = todayBR();
      if (action === 'claimTelegramNotify') {
        const rows = await sql`
          INSERT INTO app_settings (key, value, updated_at) VALUES ('telegramLastNotify', ${today}, NOW())
          ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
          WHERE app_settings.value IS DISTINCT FROM EXCLUDED.value
          RETURNING key
        `;
        return jsonResponse({ claimed: rows.length > 0, today });
      }
      if (action === 'releaseTelegramNotify') {
        await sql`UPDATE app_settings SET value = NULL, updated_at = NOW() WHERE key = 'telegramLastNotify' AND value = ${today}`;
        return jsonResponse({ success: true });
      }
      return jsonResponse({ error: 'Ação inválida' }, 400);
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
