import type { Permission } from '../db/api';

/** Seções do painel, na ordem do menu, com o que cada uma libera */
export const PERMISSION_INFO: { id: Permission; label: string; desc: string; masterOnly?: boolean }[] = [
  { id: 'dashboard', label: 'Painel Inicial', desc: 'Resumo do dia, check-in rápido e frequência da semana' },
  { id: 'alunos', label: 'Alunos & Cobrança', desc: 'Cadastro, contratos, telefones, mensalidades e pagamentos' },
  { id: 'presenca', label: 'Presenças & Treinos', desc: 'Check-in dos alunos e presença pela foto da turma' },
  { id: 'loja', label: 'Loja / Suplementos', desc: 'Produtos, estoque e vendas' },
  { id: 'financeiro', label: 'Financeiro & Caixas', desc: 'Receitas, despesas e fechamento de caixa' },
  { id: 'instagram', label: 'Instagram do Site', desc: 'Integração das fotos e vídeos do Instagram no site' },
  { id: 'telegram', label: 'Telegram', desc: 'Bot e envio automático das cobranças do dia' },
  { id: 'usuarios', label: 'Usuários & Acessos', desc: 'Criar usuários e definir o que cada perfil acessa', masterOnly: true },
];
