import React, { useEffect, useState } from 'react';
import {
  getUsersAndRoles,
  savePanelUser,
  deletePanelUser,
  savePanelRole,
  deletePanelRole,
  type Me,
  type PanelUser,
  type PanelRole,
  type Permission,
} from '../db/api';
import { PERMISSION_INFO } from '../data/permissions';
import './Usuarios.css';

interface UsuariosProps {
  showToast: (message: string, isError?: boolean) => void;
  me: Me;
}

type UserForm = { id?: string; nome: string; email: string; roleId: string; ativo: boolean; password: string };
type RoleForm = { id?: string; nome: string; permissions: Permission[] };

const EDITABLE = PERMISSION_INFO.filter((p) => !p.masterOnly);

const formatDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'nunca';

/** Prévia do menu que o perfil enxerga: o que não tem acesso não aparece */
const MenuPreview: React.FC<{ permissions: Permission[] }> = ({ permissions }) => (
  <div className="usr-preview">
    <p className="usr-preview-title">Menu que este perfil vê</p>
    <ul>
      {PERMISSION_INFO.map((p) =>
        permissions.includes(p.id) ? (
          <li key={p.id} className="on">✓ {p.label}</li>
        ) : (
          <li key={p.id} className="off">✕ {p.label} <span>não aparece</span></li>
        ),
      )}
    </ul>
  </div>
);

