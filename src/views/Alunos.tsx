import React, { useState, useEffect, useRef } from 'react';
import {
  getStudents,
  saveStudent,
  deleteStudent,
  recordPayment,
  getStudentContract,
} from '../db/api';
import { compressImage, dataUrlSize, PHOTO_MAX_DIM, CONTRACT_MAX_DIM, CONTRACT_MAX_BYTES } from '../utils/image';
import { getLocalDateString, type Student } from '../db/localDb';
import { Modal } from '../components/Modal';
import { CameraCaptureModal } from '../components/CameraCaptureModal';

interface AlunosProps {
  showToast: (message: string, isError?: boolean) => void;
  triggerRefresh: boolean;
  onRefresh: () => void;
}

export const Alunos: React.FC<AlunosProps> = ({ showToast, triggerRefresh, onRefresh }) => {
  const [students, setStudents] = useState<Student[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Todos' | 'Ativo' | 'Pendente' | 'Inativo'>('Todos');
  
  // Estados do Modal de Cadastro/Edição
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  
  // Campos do formulário
  const [formId, setFormId] = useState('');
  const [formNome, setFormNome] = useState('');
  const [formTelefone, setFormTelefone] = useState('');
  const [formPlano, setFormPlano] = useState<'Mensal' | 'Trimestral' | 'Anual'>('Mensal');
  const [formValor, setFormValor] = useState(120);
  const [formVencimento, setFormVencimento] = useState(10);
  const [formStatus, setFormStatus] = useState<'Ativo' | 'Inativo'>('Ativo');
  const [formModalidades, setFormModalidades] = useState<string[]>([]);
  const [formFoto, setFormFoto] = useState<string | null>(null);
  const [formConsentimento, setFormConsentimento] = useState(false);
  const [formContratoUrl, setFormContratoUrl] = useState<string | null>(null);
  const [formContratoNome, setFormContratoNome] = useState<string | null>(null);
  // true quando o contrato foi trocado/removido no formulário (só então é reenviado ao servidor)
  const [contratoAlterado, setContratoAlterado] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const setContrato = (url: string | null, nome: string | null) => {
    setFormContratoUrl(url);
    setFormContratoNome(nome);
    setContratoAlterado(true);
  };

  /** Abre o contrato de um aluno da lista, baixando o arquivo só agora */
  const openStudentContract = async (student: Student) => {
    try {
      const { contratoUrl, contratoNome } = await getStudentContract(student.id);
      if (!contratoUrl) {
        showToast('Este aluno não tem contrato anexado.', true);
        return;
      }
      setViewingContract({ url: contratoUrl, nome: contratoNome || 'contrato.pdf', alunoNome: student.nome });
    } catch {
      showToast('Erro ao carregar o contrato.', true);
    }
  };

  // Modais auxiliares: Câmera (Foto ou Contrato Físico) e Visualização de Contrato
  const [cameraTarget, setCameraTarget] = useState<'foto' | 'contrato' | null>(null);
  const [viewingContract, setViewingContract] = useState<{ url: string; nome: string; alunoNome: string } | null>(null);

  const fileInputPhotoRef = useRef<HTMLInputElement>(null);
  const fileInputContractRef = useRef<HTMLInputElement>(null);

  const loadStudents = async () => {
    setIsLoading(true);
    try {
      const data = await getStudents();
      setStudents(data);
    } catch {
      showToast('Erro ao carregar alunos. Verifique a conexão.', true);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadStudents();
  }, [triggerRefresh]);

  // Atualiza valor padrão da mensalidade ao mudar o plano no formulário
  useEffect(() => {
    if (!editingStudent) {
      if (formPlano === 'Mensal') setFormValor(120);
      else if (formPlano === 'Trimestral') setFormValor(300);
      else if (formPlano === 'Anual') setFormValor(1000);
    }
  }, [formPlano, editingStudent]);

  // Filtros
  const filteredStudents = students.filter(student => {
    const matchesSearch = student.nome.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          student.id.includes(searchTerm) ||
                          student.telefone.includes(searchTerm) ||
                          (student.modalidades && student.modalidades.some(m => m.toLowerCase().includes(searchTerm.toLowerCase())));
    const matchesStatus = statusFilter === 'Todos' ? true : student.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  // Abre modal de cadastro
  const handleOpenRegisterModal = () => {
    setEditingStudent(null);
    // Gera matrícula automática incremental
    const activeIds = students.map(s => parseInt(s.id)).filter(id => !isNaN(id));
    const nextId = activeIds.length > 0 ? Math.max(...activeIds) + 1 : 1001;
    
    setFormId(String(nextId));
    setFormNome('');
    setFormTelefone('');
    setFormPlano('Mensal');
    setFormValor(120);
    setFormVencimento(10);
    setFormStatus('Ativo');
    setFormModalidades([]);
    setFormFoto(null);
    setFormConsentimento(false);
    setFormContratoUrl(null);
    setFormContratoNome(null);
    setContratoAlterado(false);
    setIsModalOpen(true);
  };

  // Abre modal de edição
  const handleOpenEditModal = (student: Student) => {
    setEditingStudent(student);
    setFormId(student.id);
    setFormNome(student.nome);
    setFormTelefone(student.telefone);
    setFormPlano(student.plano);
    setFormValor(student.valorMensalidade);
    setFormVencimento(student.diaVencimento);
    setFormStatus(student.status === 'Inativo' ? 'Inativo' : 'Ativo');
    setFormModalidades(student.modalidades || []);
    setFormFoto(student.foto || null);
    setFormConsentimento(!!student.consentimentoFacial);
    setFormContratoUrl(null);
    setFormContratoNome(student.contratoNome || null);
    setContratoAlterado(false);
    setIsModalOpen(true);
    // Carrega o contrato existente em segundo plano para poder visualizar no formulário
    if (student.temContrato) {
      getStudentContract(student.id)
        .then(({ contratoUrl }) => setFormContratoUrl((atual) => atual ?? contratoUrl))
        .catch(() => showToast('Não foi possível carregar o contrato atual.', true));
    }
  };

  // Upload de Foto via Arquivo
  const handlePhotoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('Por favor, selecione um arquivo de imagem válido (JPG, PNG).', true);
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      try {
        setFormFoto(await compressImage(reader.result, PHOTO_MAX_DIM, 0.82));
        showToast('Foto do aluno carregada com sucesso!');
      } catch {
        showToast('Não foi possível ler esta imagem.', true);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Upload de Contrato (PDF ou Imagem)
  const handleContractFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isImage = file.type.startsWith('image/');
    // Imagens são comprimidas; PDF/DOC precisam caber no limite de envio do servidor
    if (!isImage && file.size > CONTRACT_MAX_BYTES) {
      showToast('O arquivo do contrato deve ter no máximo 4MB. Dica: fotografe o contrato ou comprima o PDF.', true);
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      try {
        const url = isImage ? await compressImage(reader.result, CONTRACT_MAX_DIM, 0.8) : reader.result;
        if (dataUrlSize(url) > CONTRACT_MAX_BYTES) {
          showToast('O contrato ficou grande demais (máx. 4MB).', true);
          return;
        }
        const nome = isImage ? file.name.replace(/\.[^.]+$/, '') + '.jpg' : file.name;
        setContrato(url, nome);
        showToast(`Contrato "${nome}" anexado!`);
      } catch {
        showToast('Erro ao ler arquivo do contrato.', true);
      }
    };
    reader.onerror = () => {
      showToast('Erro ao ler arquivo do contrato.', true);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Download do Contrato
  const handleDownloadContract = (url: string, fileName: string) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName || 'contrato-aluno.pdf';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Salva cadastro/edição
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formNome.trim()) {
      showToast('O nome do aluno é obrigatório!', true);
      return;
    }

    const today = getLocalDateString();
    const studentData: Student = {
      id: formId,
      nome: formNome.trim(),
      telefone: formTelefone.trim() || 'Sem Telefone',
      dataCadastro: editingStudent ? editingStudent.dataCadastro : today,
      plano: formPlano,
      valorMensalidade: Number(formValor),
      diaVencimento: Number(formVencimento),
      dataUltimoPagamento: editingStudent ? editingStudent.dataUltimoPagamento : null,
      status: formStatus === 'Inativo' ? 'Inativo' : 'Ativo',
      modalidades: formModalidades,
      foto: formFoto,
      consentimentoFacial: formConsentimento,
      // Só envia o contrato se ele mudou (evita reenviar arquivos pesados a cada edição)
      ...(contratoAlterado || !editingStudent
        ? { contratoUrl: formContratoUrl, contratoNome: formContratoUrl ? formContratoNome : null }
        : {}),
    };

    if (isSaving) return;
    setIsSaving(true);
    try {
      await saveStudent(studentData);
      showToast(editingStudent ? 'Dados do aluno atualizados com sucesso!' : 'Aluno e contrato cadastrados com sucesso!');
      setIsModalOpen(false);
      onRefresh();
    } catch (err) {
      showToast(err instanceof Error && err.message !== 'Erro interno do servidor' ? `Erro ao salvar: ${err.message}` : 'Erro ao salvar aluno. Tente novamente.', true);
    } finally {
      setIsSaving(false);
    }
  };

  // Confirmação de Pagamento
  const handleConfirmPayment = async (id: string) => {
    try {
      const result = await recordPayment(id);
      if (result.success) {
        showToast(result.message);
        onRefresh();
      } else {
        showToast(result.message, true);
      }
    } catch {
      showToast('Erro ao registrar pagamento. Tente novamente.', true);
    }
  };

  // Alterna status de Atividade
  const handleToggleActive = async (student: Student) => {
    const updated: Student = {
      ...student,
      status: student.status === 'Inativo' ? 'Ativo' : 'Inativo',
    };
    try {
      await saveStudent(updated);
      showToast(`Aluno ${student.nome} foi ${updated.status === 'Inativo' ? 'inativado' : 'reativado'}!`);
      onRefresh();
    } catch {
      showToast('Erro ao atualizar status do aluno.', true);
    }
  };

  // Excluir Aluno
  const handleDelete = async (student: Student) => {
    if (confirm(`Tem certeza que deseja excluir o aluno ${student.nome}? Esta ação é permanente.`)) {
      try {
        await deleteStudent(student.id);
        showToast(`Aluno ${student.nome} excluído.`);
        onRefresh();
      } catch {
        showToast('Erro ao excluir aluno.', true);
      }
    }
  };

  if (isLoading) {
    return (
      <div className="students-view animate-fade-in">
        <p className="no-data">Carregando alunos...</p>
      </div>
    );
  }

  return (
    <div className="students-view animate-fade-in">
      <div className="view-header flex-header">
        <div>
          <h1>Gestão de Alunos</h1>
          <p className="section-subtitle">Matrículas, contratos, fotos e controle de pagamentos</p>
        </div>
        <button onClick={handleOpenRegisterModal} className="btn btn-primary">
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          Cadastrar Aluno
        </button>
      </div>

      {/* Barra de Filtros */}
      <div className="filter-bar glass-card">
        <input
          type="text"
          className="form-control search-input"
          placeholder="Buscar por nome, matrícula, modalidade ou telefone..."
          value={searchTerm}
          onChange={e => setSearchTerm(e.target.value)}
        />
        
        <div className="filter-selects">
          <label style={{ marginRight: '8px', fontSize: '0.9rem', color: 'var(--text-muted)' }}>Status:</label>
          <select 
            className="form-control" 
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value as any)}
            style={{ width: '150px' }}
          >
            <option value="Todos">Todos</option>
            <option value="Ativo">Ativos</option>
            <option value="Pendente">Pendentes</option>
            <option value="Inativo">Inativos</option>
          </select>
        </div>
      </div>

      {/* Tabela de Alunos */}
      <div className="glass-card">
        {filteredStudents.length === 0 ? (
          <p className="no-data">Nenhum aluno encontrado para os filtros selecionados.</p>
        ) : (
          <>
            {/* Tabela — Desktop */}
            <div className="table-container desktop-table">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>Aluno</th>
                    <th>Telefone</th>
                    <th>Plano</th>
                    <th>Valor</th>
                    <th>Venc.</th>
                    <th>Últ. Pagto</th>
                    <th>Contrato</th>
                    <th>Status</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map(student => (
                    <tr key={student.id}>
                      {/* Avatar e Nome */}
                      <td>
                        <div className="student-info-cell">
                          <div className="student-avatar-wrap">
                            {student.foto ? (
                              <img src={student.foto} alt={student.nome} className="student-avatar-img" />
                            ) : (
                              <div className="student-avatar-placeholder">
                                {student.nome.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                          </div>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <strong className="student-name-text">{student.nome}</strong>
                              <code className="student-id-code">#{student.id}</code>
                            </div>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '4px' }}>
                              {student.modalidades && student.modalidades.map(m => (
                                <span key={m} className="mod-tag">{m}</span>
                              ))}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td>{student.telefone}</td>
                      <td><span className="plan-badge">{student.plano}</span></td>
                      <td>R$ {student.valorMensalidade.toFixed(2)}</td>
                      <td>Dia {student.diaVencimento}</td>
                      <td>{student.dataUltimoPagamento ? student.dataUltimoPagamento.split('-').reverse().join('/') : '-'}</td>
                      
                      {/* Coluna de Contrato */}
                      <td>
                        {student.temContrato ? (
                          <button
                            type="button"
                            className="contract-badge-btn attached"
                            onClick={() => void openStudentContract(student)}
                            title={`Visualizar contrato: ${student.contratoNome || 'Anexo'}`}
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                              <polyline points="14 2 14 8 20 8" />
                              <line x1="16" y1="13" x2="8" y2="13" />
                              <line x1="16" y1="17" x2="8" y2="17" />
                            </svg>
                            Ver Contrato
                          </button>
                        ) : (
                          <span className="contract-badge-empty">
                            Sem Contrato
                          </span>
                        )}
                      </td>

                      <td>
                        <span className={`badge badge-${student.status.toLowerCase()}`}>
                          {student.status === 'Pendente' ? 'Vencido' : student.status}
                        </span>
                      </td>

                      <td>
                        <div className="actions-cell">
                          {(student.status === 'Pendente' || student.status === 'Ativo') && (
                            <button onClick={() => handleConfirmPayment(student.id)} className="btn btn-success btn-sm-action" title="Confirmar Pagamento">
                              R$ Receber
                            </button>
                          )}
                          <button onClick={() => handleOpenEditModal(student)} className="btn-icon" title="Editar">
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                          </button>
                          <button onClick={() => handleToggleActive(student)} className={`btn-icon ${student.status === 'Inativo' ? 'reactivate-btn' : 'deactivate-btn'}`} title={student.status === 'Inativo' ? 'Reativar' : 'Inativar'}>
                            {student.status === 'Inativo' ? (
                              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M20 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                            ) : (
                              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><line x1="8" y1="12" x2="16" y2="12"/></svg>
                            )}
                          </button>
                          <button onClick={() => handleDelete(student)} className="btn-icon delete-btn" title="Excluir">
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Cards — Mobile */}
            <div className="mobile-cards-list">
              {filteredStudents.map(student => (
                <div key={student.id} className="student-mobile-card">
                  <div className="smc-header">
                    <div className="smc-header-left">
                      <div className="student-avatar-wrap">
                        {student.foto ? (
                          <img src={student.foto} alt={student.nome} className="student-avatar-img" />
                        ) : (
                          <div className="student-avatar-placeholder">
                            {student.nome.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                      </div>
                      <div className="smc-info">
                        <strong className="smc-name">{student.nome}</strong>
                        <code className="smc-id">#{student.id} · {student.telefone}</code>
                      </div>
                    </div>
                    <span className={`badge badge-${student.status.toLowerCase()}`}>
                      {student.status === 'Pendente' ? 'Vencido' : student.status}
                    </span>
                  </div>

                  {student.modalidades && student.modalidades.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                      {student.modalidades.map(m => (
                        <span key={m} className="mod-tag">{m}</span>
                      ))}
                    </div>
                  )}

                  <div className="smc-details">
                    <div className="smc-detail-row"><span className="smc-label">Plano</span><span className="plan-badge">{student.plano}</span></div>
                    <div className="smc-detail-row"><span className="smc-label">Mensalidade</span><span className="smc-value">R$ {student.valorMensalidade.toFixed(2)}</span></div>
                    <div className="smc-detail-row"><span className="smc-label">Vencimento</span><span className="smc-value">Dia {student.diaVencimento}</span></div>
                    <div className="smc-detail-row"><span className="smc-label">Últ. Pagamento</span><span className="smc-value">{student.dataUltimoPagamento ? student.dataUltimoPagamento.split('-').reverse().join('/') : '—'}</span></div>
                    <div className="smc-detail-row">
                      <span className="smc-label">Contrato</span>
                      {student.temContrato ? (
                        <button
                          type="button"
                          className="contract-badge-btn attached"
                          onClick={() => void openStudentContract(student)}
                        >
                          📄 Ver Contrato
                        </button>
                      ) : (
                        <span className="contract-badge-empty">Sem Contrato</span>
                      )}
                    </div>
                  </div>

                  <div className="smc-actions">
                    {(student.status === 'Pendente' || student.status === 'Ativo') && (
                      <button onClick={() => handleConfirmPayment(student.id)} className="btn btn-success btn-sm-action" style={{ flex: 1 }}>💰 Receber</button>
                    )}
                    <button onClick={() => handleOpenEditModal(student)} className="btn-icon" title="Editar">
                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                    </button>
                    <button onClick={() => handleToggleActive(student)} className={`btn-icon ${student.status === 'Inativo' ? 'reactivate-btn' : 'deactivate-btn'}`}>
                      {student.status === 'Inativo' ? (
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M20 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                      ) : (
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><line x1="8" y1="12" x2="16" y2="12"/></svg>
                      )}
                    </button>
                    <button onClick={() => handleDelete(student)} className="btn-icon delete-btn">
                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Modal Cadastro e Edição */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingStudent ? `Editar Aluno - Matrícula #${formId}` : 'Cadastrar Novo Aluno'}
        footerButtons={
          <>
            <button className="btn btn-secondary" onClick={() => setIsModalOpen(false)}>
              Cancelar
            </button>
            <button className="btn btn-primary" onClick={handleSubmit} disabled={isSaving}>
              {isSaving ? 'Salvando...' : editingStudent ? 'Salvar Alterações' : 'Concluir Cadastro'}
            </button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="student-form">
          {/* Seção 1: Foto do Aluno com Câmera ao vivo */}
          <div className="student-photo-section">
            <div className="photo-preview-box">
              {formFoto ? (
                <img src={formFoto} alt="Foto do Aluno" className="photo-avatar-img" />
              ) : (
                <div className="photo-placeholder-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                  <span>Sem Foto</span>
                </div>
              )}
            </div>

            <div className="photo-controls">
              <div className="photo-controls-title">Foto do Aluno</div>
              <p className="photo-controls-desc">
                Tire uma foto ao vivo pelo notebook ou webcam externa ao fechar o contrato, ou carregue um arquivo.
              </p>

              <div className="photo-buttons-row">
                <button
                  type="button"
                  className="btn btn-primary btn-camera"
                  onClick={() => setCameraTarget('foto')}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
                    <circle cx="12" cy="13" r="4"/>
                  </svg>
                  Tirar Foto (Câmera)
                </button>

                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => fileInputPhotoRef.current?.click()}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="17 8 12 3 7 8" />
                    <line x1="12" y1="3" x2="12" y2="15" />
                  </svg>
                  Carregar Foto
                </button>

                {formFoto && (
                  <button
                    type="button"
                    className="btn btn-danger-ghost"
                    onClick={() => setFormFoto(null)}
                    title="Remover foto"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="3 6 5 6 21 6" />
                      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                    </svg>
                    Remover
                  </button>
                )}
              </div>

              <label className="consent-check">
                <input
                  type="checkbox"
                  checked={formConsentimento}
                  onChange={(e) => setFormConsentimento(e.target.checked)}
                />
                <span>
                  <strong>Autoriza reconhecimento facial</strong> para registro de presença pela foto da turma
                  (LGPD — dado biométrico; o aluno pode revogar a qualquer momento).
                </span>
              </label>

              {/* Input file invisível para foto */}
              <input
                ref={fileInputPhotoRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={handlePhotoFileChange}
              />
            </div>
          </div>

          <div className="form-row-2">
            <div className="form-group">
              <label>Matrícula (Código)</label>
              <input
                type="text"
                className="form-control"
                value={formId}
                disabled
              />
            </div>
            <div className="form-group">
              <label>Status do Aluno</label>
              <select
                className="form-control"
                value={formStatus}
                onChange={e => setFormStatus(e.target.value as any)}
              >
                <option value="Ativo">Ativo (Gera cobrança)</option>
                <option value="Inativo">Inativo (Bloqueado/Sem treino)</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label>Nome Completo do Aluno</label>
            <input
              type="text"
              className="form-control"
              placeholder="Digite o nome completo..."
              value={formNome}
              onChange={e => setFormNome(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label>Telefone / WhatsApp</label>
            <input
              type="text"
              className="form-control"
              placeholder="Ex: (11) 99999-9999"
              value={formTelefone}
              onChange={e => setFormTelefone(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label>Modalidades Praticadas</label>
            <div className="modalidades-checkboxes-grid">
              {['MMA', 'Muay Thai', 'Boxe', 'Jiu-Jitsu', 'Muay Thai Feminino', 'Muay Thai Kids', 'Preparação Física', 'Capoeira'].map(m => (
                <label key={m} style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.9rem', color: 'var(--text-main)' }}>
                  <input
                    type="checkbox"
                    checked={formModalidades.includes(m)}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setFormModalidades([...formModalidades, m]);
                      } else {
                        setFormModalidades(formModalidades.filter(x => x !== m));
                      }
                    }}
                  />
                  {m}
                </label>
              ))}
            </div>
          </div>

          <div className="form-row-3">
            <div className="form-group">
              <label>Plano</label>
              <select
                className="form-control"
                value={formPlano}
                onChange={e => setFormPlano(e.target.value as any)}
              >
                <option value="Mensal">Mensal</option>
                <option value="Trimestral">Trimestral</option>
                <option value="Anual">Anual</option>
              </select>
            </div>

            <div className="form-group">
              <label>Valor Mensalidade (R$)</label>
              <input
                type="number"
                className="form-control"
                value={formValor}
                onChange={e => setFormValor(Number(e.target.value))}
                min="0"
                step="0.01"
              />
            </div>

            <div className="form-group">
              <label>Dia de Vencimento</label>
              <select
                className="form-control"
                value={formVencimento}
                onChange={e => setFormVencimento(Number(e.target.value))}
              >
                {Array.from({ length: 30 }, (_, i) => i + 1).map(day => (
                  <option key={day} value={day}>Dia {day}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Seção 2: Contrato do Aluno */}
          <div className="contract-form-section">
            <div className="contract-section-header">
              <div className="contract-title-wrap">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--accent-purple, #a5b4fc)" strokeWidth="2.5">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="16" y1="13" x2="8" y2="13" />
                  <line x1="16" y1="17" x2="8" y2="17" />
                </svg>
                <h4>Contrato do Aluno</h4>
              </div>
              <span className="contract-subtitle">PDF ou Imagem do contrato assinado</span>
            </div>

            {formContratoUrl ? (
              <div className="contract-card-attached">
                <div className="contract-file-info">
                  <div className="contract-icon-box">
                    <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                    </svg>
                  </div>
                  <div>
                    <span className="contract-filename">{formContratoNome || 'Contrato-assinado.pdf'}</span>
                    <span className="contract-status-tag">Documento Anexado</span>
                  </div>
                </div>

                <div className="contract-actions">
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    onClick={() => setViewingContract({
                      url: formContratoUrl,
                      nome: formContratoNome || 'contrato.pdf',
                      alunoNome: formNome || 'Aluno'
                    })}
                  >
                    Visualizar
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    onClick={() => handleDownloadContract(formContratoUrl, formContratoNome || 'contrato.pdf')}
                  >
                    Baixar
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-camera"
                    onClick={() => setCameraTarget('contrato')}
                    title="Tirar nova foto do contrato físico pela câmera"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
                      <circle cx="12" cy="13" r="4"/>
                    </svg>
                    Fotografar Novamente
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    onClick={() => fileInputContractRef.current?.click()}
                    title="Carregar arquivo PDF ou imagem"
                  >
                    Trocar Arquivo
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger-ghost"
                    onClick={() => {
                      setContrato(null, null);
                    }}
                  >
                    Remover
                  </button>
                </div>
              </div>
            ) : (
              <div className="contract-options-panel">
                <div className="contract-buttons-dual">
                  <button
                    type="button"
                    className="contract-option-btn camera-opt"
                    onClick={() => setCameraTarget('contrato')}
                  >
                    <div className="cob-icon camera-bg">
                      <svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                        <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
                        <circle cx="12" cy="13" r="4"/>
                      </svg>
                    </div>
                    <div className="cob-text">
                      <strong>Fotografar Contrato Físico (Câmera)</strong>
                      <span>Tire uma foto do contrato em papel assinado pela webcam ou notebook</span>
                    </div>
                    <span className="cob-badge">Câmera Externa / Notebook</span>
                  </button>

                  <button
                    type="button"
                    className="contract-option-btn file-opt"
                    onClick={() => fileInputContractRef.current?.click()}
                  >
                    <div className="cob-icon file-bg">
                      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                        <polyline points="14 2 14 8 20 8" />
                        <line x1="12" y1="18" x2="12" y2="12" />
                        <line x1="9" y1="15" x2="15" y2="15" />
                      </svg>
                    </div>
                    <div className="cob-text">
                      <strong>Carregar Arquivo do Computador</strong>
                      <span>Anexe um PDF ou imagem já digitalizada</span>
                    </div>
                  </button>
                </div>
              </div>
            )}

            {/* Input file invisível para Contrato */}
            <input
              ref={fileInputContractRef}
              type="file"
              accept=".pdf,image/*,.doc,.docx"
              style={{ display: 'none' }}
              onChange={handleContractFileChange}
            />
          </div>
        </form>
      </Modal>

      {/* Modal da Câmera (Notebook / Webcam Externa - Foto do Aluno ou Contrato Físico) */}
      <CameraCaptureModal
        isOpen={cameraTarget !== null}
        onClose={() => setCameraTarget(null)}
        mode={cameraTarget === 'contrato' ? 'document' : 'avatar'}
        title={cameraTarget === 'contrato' ? 'Fotografar Contrato Físico do Aluno' : 'Capturar Foto do Aluno'}
        subtitle={
          cameraTarget === 'contrato'
            ? `Posicione o contrato assinado de ${formNome || 'novo aluno'} em frente à câmera`
            : `Aluno: ${formNome || 'Novo Aluno'}`
        }
        studentName={formNome || 'Aluno'}
        onCapture={async (dataUrl) => {
          const target = cameraTarget;
          setCameraTarget(null);
          try {
            if (target === 'contrato') {
              const today = getLocalDateString();
              const cleanName = (formNome.trim() || 'aluno').replace(/\s+/g, '_');
              setContrato(await compressImage(dataUrl, CONTRACT_MAX_DIM, 0.8), `Contrato_Fisico_${cleanName}_${today}.jpg`);
              showToast('Foto do contrato físico capturada e vinculada com sucesso!');
            } else {
              setFormFoto(await compressImage(dataUrl, PHOTO_MAX_DIM, 0.82));
              showToast('Foto do aluno capturada com sucesso!');
            }
          } catch {
            showToast('Erro ao processar a imagem capturada.', true);
          }
        }}
      />

      {/* Modal Visualizador de Contrato */}
      {viewingContract && (
        <Modal
          isOpen={true}
          onClose={() => setViewingContract(null)}
          title={`Contrato: ${viewingContract.alunoNome}`}
          footerButtons={
            <>
              <button
                className="btn btn-secondary"
                onClick={() => handleDownloadContract(viewingContract.url, viewingContract.nome)}
              >
                Baixar Arquivo ({viewingContract.nome})
              </button>
              <button className="btn btn-primary" onClick={() => setViewingContract(null)}>
                Fechar
              </button>
            </>
          }
        >
          <div className="contract-viewer-content">
            {viewingContract.url.startsWith('data:application/pdf') || viewingContract.nome.toLowerCase().endsWith('.pdf') ? (
              <iframe
                src={viewingContract.url}
                title={`Contrato de ${viewingContract.alunoNome}`}
                className="contract-iframe"
              />
            ) : viewingContract.url.startsWith('data:image/') || /\.(jpg|jpeg|png|webp)$/i.test(viewingContract.nome) ? (
              <div className="contract-img-container">
                <img src={viewingContract.url} alt="Contrato do Aluno" className="contract-full-img" />
              </div>
            ) : (
              <div className="contract-fallback-box">
                <p>Este formato de arquivo não pode ser visualizado diretamente no navegador.</p>
                <button
                  className="btn btn-primary"
                  onClick={() => handleDownloadContract(viewingContract.url, viewingContract.nome)}
                >
                  Baixar e Abrir Arquivo
                </button>
              </div>
            )}
          </div>
        </Modal>
      )}

      <style>{`
        .flex-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 24px;
          flex-wrap: wrap;
          gap: 12px;
        }

        .filter-selects {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .plan-badge {
          background: rgba(127, 86, 218, 0.12);
          color: #a5b4fc;
          padding: 4px 8px;
          border-radius: 6px;
          font-weight: 500;
          font-size: 0.85rem;
          white-space: nowrap;
        }

        /* Avatar do Aluno na Tabela */
        .student-info-cell {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .student-avatar-wrap {
          width: 44px;
          height: 44px;
          border-radius: 10px;
          overflow: hidden;
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(127, 86, 218, 0.3);
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .student-avatar-img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .student-avatar-placeholder {
          font-size: 0.95rem;
          font-weight: 700;
          color: #a5b4fc;
          background: linear-gradient(135deg, rgba(127, 86, 218, 0.3) 0%, rgba(99, 102, 241, 0.15) 100%);
          width: 100%;
          height: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .student-name-text {
          font-size: 0.95rem;
          color: #f8fafc;
        }

        .student-id-code {
          font-size: 0.72rem;
          color: var(--text-muted);
          background: rgba(255, 255, 255, 0.04);
          padding: 1px 5px;
          border-radius: 4px;
        }

        .mod-tag {
          font-size: 0.65rem;
          background: rgba(0, 242, 254, 0.08);
          color: var(--accent-cyan);
          border: 1px solid rgba(0, 242, 254, 0.15);
          padding: 2px 6px;
          border-radius: 4px;
          font-weight: bold;
          text-transform: uppercase;
        }

        /* Badges de Contrato */
        .contract-badge-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 4px 10px;
          border-radius: 6px;
          font-size: 0.78rem;
          font-weight: 600;
          cursor: pointer;
          border: 1px solid transparent;
          transition: all 0.2s;
        }

        .contract-badge-btn.attached {
          background: rgba(34, 197, 94, 0.15);
          color: #4ade80;
          border-color: rgba(34, 197, 94, 0.35);
        }

        .contract-badge-btn.attached:hover {
          background: rgba(34, 197, 94, 0.25);
          transform: translateY(-1px);
          box-shadow: 0 2px 10px rgba(34, 197, 94, 0.25);
        }

        .contract-badge-empty {
          font-size: 0.76rem;
          color: var(--text-muted);
          opacity: 0.7;
        }

        .actions-cell {
          display: flex;
          gap: 6px;
          align-items: center;
        }

        .btn-sm-action {
          padding: 6px 10px;
          font-size: 0.78rem;
          border-radius: var(--border-radius-sm);
        }

        .delete-btn:hover {
          color: var(--accent-danger) !important;
          border-color: rgba(255, 71, 126, 0.3) !important;
          background: rgba(255, 71, 126, 0.05) !important;
        }

        .deactivate-btn:hover {
          color: var(--accent-warning) !important;
          border-color: rgba(255, 184, 48, 0.3) !important;
        }

        .reactivate-btn:hover {
          color: var(--accent-neon) !important;
          border-color: rgba(0, 255, 135, 0.3) !important;
        }

        /* Foto do Aluno dentro do Modal de Cadastro */
        .student-photo-section {
          display: flex;
          align-items: center;
          gap: 18px;
          padding: 16px;
          background: rgba(255, 255, 255, 0.02);
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 12px;
          margin-bottom: 18px;
        }

        .photo-preview-box {
          width: 86px;
          height: 86px;
          border-radius: 16px;
          overflow: hidden;
          background: #090c15;
          border: 2px solid rgba(127, 86, 218, 0.4);
          box-shadow: 0 0 20px rgba(127, 86, 218, 0.2);
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .photo-avatar-img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .photo-placeholder-icon {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 4px;
          color: var(--text-muted);
          font-size: 0.7rem;
        }

        .photo-controls {
          flex: 1;
        }

        .photo-controls-title {
          font-weight: 700;
          font-size: 0.95rem;
          color: #ffffff;
        }

        .photo-controls-desc {
          margin: 3px 0 10px;
          font-size: 0.78rem;
          color: var(--text-muted);
          line-height: 1.3;
        }

        .photo-buttons-row {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
        }

        .btn-camera {
          background: linear-gradient(135deg, #7f56da 0%, #6366f1 100%) !important;
          font-weight: 600;
        }

        .btn-danger-ghost {
          background: rgba(255, 71, 126, 0.1) !important;
          color: #ff477e !important;
          border: 1px solid rgba(255, 71, 126, 0.3) !important;
        }

        .btn-danger-ghost:hover {
          background: rgba(255, 71, 126, 0.2) !important;
        }

        /* Seção do Contrato dentro do Modal */
        .contract-form-section {
          margin-top: 18px;
          padding: 16px;
          background: rgba(255, 255, 255, 0.02);
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 12px;
        }

        .contract-section-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 12px;
          flex-wrap: wrap;
          gap: 6px;
        }

        .contract-title-wrap {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .contract-title-wrap h4 {
          margin: 0;
          font-size: 0.95rem;
          color: #ffffff;
        }

        .contract-subtitle {
          font-size: 0.78rem;
          color: var(--text-muted);
        }

        .contract-options-panel {
          width: 100%;
        }

        .contract-buttons-dual {
          display: grid;
          grid-template-columns: 1.2fr 1fr;
          gap: 12px;
        }

        .contract-option-btn {
          position: relative;
          display: flex;
          align-items: center;
          gap: 14px;
          padding: 16px;
          border-radius: 12px;
          cursor: pointer;
          text-align: left;
          transition: all 0.22s ease-out;
          border: 1px solid rgba(255, 255, 255, 0.1);
        }

        .contract-option-btn.camera-opt {
          background: linear-gradient(135deg, rgba(34, 197, 94, 0.12) 0%, rgba(6, 78, 59, 0.25) 100%);
          border-color: rgba(34, 197, 94, 0.35);
        }

        .contract-option-btn.camera-opt:hover {
          background: linear-gradient(135deg, rgba(34, 197, 94, 0.2) 0%, rgba(6, 78, 59, 0.35) 100%);
          border-color: rgba(34, 197, 94, 0.7);
          transform: translateY(-2px);
          box-shadow: 0 8px 24px rgba(34, 197, 94, 0.25);
        }

        .contract-option-btn.file-opt {
          background: rgba(255, 255, 255, 0.03);
          border-color: rgba(255, 255, 255, 0.12);
        }

        .contract-option-btn.file-opt:hover {
          background: rgba(255, 255, 255, 0.06);
          border-color: rgba(127, 86, 218, 0.5);
          transform: translateY(-2px);
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.3);
        }

        .cob-icon {
          width: 48px;
          height: 48px;
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }

        .cob-icon.camera-bg {
          background: rgba(34, 197, 94, 0.2);
          color: #4ade80;
          box-shadow: 0 0 16px rgba(34, 197, 94, 0.25);
        }

        .cob-icon.file-bg {
          background: rgba(127, 86, 218, 0.2);
          color: #c084fc;
        }

        .cob-text {
          display: flex;
          flex-direction: column;
          gap: 3px;
          flex: 1;
        }

        .cob-text strong {
          font-size: 0.92rem;
          color: #f8fafc;
        }

        .cob-text span {
          font-size: 0.76rem;
          color: var(--text-muted);
          line-height: 1.3;
        }

        .cob-badge {
          position: absolute;
          top: -8px;
          right: 12px;
          background: #22c55e;
          color: #052e16;
          font-size: 0.65rem;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          padding: 2px 8px;
          border-radius: 10px;
          box-shadow: 0 2px 8px rgba(34, 197, 94, 0.4);
        }

        @media (max-width: 680px) {
          .contract-buttons-dual {
            grid-template-columns: 1fr;
          }
        }

        .contract-card-attached {
          background: rgba(34, 197, 94, 0.06);
          border: 1px solid rgba(34, 197, 94, 0.3);
          border-radius: 10px;
          padding: 14px 16px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 12px;
        }

        .contract-file-info {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .contract-icon-box {
          width: 38px;
          height: 38px;
          border-radius: 8px;
          background: rgba(34, 197, 94, 0.15);
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .contract-filename {
          font-weight: 600;
          font-size: 0.88rem;
          color: #f8fafc;
          display: block;
        }

        .contract-status-tag {
          font-size: 0.72rem;
          color: #4ade80;
        }

        .contract-actions {
          display: flex;
          gap: 6px;
          flex-wrap: wrap;
        }

        /* Modal do Visualizador de Contrato */
        .contract-viewer-content {
          min-height: 480px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .contract-iframe {
          width: 100%;
          height: 520px;
          border: none;
          border-radius: 8px;
          background: #ffffff;
        }

        .contract-img-container {
          max-height: 520px;
          overflow: auto;
          text-align: center;
        }

        .contract-full-img {
          max-width: 100%;
          border-radius: 8px;
        }

        .contract-fallback-box {
          text-align: center;
          padding: 30px;
        }

        /* Formulários do Modal */
        .form-row-2 {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 16px;
        }

        .form-row-3 {
          display: grid;
          grid-template-columns: 1.2fr 1fr 1fr;
          gap: 16px;
        }

        .modalidades-checkboxes-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
          gap: 10px;
          padding: 12px;
          background: var(--bg-input);
          border: 1px solid var(--border-color);
          border-radius: var(--border-radius-md);
          margin-top: 4px;
        }

        /* Mobile card list */
        .mobile-cards-list {
          display: none;
          flex-direction: column;
          gap: 12px;
        }

        .student-mobile-card {
          background: rgba(255,255,255,0.02);
          border: 1px solid var(--border-color);
          border-radius: var(--border-radius-md);
          padding: 14px;
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .smc-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 8px;
        }

        .smc-header-left {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .smc-info { display: flex; flex-direction: column; gap: 2px; }
        .smc-name { font-size: 1rem; font-weight: 700; color: #f8fafc; }
        .smc-id { font-size: 0.75rem; color: var(--text-muted); }

        .smc-details {
          display: flex;
          flex-direction: column;
          gap: 6px;
          background: rgba(0,0,0,0.15);
          border-radius: 8px;
          padding: 10px;
        }

        .smc-detail-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 0.875rem;
        }

        .smc-label { color: var(--text-muted); font-size: 0.8rem; }
        .smc-value { color: var(--text-main); font-weight: 500; }

        .smc-actions {
          display: flex;
          gap: 8px;
          align-items: center;
          flex-wrap: wrap;
        }

        @media (max-width: 768px) {
          .flex-header {
            flex-direction: column;
            align-items: flex-start;
            gap: 12px;
          }
          .flex-header .btn {
            width: 100%;
            justify-content: center;
          }
          .form-row-2, .form-row-3 {
            grid-template-columns: 1fr;
          }
          .desktop-table {
            display: none;
          }
          .mobile-cards-list {
            display: flex;
          }
          .filter-selects {
            width: 100%;
          }
          .student-photo-section {
            flex-direction: column;
            text-align: center;
          }
          .photo-buttons-row {
            justify-content: center;
          }
        }
      `}</style>
    </div>
  );
};

export default Alunos;
