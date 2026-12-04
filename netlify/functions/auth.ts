import type { Handler } from '@netlify/functions';
import { timingSafeEqual } from 'node:crypto';
import { sql, ensureTables, jsonResponse, parseRequest, createToken, verifyPassword, type Role } from './db';

const MAX_FAILURES = 8; // tentativas erradas por IP...
const WINDOW_MINUTES = 15; // ...dentro desta janela

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/** Contas aceitas: master (dono do sistema) e admin (recepção do CT), definidas nas variáveis de ambiente */
function accounts() {
  const list: { email: string; password: string; role: Role }[] = [];
  if (process.env.MASTER_EMAIL && process.env.MASTER_PASSWORD) {
    list.push({ email: process.env.MASTER_EMAIL, password: process.env.MASTER_PASSWORD, role: 'master' });
  }
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    list.push({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD, role: 'admin' });
  }
  // Demonstração (revisores Google Play / App Store): só enxerga o banco fictício
  if (process.env.DEMO_EMAIL && process.env.DEMO_PASSWORD && process.env.DEMO_DATABASE_URL) {
    list.push({ email: process.env.DEMO_EMAIL, password: process.env.DEMO_PASSWORD, role: 'demo' });
  }
  return list;
}

// POST /api/auth — valida credenciais no servidor e devolve um token assinado
export const handler: Handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return jsonResponse({});

  const { method, body } = parseRequest(event);
  if (method !== 'POST') return jsonResponse({ error: 'Método não suportado' }, 405);

  const list = accounts();

  try {
    await ensureTables();
    const ip =
      event.headers['x-nf-client-connection-ip'] ??
      event.headers['x-forwarded-for']?.split(',')[0]?.trim() ??
      'desconhecido';

    const [{ failures }] = await sql`
      SELECT COUNT(*)::int AS failures FROM login_attempts
      WHERE ip = ${ip} AND created_at > NOW() - make_interval(mins => ${WINDOW_MINUTES})
    `;
    if (failures >= MAX_FAILURES) {
      return jsonResponse({ error: `Muitas tentativas. Aguarde ${WINDOW_MINUTES} minutos e tente novamente.` }, 429);
    }

    const { email, password } = body as { email?: string; password?: string };
    const givenEmail = String(email ?? '').trim().toLowerCase();
    const givenPass = String(password ?? '');

    // Compara com todas as contas (tempo constante, sem revelar qual campo errou)
    let match: (typeof list)[number] | null = null;
    for (const acc of list) {
      const ok = safeEqual(givenEmail, acc.email.trim().toLowerCase()) && safeEqual(givenPass, acc.password);
      if (ok && !match) match = acc;
    }

    // Usuários criados no painel (perfis Administração, Professor, ...)
    if (!match && givenEmail) {
      const [u] = await sql`
        SELECT id, email, password_hash, ativo, token_version FROM panel_users WHERE email = ${givenEmail}
      `;
      if (u && u.ativo && verifyPassword(givenPass, String(u.password_hash))) {
        await sql`DELETE FROM login_attempts WHERE ip = ${ip}`;
        await sql`UPDATE panel_users SET last_login_at = NOW() WHERE id = ${u.id}`;
        const token = createToken(String(u.email), 'user', { uid: String(u.id), tv: Number(u.token_version) });
        return jsonResponse({ token, role: 'user' });
      }
    }

    if (!match) {
      await sql`INSERT INTO login_attempts (ip) VALUES (${ip})`;
      await sql`DELETE FROM login_attempts WHERE created_at < NOW() - INTERVAL '1 day'`;
      await new Promise((r) => setTimeout(r, 600));
      return jsonResponse({ error: 'E-mail ou senha incorretos!' }, 401);
    }

    await sql`DELETE FROM login_attempts WHERE ip = ${ip}`;
    return jsonResponse({ token: createToken(match.email, match.role), role: match.role });
  } catch (err) {
    console.error('[auth]', err);
    return jsonResponse({ error: 'Erro interno do servidor' }, 500);
  }
};
