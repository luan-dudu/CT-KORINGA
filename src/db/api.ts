/**
 * src/db/api.ts
 *
 * Camada de abstração que substitui as chamadas ao localStorage.
 * Todas as funções são assíncronas e fazem fetch para as Netlify Functions.
 *
 * As interfaces TypeScript continuam em localDb.ts (source of truth).
 */

import type {
  Student,
  Attendance,
  Product,
  Transaction,
  MonthlyClosing,
} from './localDb';
import type { TelegramConfig } from '../services/telegramService';
import { API_BASE } from '../platform';

const BASE = API_BASE;
const TOKEN_KEY = 'koringa_token';

export const getAuthToken = (): string | null => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};

export const clearAuthToken = (): void => {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem('koringa_auth'); // flag antiga
  } catch {
    /* ignora */
  }
};

/** Verifica localmente se há um token ainda não expirado (o servidor valida a assinatura). */
export const hasValidToken = (): boolean => {
  const token = getAuthToken();
  if (!token) return false;
  try {
    const payload = token.split('.')[0].replace(/-/g, '+').replace(/_/g, '/');
    const { exp } = JSON.parse(atob(payload));
    return typeof exp === 'number' && exp > Date.now();
  } catch {
    return false;
  }
};

/** Papel do login atual (master, admin ou demo) — só para exibição; o servidor é quem decide o acesso */
export const getAuthRole = (): string | null => {
  const token = getAuthToken();
  if (!token) return null;
  try {
    const payload = token.split('.')[0].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(payload)).role ?? null;
  } catch {
    return null;
  }
};

/** Disparado quando o servidor recusa o token — o App volta para a tela de login. */
export const AUTH_EXPIRED_EVENT = 'koringa:auth-expired';

export async function apiFetch<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const token = getAuthToken();
  const res = await fetch(`${BASE}/${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options?.headers ?? {}),
    },
  });

  if (res.status === 401 && path !== 'auth') {
    clearAuthToken();
    window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error ?? err.message ?? 'Erro desconhecido na API');
  }

  return res.json() as Promise<T>;
}

// ─── Login ─────────────────────────────────────────────────────────────────

export const login = async (email: string, password: string): Promise<void> => {
  const { token } = await apiFetch<{ token: string }>('auth', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  localStorage.setItem(TOKEN_KEY, token);
};

// ─── Alunos ────────────────────────────────────────────────────────────────

export const getStudents = (): Promise<Student[]> =>
  apiFetch<Student[]>('students');

export const saveStudent = async (student: Student): Promise<void> => {
  await apiFetch<{ success: boolean }>('students', {
    method: 'POST',
    body: JSON.stringify(student),
  });
};

/** Baixa o contrato de um aluno sob demanda (a listagem não inclui o arquivo) */
export const getStudentContract = (
  id: string
): Promise<{ contratoUrl: string | null; contratoNome: string | null }> =>
  apiFetch(`students?id=${encodeURIComponent(id)}&contrato=1`);

export const deleteStudent = async (id: string): Promise<void> => {
  await apiFetch<{ success: boolean }>(`students?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
};

// ─── Presença ──────────────────────────────────────────────────────────────

export const getAttendance = (): Promise<Attendance[]> =>
  apiFetch<Attendance[]>('attendance');

export const addAttendance = (
  studentId: string,
  aula?: string
): Promise<{ success: boolean; message: string }> =>
  apiFetch<{ success: boolean; message: string }>('attendance', {
    method: 'POST',
    body: JSON.stringify({ studentId, aula }),
  });

/** Registra presença de vários alunos de uma vez (ex.: check-in pela foto da turma) */
export const addClassAttendance = (
  studentIds: string[],
  aula: string,
  metodo: 'manual' | 'foto'
): Promise<{ success: boolean; message: string; results: { studentId: string; success: boolean; message: string }[] }> =>
  apiFetch('attendance', {
    method: 'POST',
    body: JSON.stringify({ studentIds, aula, metodo }),
  });

// ─── Produtos ──────────────────────────────────────────────────────────────

export const getProducts = (): Promise<Product[]> =>
  apiFetch<Product[]>('products');

export const saveProduct = async (product: Product): Promise<void> => {
  await apiFetch<{ success: boolean }>('products', {
    method: 'POST',
    body: JSON.stringify(product),
  });
};

