import { neon } from '@neondatabase/serverless';
import { createHmac, timingSafeEqual, randomUUID } from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL environment variable is not set');
}

const mainSql = neon(process.env.DATABASE_URL);

/**
 * Banco de DEMONSTRAÇÃO (dados fictícios) — usado só por tokens com papel "demo"
 * (login dos revisores das lojas). Nunca enxerga os dados reais dos alunos.
 */
const demoSql = process.env.DEMO_DATABASE_URL ? neon(process.env.DEMO_DATABASE_URL) : null;
const dbContext = new AsyncLocalStorage<{ demo: boolean }>();

/** true quando a requisição atual veio de um login de demonstração */
export const isDemoRequest = (): boolean => Boolean(dbContext.getStore()?.demo && demoSql);
const currentSql = () => (isDemoRequest() ? demoSql! : mainSql);

/** Conexão do banco — aponta para o banco real ou para o de demonstração conforme o login */
export const sql = ((strings: TemplateStringsArray, ...values: unknown[]) =>
  currentSql()(strings, ...values)) as typeof mainSql;

/**
 * Cria todas as tabelas se ainda não existirem.
 * Chamado no início de cada function para garantir
 * que o schema está atualizado (migration automática).
 */
const tablesReady: Record<'main' | 'demo', Promise<void> | null> = { main: null, demo: null };

/** Executa as migrations apenas uma vez por instância da function (cold start). */
export function ensureTables(): Promise<void> {
  const key = isDemoRequest() ? 'demo' : 'main';
  if (!tablesReady[key]) {
    tablesReady[key] = createTables().catch((err) => {
      tablesReady[key] = null;
      throw err;
    });
  }
  return tablesReady[key]!;
}

