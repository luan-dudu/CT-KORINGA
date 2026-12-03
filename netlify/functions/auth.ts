import type { Handler } from '@netlify/functions';
import { timingSafeEqual } from 'node:crypto';
import { jsonResponse, parseRequest, createToken } from './db';

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

// POST /api/auth — valida credenciais no servidor e devolve um token assinado
export const handler: Handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return jsonResponse({});

  const { method, body } = parseRequest(event);
  if (method !== 'POST') return jsonResponse({ error: 'Método não suportado' }, 405);

  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword) {
    return jsonResponse({ error: 'Login não configurado no servidor' }, 500);
  }

  const { email, password } = body as { email?: string; password?: string };
  const emailOk = safeEqual(String(email ?? '').trim().toLowerCase(), adminEmail.trim().toLowerCase());
  const passOk = safeEqual(String(password ?? ''), adminPassword);

  if (!emailOk || !passOk) {
    // Pequeno atraso para dificultar tentativa e erro
    await new Promise((r) => setTimeout(r, 600));
    return jsonResponse({ error: 'E-mail ou senha incorretos!' }, 401);
  }

  return jsonResponse({ token: createToken(adminEmail) });
};