export const deleteProduct = async (id: string): Promise<void> => {
  await apiFetch<{ success: boolean }>(`products?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
};

// ─── Transações ────────────────────────────────────────────────────────────

export const getTransactions = (): Promise<Transaction[]> =>
  apiFetch<Transaction[]>('transactions');

export const saveTransaction = async (transaction: Transaction): Promise<void> => {
  await apiFetch<{ success: boolean }>('transactions', {
    method: 'POST',
    body: JSON.stringify(transaction),
  });
};

// ─── Pagamento de Mensalidade ──────────────────────────────────────────────

export const recordPayment = (
  studentId: string
): Promise<{ success: boolean; message: string }> =>
  apiFetch<{ success: boolean; message: string }>('payment', {
    method: 'POST',
    body: JSON.stringify({ studentId }),
  });

// ─── Venda de Produto ──────────────────────────────────────────────────────

export const recordSale = (
  productId: string,
  quantity: number,
  studentId?: string,
  buyerName?: string
): Promise<{ success: boolean; message: string }> =>
  apiFetch<{ success: boolean; message: string }>('sale', {
    method: 'POST',
    body: JSON.stringify({ productId, quantity, studentId, buyerName }),
  });

// ─── Fechamentos Mensais ───────────────────────────────────────────────────

export const getClosings = (): Promise<MonthlyClosing[]> =>
  apiFetch<MonthlyClosing[]>('closings');

export const closeMonth = (
  anoMes: string
): Promise<{ success: boolean; message: string }> =>
  apiFetch<{ success: boolean; message: string }>('closings', {
    method: 'POST',
    body: JSON.stringify({ anoMes }),
  });

// ─── Configuração do Telegram ──────────────────────────────────────────────

export const getTelegramConfig = (): Promise<TelegramConfig | null> =>
  apiFetch<TelegramConfig | null>('telegram-config');

export const saveTelegramConfig = async (config: TelegramConfig): Promise<void> => {
  await apiFetch<{ success: boolean }>('telegram-config', {
    method: 'POST',
    body: JSON.stringify(config),
  });
};

// ─── Instagram (painel admin) ──────────────────────────────────────────────

export interface InstagramAdminStatus {
  source: 'api' | 'manual' | 'default';
  hasToken: boolean;
  lastError: string | null;
  lastUpdated: string;
  tokenRefreshedAt: string | null;
  posts: { id: string; imageUrl: string; caption: string; permalink: string }[];
  reels: { id: string; permalink: string; title: string }[];
}

export const getInstagramAdminStatus = (): Promise<InstagramAdminStatus> =>
  apiFetch<InstagramAdminStatus>('instagram-feed?admin=1');

export const instagramAction = (
  action: 'setToken' | 'removeToken' | 'sync' | 'saveReels' | 'reset',
  data: Record<string, unknown> = {}
): Promise<{ success: boolean; message: string }> =>
  apiFetch<{ success: boolean; message: string }>('instagram-feed', {
    method: 'POST',
    body: JSON.stringify({ action, ...data }),
  });

// ─── Configurações (IA Gemini) ─────────────────────────────────────────────

export interface AppSettings {
  geminiApiKey: string | null;
  geminiModel: string | null;
}

export const getSettings = (): Promise<AppSettings> => apiFetch<AppSettings>('settings');

export const saveSettings = async (settings: Partial<AppSettings>): Promise<void> => {
  await apiFetch<{ success: boolean }>('settings', {
    method: 'POST',
    body: JSON.stringify(settings),
  });
};

/** Reserva o envio automático de cobranças do dia (só um aparelho envia por dia). */
export const claimTelegramNotify = async (): Promise<boolean> => {
  const res = await apiFetch<{ claimed: boolean }>('settings', {
    method: 'POST',
    body: JSON.stringify({ action: 'claimTelegramNotify' }),
  });
  return res.claimed;
};

/** Libera a reserva do dia (ex.: quando o envio falhou). */
export const releaseTelegramNotify = async (): Promise<void> => {
  await apiFetch('settings', { method: 'POST', body: JSON.stringify({ action: 'releaseTelegramNotify' }) });
};

// ─── Usuários e perfis de acesso ───────────────────────────────────────────

/** Seções do painel que um perfil pode acessar */
export type Permission =
  | 'dashboard'
  | 'alunos'
  | 'presenca'
  | 'loja'
  | 'financeiro'
  | 'instagram'
  | 'telegram'
  | 'usuarios';

export interface Me {
  nome: string;
  email: string;
  kind: 'master' | 'admin' | 'demo' | 'user';
  userId: string | null;
  roleId: string;
  roleName: string;
  permissions: Permission[];
}

export interface PanelUser {
  id: string;
  nome: string;
  email: string;
  roleId: string;
  ativo: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface PanelRole {
  id: string;
  nome: string;
  permissions: Permission[];
  sistema: boolean;
  usuarios: number;
}

export const getMe = (): Promise<Me> => apiFetch<Me>('users?me=1');

export const getUsersAndRoles = (): Promise<{ users: PanelUser[]; roles: PanelRole[]; permissions: Permission[] }> =>
  apiFetch('users');

const usersAction = (body: Record<string, unknown>) =>
  apiFetch<{ success: boolean; id?: string }>('users', { method: 'POST', body: JSON.stringify(body) });

export const savePanelUser = (user: Partial<PanelUser> & { password?: string }) => usersAction({ action: 'saveUser', user });
export const deletePanelUser = (id: string) => usersAction({ action: 'deleteUser', id });
export const savePanelRole = (role: { id?: string; nome: string; permissions: Permission[] }) =>
  usersAction({ action: 'saveRole', role });
export const deletePanelRole = (id: string) => usersAction({ action: 'deleteRole', id });
