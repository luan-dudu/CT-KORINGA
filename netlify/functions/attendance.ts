import type { Handler } from '@netlify/functions';
import { sql, ensureTables, jsonResponse, parseRequest, requireAuth, todayBR, nowHourBR, newId } from './db';

type Metodo = 'manual' | 'foto';

/** Registra a presença de um aluno. Evita duplicar no mesmo dia (e na mesma aula, se informada). */
async function checkIn(studentId: string, data: string, aula: string | null, metodo: Metodo) {
  const [student] = await sql`SELECT id, nome, status FROM students WHERE id = ${studentId}`;
  if (!student) return { studentId, success: false, message: 'Aluno não encontrado!' };
  if (student.status === 'Inativo') {
    return { studentId, success: false, message: `${student.nome} está inativo. Não é permitido check-in!` };
  }

  const [existing] = await sql`
    SELECT id FROM attendance
    WHERE student_id = ${studentId} AND data = ${data}
      AND (${aula}::text IS NULL OR aula IS NULL OR aula = ${aula})
  `;
  if (existing) {
    return { studentId, success: false, message: `${student.nome} já tem presença registrada${aula ? ' nesta aula' : ' hoje'}!` };
  }

  const hora = nowHourBR();
  await sql`
    INSERT INTO attendance (id, student_id, student_nome, data, hora, aula, metodo)
    VALUES (${newId('att')}, ${studentId}, ${student.nome}, ${data}, ${hora}, ${aula}, ${metodo})
  `;
  return { studentId, success: true, message: `Check-in realizado com sucesso para ${student.nome} às ${hora}!` };
}

export const handler: Handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return jsonResponse({});

  const unauthorized = await requireAuth(
    event,
    event.httpMethod === 'GET' ? ['presenca', 'dashboard', 'alunos'] : ['presenca', 'dashboard'],
  );
  if (unauthorized) return unauthorized;

  try {
    await ensureTables();
    const { method, body } = parseRequest(event);

    // GET /api/attendance — lista todas as presenças
    if (method === 'GET') {
      const rows = await sql`
        SELECT
          id,
          student_id   AS "studentId",
          student_nome AS "studentNome",
          data::text,
          hora,
          aula,
          metodo
        FROM attendance
        ORDER BY data DESC, hora DESC
      `;
      return jsonResponse(rows);
    }

    // POST /api/attendance — { studentId } (individual) ou { studentIds: [...] } (turma)
    if (method === 'POST') {
      const { studentId, studentIds, aula, metodo } = body as {
        studentId?: string;
        studentIds?: string[];
        aula?: string;
        metodo?: Metodo;
      };
      const aulaNorm = aula?.trim() ? aula.trim().slice(0, 80) : null;
      const metodoNorm: Metodo = metodo === 'foto' ? 'foto' : 'manual';
      const today = todayBR();

      if (Array.isArray(studentIds)) {
        const ids = [...new Set(studentIds.map(String))].slice(0, 200);
        if (ids.length === 0) return jsonResponse({ error: 'Nenhum aluno selecionado' }, 400);
        const results = [];
        for (const id of ids) results.push(await checkIn(id, today, aulaNorm, metodoNorm));
        const ok = results.filter((r) => r.success).length;
        return jsonResponse({
          success: ok > 0,
          message: `${ok} presença(s) registrada(s)${aulaNorm ? ` na aula "${aulaNorm}"` : ''}.` +
            (ok < results.length ? ` ${results.length - ok} ignorada(s) (já registradas ou inativos).` : ''),
          results,
        });
      }

      if (!studentId) return jsonResponse({ error: 'studentId é obrigatório' }, 400);
      const result = await checkIn(String(studentId), today, aulaNorm, metodoNorm);
      return jsonResponse(result, result.message === 'Aluno não encontrado!' ? 404 : 200);
    }

    return jsonResponse({ error: 'Método não suportado' }, 405);
  } catch (err) {
    console.error('[attendance]', err);
    return jsonResponse({ error: 'Erro interno do servidor' }, 500);
  }
};