async function createTables(): Promise<void> {
  await sql`
    CREATE TABLE IF NOT EXISTS students (
      id                    TEXT PRIMARY KEY,
      nome                  TEXT          NOT NULL,
      telefone              TEXT          NOT NULL,
      data_cadastro         DATE          NOT NULL,
      plano                 TEXT          NOT NULL,
      valor_mensalidade     NUMERIC(10,2) NOT NULL,
      dia_vencimento        SMALLINT      NOT NULL,
      data_ultimo_pagamento DATE,
      status                TEXT          NOT NULL DEFAULT 'Ativo',
      modalidades           TEXT[]        NOT NULL DEFAULT '{}',
      foto                  TEXT,
      contrato_url          TEXT,
      contrato_nome         TEXT,
      created_at            TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
      updated_at            TIMESTAMPTZ   NOT NULL DEFAULT NOW()
    )
  `;

  // Migrações idempotentes para bases de dados já criadas
  await sql`ALTER TABLE students ADD COLUMN IF NOT EXISTS foto TEXT;`;
  await sql`ALTER TABLE students ADD COLUMN IF NOT EXISTS contrato_url TEXT;`;
  await sql`ALTER TABLE students ADD COLUMN IF NOT EXISTS contrato_nome TEXT;`;
  // Consentimento LGPD para reconhecimento facial (dado biométrico sensível)
  await sql`ALTER TABLE students ADD COLUMN IF NOT EXISTS consentimento_facial BOOLEAN NOT NULL DEFAULT FALSE;`;

  await sql`
    CREATE TABLE IF NOT EXISTS attendance (
      id           TEXT PRIMARY KEY,
      student_id   TEXT        NOT NULL,
      student_nome TEXT        NOT NULL,
      data         DATE        NOT NULL,
      hora         TEXT        NOT NULL,
      created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS products (
      id         TEXT          PRIMARY KEY,
      nome       TEXT          NOT NULL,
      preco      NUMERIC(10,2) NOT NULL,
      custo      NUMERIC(10,2) NOT NULL,
      estoque    INTEGER       NOT NULL DEFAULT 0,
      categoria  TEXT          NOT NULL,
      created_at TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ   NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS transactions (
      id         TEXT          PRIMARY KEY,
      tipo       TEXT          NOT NULL,
      categoria  TEXT          NOT NULL,
      descricao  TEXT          NOT NULL,
      valor      NUMERIC(10,2) NOT NULL,
      data       DATE          NOT NULL,
      detalhes   TEXT,
      created_at TIMESTAMPTZ   NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS monthly_closings (
      id                   TEXT          PRIMARY KEY,
      ano_mes              TEXT          NOT NULL UNIQUE,
      receita_mensalidades NUMERIC(10,2) NOT NULL DEFAULT 0,
      receita_vendas       NUMERIC(10,2) NOT NULL DEFAULT 0,
      receitas_outras      NUMERIC(10,2) NOT NULL DEFAULT 0,
      despesas_totais      NUMERIC(10,2) NOT NULL DEFAULT 0,
      lucro_liquido        NUMERIC(10,2) NOT NULL DEFAULT 0,
      data_fechamento      DATE          NOT NULL,
      total_presencas      INTEGER       NOT NULL DEFAULT 0,
      total_vendas         INTEGER       NOT NULL DEFAULT 0,
      created_at           TIMESTAMPTZ   NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS telegram_config (
      id          INTEGER PRIMARY KEY DEFAULT 1,
      bot_token   TEXT,
      chat_id     TEXT,
      enabled     BOOLEAN NOT NULL DEFAULT FALSE,
      updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS instagram_cache (
      id          INTEGER PRIMARY KEY DEFAULT 1,
      posts       JSONB NOT NULL DEFAULT '[]'::jsonb,
      reels       JSONB NOT NULL DEFAULT '[]'::jsonb,
      updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`ALTER TABLE instagram_cache ADD COLUMN IF NOT EXISTS access_token TEXT;`;
  await sql`ALTER TABLE instagram_cache ADD COLUMN IF NOT EXISTS token_refreshed_at TIMESTAMPTZ;`;
  await sql`ALTER TABLE instagram_cache ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'default';`;
  await sql`ALTER TABLE instagram_cache ADD COLUMN IF NOT EXISTS last_error TEXT;`;

  // Tentativas de login com falha (proteção contra força bruta)
  await sql`
    CREATE TABLE IF NOT EXISTS login_attempts (
      id         BIGSERIAL PRIMARY KEY,
      ip         TEXT        NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_login_attempts_ip ON login_attempts(ip, created_at);`;

  // Presença por turma/aula e origem do check-in (manual, foto da turma)
  await sql`ALTER TABLE attendance ADD COLUMN IF NOT EXISTS aula TEXT;`;
  await sql`ALTER TABLE attendance ADD COLUMN IF NOT EXISTS metodo TEXT NOT NULL DEFAULT 'manual';`;
  await sql`CREATE INDEX IF NOT EXISTS idx_attendance_student_data ON attendance(student_id, data);`;

  // Configurações gerais do sistema (ex.: chave da IA Gemini)
  await sql`
    CREATE TABLE IF NOT EXISTS app_settings (
      key        TEXT PRIMARY KEY,
      value      TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
}

/** Helper para construir respostas HTTP padronizadas */
export function jsonResponse(body: unknown, status = 200) {
  return {
    statusCode: status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    },
    body: JSON.stringify(body),
  };
}

/** Extrai o método HTTP e o body da request */
export function parseRequest(event: { httpMethod: string; body?: string | null }) {
  const method = event.httpMethod.toUpperCase();
  let body: Record<string, unknown> = {};
  try {
    if (event.body) body = JSON.parse(event.body);
  } catch {
    // body não é JSON válido
  }
  return { method, body };
}

// ─── Fuso horário (o servidor roda em UTC) ──────────────────────────────────

const TZ = 'America/Sao_Paulo';

/** Data de hoje no fuso de Brasília, formato YYYY-MM-DD */
export function todayBR(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

/** Hora atual no fuso de Brasília, formato HH:MM */
export function nowHourBR(): string {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
}

/** ID único com prefixo (evita colisão de Date.now() em requisições simultâneas) */
export function newId(prefix: string): string {
  return `${prefix}_${Date.now()}_${randomUUID().slice(0, 8)}`;
}

// ─── Autenticação (token assinado com HMAC) ─────────────────────────────────

const TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 dias

function authSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error('AUTH_SECRET environment variable is not set');
  return secret;
}

function sign(data: string): string {
  return createHmac('sha256', authSecret()).update(data).digest('base64url');
}

export type Role = 'master' | 'admin' | 'demo';

export function createToken(email: string, role: Role): string {
  const payload = Buffer.from(JSON.stringify({ email, role, exp: Date.now() + TOKEN_TTL_MS })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

/** Valida assinatura e validade do token; devolve o conteúdo ou null */
export function readToken(token: string | undefined): { email: string; role: Role } | null {
  if (!token) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (typeof data.exp !== 'number' || data.exp <= Date.now()) return null;
    return { email: String(data.email), role: data.role as Role };
  } catch {
    return null;
  }
}

export function verifyToken(token: string | undefined): boolean {
  return readToken(token) !== null;
}

/** Retorna uma resposta 401 se a requisição não tiver token válido, ou null se autorizada. */
export function requireAuth(event: { headers: Record<string, string | undefined> }) {
  const header = event.headers.authorization ?? event.headers.Authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : undefined;
  const data = readToken(token);
  if (!data) return jsonResponse({ error: 'Não autorizado' }, 401);
  // Login de demonstração: o resto desta requisição usa o banco fictício
  if (data.role === 'demo') {
    if (!demoSql) return jsonResponse({ error: 'Modo demonstração indisponível' }, 503);
    dbContext.enterWith({ demo: true });
  }
  return null;
}
