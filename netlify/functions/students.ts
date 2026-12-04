import type { Handler } from '@netlify/functions';
import { sql, ensureTables, jsonResponse, parseRequest, requireAuth, can } from './db';

export const handler: Handler = async (event) => {
  // Preflight CORS
  if (event.httpMethod === 'OPTIONS') return jsonResponse({});

  const isRead = event.httpMethod === 'GET';
  const wantsContract = isRead && event.queryStringParameters?.contrato === '1';
  const unauthorized = await requireAuth(
    event,
    isRead && !wantsContract ? ['alunos', 'presenca', 'loja', 'financeiro', 'dashboard'] : 'alunos',
  );
  if (unauthorized) return unauthorized;

  try {
    await ensureTables();
    const { method, body } = parseRequest(event);

    // GET /api/students — lista todos os alunos
    if (method === 'GET') {
      // GET /api/students?id=1001&contrato=1 — baixa apenas o contrato (arquivo pesado) sob demanda
      const qs = event.queryStringParameters ?? {};
      if (qs.id && qs.contrato === '1') {
        const [row] = await sql`
          SELECT contrato_url AS "contratoUrl", contrato_nome AS "contratoNome"
          FROM students WHERE id = ${qs.id}
        `;
        if (!row) return jsonResponse({ error: 'Aluno não encontrado' }, 404);
        return jsonResponse(row);
      }

      const rows = await sql`
        SELECT
          id,
          nome,
          telefone,
          data_cadastro::text         AS "dataCadastro",
          plano,
          valor_mensalidade::float    AS "valorMensalidade",
          dia_vencimento              AS "diaVencimento",
          data_ultimo_pagamento::text AS "dataUltimoPagamento",
          status,
          modalidades,
          foto,
          (contrato_url IS NOT NULL)  AS "temContrato",
          consentimento_facial        AS "consentimentoFacial",
          contrato_nome               AS "contratoNome"
        FROM students
        ORDER BY nome ASC
      `;
      // Sem acesso a "Alunos & Cobrança": só o necessário para presença/loja
      if (!can('alunos', 'financeiro')) {
        return jsonResponse(
          rows.map((r) => ({
            id: r.id,
            nome: r.nome,
            telefone: '',
            dataCadastro: r.dataCadastro,
            plano: r.plano,
            valorMensalidade: 0,
            diaVencimento: r.diaVencimento,
            dataUltimoPagamento: null,
            status: r.status,
            modalidades: r.modalidades,
            foto: r.foto,
            temContrato: false,
            consentimentoFacial: r.consentimentoFacial,
            contratoNome: null,
          })),
        );
      }
      return jsonResponse(rows);
    }

    // POST /api/students — cria ou atualiza (upsert) um aluno
    if (method === 'POST') {
      const s = body as {
        id: string;
        nome: string;
        telefone: string;
        dataCadastro: string;
        plano: string;
        valorMensalidade: number;
        diaVencimento: number;
        dataUltimoPagamento: string | null;
        status: string;
        modalidades: string[];
        foto?: string | null;
        contratoUrl?: string | null;
        contratoNome?: string | null;
        consentimentoFacial?: boolean;
      };

      if (!s.id || !String(s.nome ?? '').trim()) {
        return jsonResponse({ error: 'Matrícula e nome são obrigatórios' }, 400);
      }
      // Se o contrato não veio no corpo, mantém o que já está salvo
      const keepContract = !('contratoUrl' in s);
      const hasConsentField = typeof s.consentimentoFacial === 'boolean';

      await sql`
        INSERT INTO students
          (id, nome, telefone, data_cadastro, plano, valor_mensalidade,
           dia_vencimento, data_ultimo_pagamento, status, modalidades,
           foto, contrato_url, contrato_nome, consentimento_facial, updated_at)
        VALUES (
          ${s.id}, ${s.nome}, ${s.telefone}, ${s.dataCadastro},
          ${s.plano}, ${s.valorMensalidade}, ${s.diaVencimento},
          ${s.dataUltimoPagamento ?? null}, ${s.status},
          ${s.modalidades}, ${s.foto ?? null}, ${s.contratoUrl ?? null},
          ${s.contratoNome ?? null}, ${s.consentimentoFacial ?? false}, NOW()
        )
        ON CONFLICT (id) DO UPDATE SET
          nome                  = EXCLUDED.nome,
          telefone              = EXCLUDED.telefone,
          data_cadastro         = EXCLUDED.data_cadastro,
          plano                 = EXCLUDED.plano,
          valor_mensalidade     = EXCLUDED.valor_mensalidade,
          dia_vencimento        = EXCLUDED.dia_vencimento,
          data_ultimo_pagamento = EXCLUDED.data_ultimo_pagamento,
          status                = EXCLUDED.status,
          modalidades           = EXCLUDED.modalidades,
          foto                  = EXCLUDED.foto,
          contrato_url          = CASE WHEN ${keepContract} THEN students.contrato_url ELSE EXCLUDED.contrato_url END,
          contrato_nome         = CASE WHEN ${keepContract} THEN students.contrato_nome ELSE EXCLUDED.contrato_nome END,
          consentimento_facial  = CASE WHEN ${hasConsentField} THEN EXCLUDED.consentimento_facial ELSE students.consentimento_facial END,
          updated_at            = NOW()
      `;

      return jsonResponse({ success: true });
    }

    // DELETE /api/students?id=1001 — remove um aluno
    if (method === 'DELETE') {
      const id = event.queryStringParameters?.id;
      if (!id) return jsonResponse({ error: 'id é obrigatório' }, 400);

      await sql`DELETE FROM students WHERE id = ${id}`;
      return jsonResponse({ success: true });
    }

    return jsonResponse({ error: 'Método não suportado' }, 405);
  } catch (err) {
    console.error('[students]', err);
    return jsonResponse({ error: 'Erro interno do servidor' }, 500);
  }
};