export const Usuarios: React.FC<UsuariosProps> = ({ showToast, me }) => {
  const [users, setUsers] = useState<PanelUser[]>([]);
  const [roles, setRoles] = useState<PanelRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [userForm, setUserForm] = useState<UserForm | null>(null);
  const [roleForm, setRoleForm] = useState<RoleForm | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const data = await getUsersAndRoles();
      setUsers(data.users);
      setRoles(data.roles);
    } catch (err) {
      showToast((err as Error).message, true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const roleName = (id: string) => roles.find((r) => r.id === id)?.nome ?? id;

  // ── Usuários ──────────────────────────────────────────────────────────
  const openNewUser = () =>
    setUserForm({ nome: '', email: '', roleId: roles.find((r) => r.id === 'professor')?.id ?? roles[0]?.id ?? '', ativo: true, password: '' });

  const submitUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userForm) return;
    setSaving(true);
    try {
      await savePanelUser({ ...userForm, password: userForm.password || undefined });
      showToast(userForm.id ? 'Usuário atualizado!' : 'Usuário criado! Passe o e-mail e a senha para a pessoa.');
      setUserForm(null);
      await load();
    } catch (err) {
      showToast((err as Error).message, true);
    } finally {
      setSaving(false);
    }
  };

  const removeUser = async (u: PanelUser) => {
    if (!window.confirm(`Excluir o acesso de ${u.nome}? A pessoa não vai mais conseguir entrar no painel.`)) return;
    try {
      await deletePanelUser(u.id);
      showToast('Usuário excluído.');
      await load();
    } catch (err) {
      showToast((err as Error).message, true);
    }
  };

  // ── Perfis ────────────────────────────────────────────────────────────
  const submitRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleForm) return;
    setSaving(true);
    try {
      await savePanelRole(roleForm);
      showToast(roleForm.id ? 'Perfil atualizado! Vale no próximo clique de quem usa esse perfil.' : 'Perfil criado!');
      setRoleForm(null);
      await load();
    } catch (err) {
      showToast((err as Error).message, true);
    } finally {
      setSaving(false);
    }
  };

  const removeRole = async (r: PanelRole) => {
    if (!window.confirm(`Excluir o perfil "${r.nome}"?`)) return;
    try {
      await deletePanelRole(r.id);
      showToast('Perfil excluído.');
      await load();
    } catch (err) {
      showToast((err as Error).message, true);
    }
  };

  const togglePerm = (p: Permission) =>
    setRoleForm((f) =>
      f ? { ...f, permissions: f.permissions.includes(p) ? f.permissions.filter((x) => x !== p) : [...f.permissions, p] } : f,
    );

  if (loading) return <p className="no-data">Carregando usuários…</p>;

  return (
    <div className="usr-view animate-fade-in">
      <div className="view-header">
        <h1>Usuários & Acessos</h1>
        <p className="section-subtitle">
          Crie os logins da equipe e defina o que cada perfil pode ver. O que o perfil não acessa some do menu.
        </p>
      </div>

      {/* ── Usuários ── */}
      <section className="glass-card">
        <div className="usr-section-head">
          <h3>Usuários do painel</h3>
          <button className="btn btn-primary" onClick={openNewUser}>+ Novo usuário</button>
        </div>

        <div className="usr-list">
          <div className="usr-row usr-row-fixed">
            <div>
              <strong>{me.kind === 'master' ? me.email : 'Conta Master principal'}</strong>
              <span className="usr-meta">Conta principal do sistema (definida no servidor)</span>
            </div>
            <span className="usr-role-tag master">Master</span>
          </div>

          {users.length === 0 && (
            <p className="no-data" style={{ padding: '12px 0' }}>
              Nenhum usuário criado ainda. Clique em “Novo usuário” para criar o acesso da administração ou de um professor.
            </p>
          )}

          {users.map((u) => (
            <div key={u.id} className={`usr-row ${u.ativo ? '' : 'inactive'}`}>
              <div>
                <strong>{u.nome}</strong>
                <span className="usr-meta">
                  {u.email} · último acesso: {formatDate(u.lastLoginAt)}
                  {!u.ativo && ' · DESATIVADO'}
                </span>
              </div>
              <div className="usr-actions">
                <span className={`usr-role-tag ${u.roleId}`}>{roleName(u.roleId)}</span>
                <button
                  className="btn btn-sm btn-secondary"
                  onClick={() => setUserForm({ id: u.id, nome: u.nome, email: u.email, roleId: u.roleId, ativo: u.ativo, password: '' })}
                >
                  Editar
                </button>
                {me.userId !== u.id && (
                  <button className="btn-icon delete-btn" title="Excluir" onClick={() => void removeUser(u)}>
                    🗑
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── Perfis ── */}
      <section className="glass-card" style={{ marginTop: 24 }}>
        <div className="usr-section-head">
          <h3>Perfis de acesso</h3>
          <button className="btn btn-secondary" onClick={() => setRoleForm({ nome: '', permissions: ['dashboard'] })}>
            + Novo perfil
          </button>
        </div>

        <div className="usr-roles">
          {roles.map((r) => (
            <div key={r.id} className="usr-role-card">
              <div className="usr-role-card-head">
                <div>
                  <strong>{r.nome}</strong>
                  <span className="usr-meta">
                    {r.usuarios} usuário(s){r.id === 'master' ? ' · acesso total, não editável' : ''}
                  </span>
                </div>
                {r.id !== 'master' && (
                  <div className="usr-actions">
                    <button
                      className="btn btn-sm btn-secondary"
                      onClick={() => setRoleForm({ id: r.id, nome: r.nome, permissions: r.permissions })}
                    >
                      Editar acessos
                    </button>
                    {!r.sistema && (
                      <button className="btn-icon delete-btn" title="Excluir perfil" onClick={() => void removeRole(r)}>
                        🗑
                      </button>
                    )}
                  </div>
                )}
              </div>
              <MenuPreview permissions={r.permissions} />
            </div>
          ))}
        </div>
      </section>

      {/* ── Modal de usuário ── */}
      {userForm && (
        <div className="modal-overlay" onClick={() => !saving && setUserForm(null)}>
          <form className="modal-content glass-card" onClick={(e) => e.stopPropagation()} onSubmit={submitUser}>
            <div className="modal-header">
              <h3>{userForm.id ? 'Editar usuário' : 'Novo usuário'}</h3>
            </div>
            <div className="form-group">
              <label>Nome</label>
              <input className="form-control" required value={userForm.nome} onChange={(e) => setUserForm({ ...userForm, nome: e.target.value })} />
            </div>
            <div className="form-group">
              <label>E-mail (usado para entrar)</label>
              <input className="form-control" type="email" required autoComplete="off" value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} />
            </div>
            <div className="form-group">
              <label>{userForm.id ? 'Nova senha (deixe em branco para manter)' : 'Senha (mínimo 8 caracteres)'}</label>
              <input
                className="form-control"
                type="text"
                autoComplete="new-password"
                minLength={userForm.password ? 8 : undefined}
                required={!userForm.id}
                value={userForm.password}
                onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>Perfil</label>
              <select className="form-control" value={userForm.roleId} onChange={(e) => setUserForm({ ...userForm, roleId: e.target.value })}>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>{r.nome}</option>
                ))}
              </select>
            </div>
            <MenuPreview permissions={roles.find((r) => r.id === userForm.roleId)?.permissions ?? []} />
            {userForm.id && (
              <label className="usr-check" style={{ marginTop: 16 }}>
                <input type="checkbox" checked={userForm.ativo} onChange={(e) => setUserForm({ ...userForm, ativo: e.target.checked })} />
                Acesso ativo (desmarque para bloquear sem excluir)
              </label>
            )}
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" disabled={saving} onClick={() => setUserForm(null)}>Cancelar</button>
              <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Salvando…' : 'Salvar'}</button>
            </div>
          </form>
        </div>
      )}

      {/* ── Modal de perfil ── */}
      {roleForm && (
        <div className="modal-overlay" onClick={() => !saving && setRoleForm(null)}>
          <form className="modal-content glass-card" onClick={(e) => e.stopPropagation()} onSubmit={submitRole}>
            <div className="modal-header">
              <h3>{roleForm.id ? `Acessos do perfil ${roleForm.nome}` : 'Novo perfil'}</h3>
            </div>
            <div className="form-group">
              <label>Nome do perfil</label>
              <input className="form-control" required value={roleForm.nome} onChange={(e) => setRoleForm({ ...roleForm, nome: e.target.value })} />
            </div>
            <p className="usr-meta" style={{ marginBottom: 8 }}>Marque o que este perfil pode acessar:</p>
            <div className="usr-perms">
              {EDITABLE.map((p) => (
                <label key={p.id} className={`usr-perm ${roleForm.permissions.includes(p.id) ? 'checked' : ''}`}>
                  <input type="checkbox" checked={roleForm.permissions.includes(p.id)} onChange={() => togglePerm(p.id)} />
                  <span>
                    <strong>{p.label}</strong>
                    <small>{p.desc}</small>
                  </span>
                </label>
              ))}
              <div className="usr-perm locked">
                <span>🔒</span>
                <span>
                  <strong>Usuários & Acessos</strong>
                  <small>Exclusivo do perfil Master</small>
                </span>
              </div>
            </div>
            <MenuPreview permissions={roleForm.permissions} />
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" disabled={saving} onClick={() => setRoleForm(null)}>Cancelar</button>
              <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Salvando…' : 'Salvar'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
