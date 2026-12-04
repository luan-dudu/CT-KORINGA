import React, { useEffect } from 'react';
import './LegalModal.css';

export type LegalDoc = 'privacidade' | 'termos';

interface LegalModalProps {
  doc: LegalDoc;
  onClose: () => void;
  onSwitch: (doc: LegalDoc) => void;
}

const UPDATED_AT = '03/12/2026';
const CONTATO_WHATS = 'https://wa.me/553591695650';

const Privacidade: React.FC = () => (
  <>
    <p>
      Esta Política explica como o <strong>CT Koringa Fight Team</strong> (Pouso Alegre/MG) coleta, usa e protege dados
      pessoais, em conformidade com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018 — LGPD).
    </p>

    <h3>1. Quais dados coletamos</h3>
    <ul>
      <li><strong>Visitantes do site:</strong> não pedimos cadastro nem usamos cookies de rastreamento ou publicidade próprios.</li>
      <li>
        <strong>Alunos matriculados:</strong> nome, telefone, plano, modalidades, datas de matrícula e pagamento,
        registros de presença, compras na loja do CT, foto de identificação e cópia do contrato assinado.
      </li>
    </ul>

    <h3>2. Para que usamos</h3>
    <ul>
      <li>Gerenciar a matrícula, o contrato e o controle de acesso aos treinos (execução de contrato — art. 7º, V).</li>
      <li>Controlar mensalidades, enviar lembretes de vencimento e manter registros financeiros (obrigação legal e legítimo interesse).</li>
      <li>A foto é usada apenas para identificação do aluno no sistema interno — nunca é publicada sem autorização específica.</li>
      <li>
        <strong>Reconhecimento facial (opcional):</strong> somente com consentimento específico do aluno (ou responsável),
        a foto cadastrada é comparada com a foto da turma para registrar presença. Por ser dado biométrico (dado
        sensível — art. 11 da LGPD), a comparação é feita pelo serviço Google Gemini apenas no momento do check-in;
        a foto da turma não fica armazenada. O consentimento pode ser revogado a qualquer momento, sem prejuízo da matrícula.
      </li>
    </ul>

    <h3>3. Compartilhamento</h3>
    <p>
      Não vendemos nem cedemos dados. Eles ficam em provedores de tecnologia contratados para operar o sistema
      (hospedagem Netlify, banco de dados Neon e, para quem autorizou o reconhecimento facial, Google Gemini), com acesso restrito à administração do CT por login e senha.
      Lembretes de cobrança podem ser enviados a um grupo interno da administração no Telegram.
    </p>

    <h3>4. Conteúdo de terceiros neste site</h3>
    <p>
      A galeria, os vídeos e o mapa são exibidos a partir do Instagram (Meta) e do Google Maps. Ao carregar essas
      seções, esses serviços podem coletar dados de navegação conforme suas próprias políticas de privacidade.
    </p>

    <h3>5. Por quanto tempo guardamos</h3>
    <p>
      Enquanto o aluno estiver matriculado e, após o encerramento, pelo prazo necessário para cumprir obrigações
      legais e contábeis (em regra, até 5 anos). Depois disso, os dados são excluídos ou anonimizados.
    </p>

    <h3>6. Segurança</h3>
    <p>
      Conexão criptografada (HTTPS), acesso ao painel apenas com autenticação, bloqueio de tentativas repetidas de
      login e armazenamento em banco de dados com acesso restrito.
    </p>

    <h3>7. Seus direitos</h3>
    <p>
      Você pode solicitar a qualquer momento: confirmação e acesso aos seus dados, correção, exclusão, portabilidade,
      informação sobre compartilhamento e revogação de consentimento (art. 18 da LGPD). Basta falar com a recepção
      do CT ou pelo{' '}
      <a href={CONTATO_WHATS} target="_blank" rel="noopener noreferrer">WhatsApp oficial</a>. Responderemos em até 15 dias.
    </p>

    <h3>8. Menores de idade</h3>
    <p>Dados de alunos menores de 18 anos são tratados somente com autorização do responsável legal, que assina o contrato.</p>
  </>
);

const Termos: React.FC = () => (
  <>
    <p>
      Ao usar este site você concorda com estes Termos. Se não concordar, por favor não utilize o site.
    </p>

    <h3>1. Sobre o site</h3>
    <p>
      Este site apresenta o <strong>CT Koringa Fight Team</strong>, suas modalidades, horários e canais de contato. As
      informações sobre aulas, valores e horários são ilustrativas e podem mudar — confirme sempre com a equipe pelo
      WhatsApp antes de se matricular.
    </p>

    <h3>2. Matrícula e prática esportiva</h3>
    <ul>
      <li>A matrícula, os valores e as regras de cancelamento são definidos no contrato assinado presencialmente.</li>
      <li>
        Artes marciais envolvem contato físico e risco de lesões. Recomendamos avaliação médica antes de iniciar e o
        cumprimento das orientações dos professores.
      </li>
      <li>Aula experimental mediante agendamento prévio e disponibilidade de vagas.</li>
    </ul>

    <h3>3. Área administrativa</h3>
    <p>
      O painel de gestão é de uso exclusivo da equipe autorizada do CT. Tentativas de acesso não autorizado são
      registradas e bloqueadas.
    </p>

    <h3>4. Propriedade intelectual</h3>
    <p>
      Marca, logotipo, fotos e vídeos do CT Koringa pertencem ao CT ou a seus autores e não podem ser reproduzidos
      sem autorização.
    </p>

    <h3>5. Links externos</h3>
    <p>
      O site contém links e conteúdos incorporados de terceiros (Instagram, WhatsApp, Google Maps), que seguem seus
      próprios termos de uso.
    </p>

    <h3>6. Contato</h3>
    <p>
      Dúvidas sobre estes Termos: fale com a gente pelo{' '}
      <a href={CONTATO_WHATS} target="_blank" rel="noopener noreferrer">WhatsApp oficial</a>. Foro da comarca de Pouso Alegre/MG.
    </p>
  </>
);

export const LegalModal: React.FC<LegalModalProps> = ({ doc, onClose, onSwitch }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <div className="legal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="legal-title">
      <div className="legal-box" onClick={(e) => e.stopPropagation()}>
        <div className="legal-head">
          <div className="legal-tabs">
            <button className={doc === 'privacidade' ? 'active' : ''} onClick={() => onSwitch('privacidade')}>
              Política de Privacidade
            </button>
            <button className={doc === 'termos' ? 'active' : ''} onClick={() => onSwitch('termos')}>
              Termos de Uso
            </button>
          </div>
          <button className="legal-close" onClick={onClose} aria-label="Fechar">✕</button>
        </div>
        <div className="legal-body">
          <h2 id="legal-title">{doc === 'privacidade' ? 'Política de Privacidade' : 'Termos de Uso'}</h2>
          <p className="legal-updated">Última atualização: {UPDATED_AT}</p>
          {doc === 'privacidade' ? <Privacidade /> : <Termos />}
        </div>
      </div>
    </div>
  );
};
