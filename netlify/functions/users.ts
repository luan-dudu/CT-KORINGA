import type { Handler } from '@netlify/functions';
import {
  sql,
  ensureTables,
  jsonResponse,
  parseRequest,
  requireAuth,
  currentAuth,
  hashPassword,
  cleanPermissions,
  newId,
  PERMISSIONS,
  MASTER_ONLY,
} from './db';

/** E-mails reservados para as contas fixas do servidor */
const reservedEmails = () =>
  [process.env.MASTER_EMAIL, process.env.ADMIN_EMAIL, process.env.DEMO_EMAIL]
    .filter(Boolean)
    .map((e) => String(e).trim().toLowerCase());

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function listAll() {
  const users = await sql`
    SELECT u.id, u.nome, u.email, u.role_id AS "roleId", u.ativo,
           u.last_login_at AS "lastLoginAt", u.created_at AS "createdAt"
    FROM panel_users u
    ORDER BY u.nome ASC
  `;
  const roles = await sql`
    SELECT r.id, r.nome, r.permissions, r.sistema,
           (SELECT COUNT(*)::int FROM panel_users u WHERE u.role_id = r.id) AS "usuarios"
    FROM panel_roles r
    ORDER BY (r.id = 'master') DESC, r.sistema DESC, r.nome ASC
  `;
  return {
    users,
    roles: roles.map((r) => ({ ...r, permissions: cleanPermissions(r.permissions, r.id === 'master') })),
    permissions: PERMISSIONS,
    masterOnly: MASTER_ONLY,
  };
}

/**
 * /api/users
 *  GET ?me=1  → perfil e permissões do login atual (qualquer usuário logado)
 *  GET        → usuários e perfis (somente quem tem "usuarios" = Master)
 *  POST { action: saveUser | deleteUser | saveRole | deleteRole, ... }
 */
