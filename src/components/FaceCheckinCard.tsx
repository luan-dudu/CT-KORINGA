import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Student } from '../db/localDb';
import { addClassAttendance, getSettings, saveSettings } from '../db/api';
import { analyzeClassPhoto, eligibleStudents, type FaceAnalysis } from '../services/faceCheckin';
import { compressImage } from '../utils/image';
import { CameraCaptureModal } from './CameraCaptureModal';

interface FaceCheckinCardProps {
  students: Student[]; // alunos não inativos
  showToast: (message: string, isError?: boolean) => void;
  onDone: () => void;
}

const MODALIDADES = ['Muay Thai', 'Boxe', 'Jiu-Jitsu', 'MMA', 'Muay Thai Feminino', 'Muay Thai Kids', 'Preparação Física', 'Capoeira'];
const AUTO_SELECT_CONFIDENCE = 0.7;

const nowHHMM = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export const FaceCheckinCard: React.FC<FaceCheckinCardProps> = ({ students, showToast, onDone }) => {
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [model, setModel] = useState<string | null>(null);
  const [keyInput, setKeyInput] = useState('');
  const [showConfig, setShowConfig] = useState(false);
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  const [modalidade, setModalidade] = useState(MODALIDADES[0]);
  const [horario, setHorario] = useState(nowHHMM());
  const [photo, setPhoto] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [analysis, setAnalysis] = useState<FaceAnalysis | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [extraStudent, setExtraStudent] = useState('');

  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    getSettings()
      .then((s) => {
        setApiKey(s.geminiApiKey);
        setModel(s.geminiModel);
      })
      .catch(() => showToast('Erro ao carregar configuração da IA.', true))
      .finally(() => setSettingsLoaded(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const eligible = useMemo(() => eligibleStudents(students), [students]);
  const byId = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);
  const aula = `${modalidade} ${horario}`.trim();

  const resetResult = () => {
    setAnalysis(null);
    setSelected(new Set());
  };

  const handleSaveKey = async () => {
    const key = keyInput.trim();
    if (key.length < 20) {
      showToast('Cole a chave completa do Gemini (começa com "AIza").', true);
      return;
    }
    try {
      await saveSettings({ geminiApiKey: key });
      setApiKey(key);
      setKeyInput('');
      setShowConfig(false);
      showToast('Chave do Gemini salva!');
    } catch {
      showToast('Erro ao salvar a chave.', true);
    }
  };

  const handleRemoveKey = async () => {
    if (!window.confirm('Remover a chave do Gemini?')) return;
    await saveSettings({ geminiApiKey: null });
    setApiKey(null);
    showToast('Chave removida.');
  };

  const loadPhoto = async (dataUrl: string) => {
    try {
      setPhoto(await compressImage(dataUrl, 1600, 0.85));
      resetResult();
    } catch {
      showToast('Não foi possível ler esta imagem.', true);
    }
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Selecione uma imagem (JPG ou PNG).', true);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' && void loadPhoto(reader.result);
    reader.readAsDataURL(file);
  };

  const handleAnalyze = async () => {
    if (!photo || !apiKey) return;
    setAnalyzing(true);
    resetResult();
    try {
      const result = await analyzeClassPhoto(photo, students, apiKey, model);
      setAnalysis(result);
      setSelected(new Set(result.matches.filter((m) => m.confidence >= AUTO_SELECT_CONFIDENCE).map((m) => m.studentId)));
      showToast(`${result.facesDetected} rosto(s) na foto, ${result.matches.length} aluno(s) reconhecido(s). Confira antes de confirmar.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      showToast(/API key|API_KEY|permission/i.test(msg) ? 'Chave do Gemini inválida ou sem permissão.' : `Erro na análise: ${msg}`, true);
    } finally {
      setAnalyzing(false);
    }
  };

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const addExtra = () => {
    if (!extraStudent || !analysis) return;
    if (!analysis.matches.some((m) => m.studentId === extraStudent)) {
      setAnalysis({ ...analysis, matches: [...analysis.matches, { studentId: extraStudent, confidence: 1, posicao: 'Adicionado manualmente' }] });
    }
    setSelected((prev) => new Set(prev).add(extraStudent));
    setExtraStudent('');
  };

  const handleConfirm = async () => {
    if (selected.size === 0) {
      showToast('Selecione ao menos um aluno.', true);
      return;
    }
    setSaving(true);
    try {
      const res = await addClassAttendance([...selected], aula, 'foto');
      showToast(res.message, !res.success);
      if (res.success) {
        setPhoto(null);
        resetResult();
        onDone();
      }
    } catch {
      showToast('Erro ao registrar as presenças.', true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="glass-card face-checkin-card" style={{ marginBottom: 24 }}>
      <div className="list-header-flex" style={{ gap: 12, flexWrap: 'wrap' }}>
        <h3 style={{ margin: 0 }}>📸 Check-in pela Foto da Turma</h3>
        {settingsLoaded && apiKey && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowConfig((v) => !v)}>
            ⚙️ IA
          </button>
        )}
      </div>
      <p className="section-subtitle" style={{ margin: '6px 0 16px' }}>
        Tire uma foto da turma: a IA (Google Gemini) reconhece os alunos pelo rosto e marca presença na aula.
        Você confere a lista antes de confirmar.
      </p>

      {!settingsLoaded ? (
        <p className="no-data">Carregando...</p>
      ) : !apiKey || showConfig ? (
        <div className="face-config">
          {apiKey ? (
            <p style={{ marginBottom: 12 }}>
              ✅ Chave do Gemini configurada.{' '}
              <button type="button" className="btn btn-danger btn-sm" onClick={() => void handleRemoveKey()}>
                Remover chave
              </button>
            </p>
          ) : (
            <p style={{ marginBottom: 12 }}>Para ativar, cole uma chave da API do Google Gemini (gratuita):</p>
          )}
          <ol style={{ paddingLeft: 20, lineHeight: 1.7, marginBottom: 12 }}>
            <li>
              Abra <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">aistudio.google.com/apikey</a> com a sua conta Google.
            </li>
            <li>Clique em <strong>Create API key</strong> (Criar chave de API) e copie a chave (começa com <code>AIza</code>).</li>
            <li>Cole abaixo e salve.</li>
          </ol>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <input
              className="form-control"
              style={{ flex: '1 1 220px' }}
              type="password"
              placeholder="AIza..."
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              autoComplete="off"
            />
            <button type="button" className="btn btn-primary" onClick={() => void handleSaveKey()}>
              {apiKey ? 'Trocar chave' : 'Salvar chave'}
            </button>
          </div>
        </div>
      ) : (
        <>
          {eligible.length === 0 ? (
            <div className="face-warning">
              ⚠️ Nenhum aluno está apto ao reconhecimento ainda. Em <strong>Alunos & Cobrança</strong>, edite cada aluno,
              adicione a <strong>foto do rosto</strong> e marque <strong>“Autoriza reconhecimento facial”</strong>.
            </div>
          ) : (
            <p className="face-hint">
              {eligible.length} de {students.length} alunos ativos têm foto e autorização para reconhecimento.
            </p>
          )}

          <div className="face-aula-row">
            <div className="form-group">
              <label>Aula / Turma</label>
              <select className="form-control" value={modalidade} onChange={(e) => setModalidade(e.target.value)}>
                {MODALIDADES.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Horário</label>
              <input type="time" className="form-control" value={horario} onChange={(e) => setHorario(e.target.value)} />
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
            <button type="button" className="btn btn-primary" onClick={() => setCameraOpen(true)}>
              📷 Tirar foto
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => fileRef.current?.click()}>
              ⬆️ Enviar foto
            </button>
            <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleFile} />
          </div>

          {photo && (
            <div className="face-photo-wrap">
              <img src={photo} alt="Foto da turma" className="face-photo" />
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-success"
                  disabled={analyzing || eligible.length === 0}
                  onClick={() => void handleAnalyze()}
                >
                  {analyzing ? '🔎 Analisando rostos...' : '🔎 Reconhecer alunos'}
                </button>
                <button type="button" className="btn btn-secondary" disabled={analyzing} onClick={() => { setPhoto(null); resetResult(); }}>
                  Descartar foto
                </button>
              </div>
            </div>
          )}

          {analysis && (
            <div className="face-results">
              <h4 style={{ margin: '18px 0 8px' }}>
                Resultado — aula “{aula}” · {analysis.facesDetected} rosto(s) na foto
              </h4>
              {analysis.matches.length === 0 ? (
                <p className="no-data">Nenhum aluno reconhecido. Adicione manualmente abaixo, se quiser.</p>
              ) : (
                <ul className="face-match-list">
                  {analysis.matches.map((m) => {
                    const s = byId.get(m.studentId);
                    if (!s) return null;
                    const pct = Math.round(m.confidence * 100);
                    return (
                      <li key={m.studentId} className={selected.has(m.studentId) ? 'on' : ''}>
                        <label>
                          <input type="checkbox" checked={selected.has(m.studentId)} onChange={() => toggle(m.studentId)} />
                          {s.foto ? <img src={s.foto} alt="" /> : <span className="face-avatar">{s.nome[0]}</span>}
                          <span className="face-name">
                            <strong>{s.nome}</strong>
                            <small>#{s.id}{m.posicao ? ` · ${m.posicao}` : ''}</small>
                          </span>
                          <span className={`badge ${pct >= 80 ? 'badge-active' : pct >= 60 ? 'badge-pending' : 'badge-danger'}`}>{pct}%</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}

              {analysis.unmatched.length > 0 && (
                <p className="face-hint" style={{ marginTop: 10 }}>
                  👤 {analysis.unmatched.length} rosto(s) não reconhecido(s)
                  {analysis.unmatched.some((u) => u !== 'Rosto não identificado') && `: ${analysis.unmatched.join('; ')}`}.
                  Podem ser alunos sem foto/autorização, visitantes ou fotos de baixa qualidade.
                </p>
              )}

              <div className="face-aula-row" style={{ marginTop: 12 }}>
                <select className="form-control" value={extraStudent} onChange={(e) => setExtraStudent(e.target.value)}>
                  <option value="">+ Adicionar aluno que não foi reconhecido...</option>
                  {students
                    .filter((s) => !analysis.matches.some((m) => m.studentId === s.id))
                    .map((s) => (
                      <option key={s.id} value={s.id}>#{s.id} - {s.nome}</option>
                    ))}
                </select>
                <button type="button" className="btn btn-secondary" disabled={!extraStudent} onClick={addExtra}>
                  Adicionar
                </button>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                style={{ marginTop: 14, width: '100%' }}
                disabled={saving || selected.size === 0}
                onClick={() => void handleConfirm()}
              >
                {saving ? 'Registrando...' : `✅ Confirmar presença de ${selected.size} aluno(s)`}
              </button>
            </div>
          )}
        </>
      )}

      <CameraCaptureModal
        isOpen={cameraOpen}
        onClose={() => setCameraOpen(false)}
        mode="document"
        title="Foto da Turma"
        subtitle={`Aula: ${aula}`}
        studentName="Turma"
        onCapture={(dataUrl) => {
          setCameraOpen(false);
          void loadPhoto(dataUrl);
        }}
      />

      <style>{`
        .face-hint { color: var(--text-secondary, #9a9ab0); font-size: 0.88rem; margin-bottom: 12px; }
        .face-warning { background: rgba(245, 158, 11, 0.1); border: 1px solid rgba(245, 158, 11, 0.35); border-radius: 12px; padding: 12px 14px; margin-bottom: 14px; font-size: 0.9rem; line-height: 1.5; }
        .face-aula-row { display: grid; grid-template-columns: 1fr auto; gap: 10px; align-items: end; }
        .face-aula-row .form-group { margin: 0; }
        .face-photo-wrap { display: grid; gap: 12px; }
        .face-photo { width: 100%; max-height: 360px; object-fit: contain; border-radius: 12px; background: #000; }
        .face-match-list { list-style: none; padding: 0; margin: 0; display: grid; gap: 8px; }
        .face-match-list li { border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; transition: border-color .2s, background .2s; }
        .face-match-list li.on { border-color: rgba(34,197,94,0.5); background: rgba(34,197,94,0.06); }
        .face-match-list label { display: flex; align-items: center; gap: 10px; padding: 8px 12px; cursor: pointer; }
        .face-match-list img, .face-avatar { width: 40px; height: 40px; border-radius: 50%; object-fit: cover; flex-shrink: 0; display: grid; place-items: center; background: rgba(255,255,255,0.08); }
        .face-name { flex: 1; min-width: 0; display: flex; flex-direction: column; }
        .face-name strong, .face-name small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .face-name small { color: var(--text-secondary, #9a9ab0); }
        @media (max-width: 520px) { .face-aula-row { grid-template-columns: 1fr; } }
      `}</style>
    </div>
  );
};
