import { neon } from '@neondatabase/serverless';
import { createHmac, timingSafeEqual, randomUUID, randomBytes, scryptSync } from 'node:crypto';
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
const dbContext = new AsyncLocalStorage<{ demo: boolean; auth?: AuthContext }>();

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

  // Perfis de acesso ao painel (master, administração, professor, ...) e usuários
  await sql`
    CREATE TABLE IF NOT EXISTS panel_roles (
      id          TEXT PRIMARY KEY,
      nome        TEXT        NOT NULL,
      permissions TEXT[]      NOT NULL DEFAULT '{}',
      sistema     BOOLEAN     NOT NULL DEFAULT FALSE,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    INSERT INTO panel_roles (id, nome, permissions, sistema) VALUES
      ('master', 'Master', ${[...PERMISSIONS]}, TRUE),
      ('administracao', 'Administração', ${['dashboard', 'alunos', 'presenca', 'loja', 'financeiro']}, TRUE),
      ('professor', 'Professor', ${['dashboard', 'presenca']}, TRUE)
    ON CONFLICT (id) DO NOTHING
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS panel_users (
      id            TEXT PRIMARY KEY,
      nome          TEXT        NOT NULL,
      email         TEXT        NOT NULL UNIQUE,
      password_hash TEXT        NOT NULL,
      role_id       TEXT        NOT NULL REFERENCES panel_roles(id),
      ativo         BOOLEAN     NOT NULL DEFAULT TRUE,
      token_version INTEGER     NOT NULL DEFAULT 0,
      last_login_at TIMESTAMPTZ,
      created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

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

/** Seções do painel que podem ser liberadas por perfil */
export const PERMISSIONS = ['dashboard', 'alunos', 'presenca', 'loja', 'financeiro', 'instagram', 'telegram', 'usuarios'] as const;
export type Permission = (typeof PERMISSIONS)[number];
/** "usuarios" (gerenciar acessos) é exclusivo do perfil Master */
export const MASTER_ONLY: Permission[] = ['usuarios'];

/**
 * Tipo do login no token:
 *  - master/admin/demo: contas fixas das variáveis de ambiente
 *  - user: usuário criado no painel (tabela panel_users)
 */
export type Role = 'master' | 'admin' | 'demo' | 'user';

export interface AuthContext {
  kind: Role;
  userId: string | null;
  email: string;
  nome: string;
  roleId: string;
  roleName: string;
  permissions: Permission[];
}

interface TokenData {
  email: string;
  role: Role;
  uid?: string;
  tv?: number;
}

export function createToken(email: string, role: Role, extra: { uid?: string; tv?: number } = {}): string {
  const payload = Buffer.from(JSON.stringify({ email, role, ...extra, exp: Date.now() + TOKEN_TTL_MS })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

/** Valida assinatura e validade do token; devolve o conteúdo ou null */
export function readToken(token: string | undefined): TokenData | null {
  if (!token) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (typeof data.exp !== 'number' || data.exp <= Date.now()) return null;
    return {
      email: String(data.email),
      role: data.role as Role,
      uid: typeof data.uid === 'string' ? data.uid : undefined,
      tv: typeof data.tv === 'number' ? data.tv : undefined,
    };
  } catch {
    return null;
  }
}

export function verifyToken(token: string | undefined): boolean {
  return readToken(token) !== null;
}

// ─── Senhas (scrypt) ───────────────────────────────────────────────────────
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('base64url');
  const hash = scryptSync(password, salt, 64).toString('base64url');
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [alg, salt, hash] = stored.split('$');
  if (alg !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64url');
  const given = scryptSync(password, salt, expected.length);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Normaliza a lista de permissões de um perfil (remove inválidas e exclusivas do master) */
export function cleanPermissions(list: unknown, isMaster = false): Permission[] {
  if (isMaster) return [...PERMISSIONS];
  const arr = Array.isArray(list) ? list : [];
  return PERMISSIONS.filter((p) => arr.includes(p) && !MASTER_ONLY.includes(p));
}

async function rolePermissions(roleId: string): Promise<{ nome: string; permissions: Permission[] }> {
  if (roleId === 'master') return { nome: 'Master', permissions: [...PERMISSIONS] };
  const [row] = await sql`SELECT nome, permissions FROM panel_roles WHERE id = ${roleId}`;
  if (!row) return { nome: roleId, permissions: [] };
  return { nome: String(row.nome), permissions: cleanPermissions(row.permissions) };
}

/** Monta o contexto de acesso a partir do token (null = acesso negado) */
async function resolveAuth(data: TokenData): Promise<AuthContext | null> {
  if (data.role === 'master') {
    return { kind: 'master', userId: null, email: data.email, nome: 'Master', roleId: 'master', roleName: 'Master', permissions: [...PERMISSIONS] };
  }
  if (data.role === 'demo') {
    return { kind: 'demo', userId: null, email: data.email, nome: 'Demonstração', roleId: 'master', roleName: 'Demonstração', permissions: [...PERMISSIONS] };
  }
  await ensureTables();
  if (data.role === 'admin') {
    const r = await rolePermissions('administracao');
    return { kind: 'admin', userId: null, email: data.email, nome: 'Administração', roleId: 'administracao', roleName: r.nome, permissions: r.permissions };
  }
  if (data.role === 'user' && data.uid) {
    const [u] = await sql`
      SELECT id, nome, email, role_id, ativo, token_version FROM panel_users WHERE id = ${data.uid}
    `;
    if (!u || !u.ativo || Number(u.token_version) !== (data.tv ?? 0)) return null;
    const r = await rolePermissions(String(u.role_id));
    return {
      kind: 'user',
      userId: String(u.id),
      email: String(u.email),
      nome: String(u.nome),
      roleId: String(u.role_id),
      roleName: r.nome,
      permissions: r.permissions,
    };
  }
  return null;
}

/** Contexto de acesso da requisição atual (definido por requireAuth) */
export const currentAuth = (): AuthContext | undefined => dbContext.getStore()?.auth;

/** true se o usuário atual tem alguma das permissões */
export const can = (...perms: Permission[]): boolean => {
  const auth = currentAuth();
  return Boolean(auth && perms.some((p) => auth.permissions.includes(p)));
};

/**
 * Exige login válido e (opcionalmente) ao menos uma das permissões.
 * Retorna uma resposta 401/403 para devolver, ou null se autorizado.
 */
export async function requireAuth(
  event: { headers: Record<string, string | undefined> },
  need?: Permission | Permission[],
) {
  const header = event.headers.authorization ?? event.headers.Authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : undefined;
  const data = readToken(token);
  if (!data) return jsonResponse({ error: 'Não autorizado' }, 401);
  if (data.role === 'demo' && !demoSql) return jsonResponse({ error: 'Modo demonstração indisponível' }, 503);
  // O contexto precisa ser criado ANTES do primeiro await para valer na function que chamou.
  // Login de demonstração: o resto desta requisição usa o banco fictício.
  const store: { demo: boolean; auth?: AuthContext } = { demo: data.role === 'demo' };
  dbContext.enterWith(store);
  const auth = await resolveAuth(data);
  if (!auth) return jsonResponse({ error: 'Não autorizado' }, 401);
  store.auth = auth; // mesmo objeto do contexto: visível para quem chamou
  const list = need === undefined ? [] : Array.isArray(need) ? need : [need];
  if (list.length > 0 && !list.some((p) => auth.permissions.includes(p))) {
    return jsonResponse({ error: 'Seu perfil não tem acesso a esta área.' }, 403);
  }
  return null;
}