export const handler: Handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return jsonResponse({});

  const isMe = event.httpMethod === 'GET' && event.queryStringParameters?.me === '1';
  const unauthorized = await requireAuth(event, isMe ? undefined : 'usuarios');
  if (unauthorized) return unauthorized;

  const { method, body } = parseRequest(event);
  const auth = currentAuth()!;

  try {
    await ensureTables();

    if (method === 'GET') {
      if (isMe) {
        return jsonResponse({
          nome: auth.nome,
          email: auth.email,
          kind: auth.kind,
          userId: auth.userId,
          roleId: auth.roleId,
          roleName: auth.roleName,
          permissions: auth.permissions,
        });
      }
      return jsonResponse(await listAll());
    }

    if (method !== 'POST') return jsonResponse({ error: 'Método não suportado' }, 405);
    const b = body as Record<string, unknown>;

    // ── Usuários ──────────────────────────────────────────────────────────
    if (b.action === 'saveUser') {
      const u = (b.user ?? {}) as { id?: string; nome?: string; email?: string; roleId?: string; ativo?: boolean; password?: string };
      const nome = String(u.nome ?? '').trim();
      const email = String(u.email ?? '').trim().toLowerCase();
      const roleId = String(u.roleId ?? '');
      const ativo = u.ativo !== false;
      const password = String(u.password ?? '');

      if (!nome) return jsonResponse({ error: 'Informe o nome.' }, 400);
      if (!EMAIL_RE.test(email)) return jsonResponse({ error: 'E-mail inválido.' }, 400);
      if (reservedEmails().includes(email)) return jsonResponse({ error: 'Este e-mail é de uma conta do sistema.' }, 400);
      const [role] = await sql`SELECT id FROM panel_roles WHERE id = ${roleId}`;
      if (!role) return jsonResponse({ error: 'Escolha um perfil válido.' }, 400);
      if (password && password.length < 8) return jsonResponse({ error: 'A senha precisa ter pelo menos 8 caracteres.' }, 400);

      const [dup] = await sql`SELECT id FROM panel_users WHERE email = ${email} AND id <> ${u.id ?? ''}`;
      if (dup) return jsonResponse({ error: 'Já existe um usuário com este e-mail.' }, 409);

      if (!u.id) {
        if (!password) return jsonResponse({ error: 'Defina uma senha para o novo usuário.' }, 400);
        const id = newId('usr');
        await sql`
          INSERT INTO panel_users (id, nome, email, password_hash, role_id, ativo)
          VALUES (${id}, ${nome}, ${email}, ${hashPassword(password)}, ${roleId}, ${ativo})
        `;
        return jsonResponse({ success: true, id });
      }

      const [cur] = await sql`SELECT id, ativo FROM panel_users WHERE id = ${u.id}`;
      if (!cur) return jsonResponse({ error: 'Usuário não encontrado.' }, 404);
      if (auth.userId === u.id && (!ativo || roleId !== auth.roleId)) {
        return jsonResponse({ error: 'Você não pode desativar nem trocar o perfil do seu próprio usuário.' }, 400);
      }
      // Trocar senha ou desativar encerra as sessões abertas desse usuário
      const bump = password !== '' || (cur.ativo && !ativo);
      if (password) {
        await sql`
          UPDATE panel_users SET nome = ${nome}, email = ${email}, role_id = ${roleId}, ativo = ${ativo},
            password_hash = ${hashPassword(password)}, token_version = token_version + 1, updated_at = NOW()
          WHERE id = ${u.id}
        `;
      } else {
        await sql`
          UPDATE panel_users SET nome = ${nome}, email = ${email}, role_id = ${roleId}, ativo = ${ativo},
            token_version = token_version + ${bump ? 1 : 0}, updated_at = NOW()
          WHERE id = ${u.id}
        `;
      }
      return jsonResponse({ success: true, id: u.id });
    }

    if (b.action === 'deleteUser') {
      const id = String(b.id ?? '');
      if (auth.userId === id) return jsonResponse({ error: 'Você não pode excluir o próprio usuário.' }, 400);
      await sql`DELETE FROM panel_users WHERE id = ${id}`;
      return jsonResponse({ success: true });
    }

    // ── Perfis ────────────────────────────────────────────────────────────
    if (b.action === 'saveRole') {
      const r = (b.role ?? {}) as { id?: string; nome?: string; permissions?: unknown };
      const nome = String(r.nome ?? '').trim();
      if (!nome) return jsonResponse({ error: 'Informe o nome do perfil.' }, 400);
      if (r.id === 'master') return jsonResponse({ error: 'O perfil Master sempre tem acesso a tudo.' }, 400);
      const permissions = cleanPermissions(r.permissions);

      if (!r.id) {
        const id = newId('perfil');
        await sql`INSERT INTO panel_roles (id, nome, permissions) VALUES (${id}, ${nome}, ${permissions})`;
        return jsonResponse({ success: true, id });
      }
      const res = await sql`
        UPDATE panel_roles SET nome = ${nome}, permissions = ${permissions}, updated_at = NOW()
        WHERE id = ${r.id} RETURNING id
      `;
      if (res.length === 0) return jsonResponse({ error: 'Perfil não encontrado.' }, 404);
      return jsonResponse({ success: true, id: r.id });
    }

    if (b.action === 'deleteRole') {
      const id = String(b.id ?? '');
      const [role] = await sql`SELECT sistema FROM panel_roles WHERE id = ${id}`;
      if (!role) return jsonResponse({ error: 'Perfil não encontrado.' }, 404);
      if (role.sistema) return jsonResponse({ error: 'Os perfis padrão não podem ser excluídos.' }, 400);
      const [{ n }] = await sql`SELECT COUNT(*)::int AS n FROM panel_users WHERE role_id = ${id}`;
      if (n > 0) return jsonResponse({ error: 'Há usuários neste perfil. Mude o perfil deles antes de excluir.' }, 400);
      await sql`DELETE FROM panel_roles WHERE id = ${id}`;
      return jsonResponse({ success: true });
    }

    return jsonResponse({ error: 'Ação desconhecida' }, 400);
  } catch (err) {
    console.error('[users]', err);
    return jsonResponse({ error: 'Erro interno do servidor' }, 500);
  }
};
