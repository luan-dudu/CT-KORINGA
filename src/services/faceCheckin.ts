/**
 * src/services/faceCheckin.ts
 *
 * Check-in pela foto da turma usando o Google Gemini.
 * A chamada é feita direto do navegador do admin (sem o limite de 10s das Netlify Functions).
 * O Gemini compara os rostos da foto da turma com as fotos cadastradas dos alunos que autorizaram
 * o reconhecimento facial. O resultado é SEMPRE revisado pelo admin antes de gravar a presença.
 */

import type { Student } from '../db/localDb';

export interface FaceMatch {
  studentId: string;
  confidence: number; // 0 a 1
  posicao?: string; // onde a pessoa está na foto
}

export interface FaceAnalysis {
  facesDetected: number;
  matches: FaceMatch[];
  unmatched: string[]; // descrição dos rostos não reconhecidos
  model: string;
}

const DEFAULT_MODELS = ['gemini-flash-latest', 'gemini-2.5-flash'];
const REFS_PER_REQUEST = 20;

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    facesDetected: { type: 'INTEGER', description: 'Total de rostos humanos visíveis na FOTO DA TURMA' },
    matches: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          studentId: { type: 'STRING', description: 'Matrícula do aluno de referência reconhecido' },
          confidence: { type: 'NUMBER', description: 'Confiança de 0 a 1 de que é a mesma pessoa' },
          posicao: { type: 'STRING', description: 'Onde a pessoa está na foto da turma (ex.: 2ª da esquerda, fila de trás, camiseta preta)' },
        },
        required: ['studentId', 'confidence'],
      },
    },
    unmatched: {
      type: 'ARRAY',
      description: 'Rostos da foto da turma que não correspondem a nenhuma referência',
      items: { type: 'STRING' },
    },
  },
  required: ['facesDetected', 'matches', 'unmatched'],
};

const PROMPT = `Você auxilia o controle de presença de uma academia de artes marciais.
Os alunos autorizaram o uso das fotos para este fim.

Abaixo vêm FOTOS DE REFERÊNCIA (uma por aluno, rotuladas com a matrícula) e, por último, a FOTO DA TURMA.
Tarefa: para cada rosto visível na FOTO DA TURMA, verifique se é a mesma pessoa de alguma foto de referência,
comparando traços faciais (formato do rosto, olhos, sobrancelhas, nariz, boca, cabelo, barba, tom de pele).
Regras:
- Só inclua em "matches" quando tiver boa certeza; na dúvida, coloque o rosto em "unmatched".
- Cada aluno aparece no máximo uma vez e cada rosto corresponde a no máximo um aluno.
- Ignore roupas iguais (uniforme da academia): compare o rosto.
- "confidence" entre 0 e 1. Use valores abaixo de 0.6 quando houver incerteza.
- Responda apenas com o JSON pedido.`;

function splitDataUrl(dataUrl: string): { mimeType: string; data: string } {
  const m = dataUrl.match(/^data:([^;]+);base64,(.*)$/);
  if (!m) throw new Error('Imagem inválida');
  return { mimeType: m[1], data: m[2] };
}

async function callGemini(apiKey: string, model: string, parts: unknown[]) {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      contents: [{ role: 'user', parts }],
      generationConfig: {
        temperature: 0,
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA,
      },
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg: string = json?.error?.message || `Gemini respondeu ${res.status}`;
    const err = new Error(msg) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  const text: string | undefined = json?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('');
  if (!text) {
    const reason = json?.promptFeedback?.blockReason || json?.candidates?.[0]?.finishReason || 'resposta vazia';
    throw new Error(`O Gemini não retornou resultado (${reason}).`);
  }
  return JSON.parse(text) as { facesDetected: number; matches: FaceMatch[]; unmatched: string[] };
}

/** Tenta os modelos em ordem (o primeiro que existir na conta) */
async function callWithFallback(apiKey: string, models: string[], parts: unknown[]) {
  let lastErr: unknown;
  for (const model of models) {
    try {
      return { result: await callGemini(apiKey, model, parts), model };
    } catch (err) {
      lastErr = err;
      const status = (err as { status?: number }).status;
      const msg = err instanceof Error ? err.message : '';
      // Só troca de modelo se ele não existir/não for suportado — erro de chave ou cota é definitivo
      const modelProblem = status === 404 || (status === 400 && /model/i.test(msg) && !/api key/i.test(msg));
      if (!modelProblem) throw err;
    }
  }
  throw lastErr;
}

/** Alunos aptos: ativos, com foto e com consentimento */
export const eligibleStudents = (students: Student[]) =>
  students.filter((s) => s.status !== 'Inativo' && s.foto && s.consentimentoFacial);

export async function analyzeClassPhoto(
  classPhoto: string,
  students: Student[],
  apiKey: string,
  preferredModel?: string | null
): Promise<FaceAnalysis> {
  const refs = eligibleStudents(students);
  if (refs.length === 0) {
    throw new Error('Nenhum aluno ativo tem foto cadastrada com autorização de reconhecimento facial.');
  }
  const models = preferredModel ? [preferredModel, ...DEFAULT_MODELS.filter((m) => m !== preferredModel)] : DEFAULT_MODELS;
  const group = splitDataUrl(classPhoto);

  // Muitos alunos: divide em lotes paralelos para não estourar o contexto
  const chunks: Student[][] = [];
  for (let i = 0; i < refs.length; i += REFS_PER_REQUEST) chunks.push(refs.slice(i, i + REFS_PER_REQUEST));

  const responses = await Promise.all(
    chunks.map((chunk) => {
      const parts: unknown[] = [{ text: PROMPT }];
      for (const s of chunk) {
        parts.push({ text: `FOTO DE REFERÊNCIA — matrícula ${s.id}` });
        parts.push({ inlineData: splitDataUrl(s.foto!) });
      }
      parts.push({ text: 'FOTO DA TURMA:' });
      parts.push({ inlineData: group });
      return callWithFallback(apiKey, models, parts);
    })
  );

  // Junta os lotes: maior confiança por aluno
  const valid = new Set(refs.map((s) => s.id));
  const best = new Map<string, FaceMatch>();
  let facesDetected = 0;
  for (const { result } of responses) {
    facesDetected = Math.max(facesDetected, result.facesDetected || 0);
    for (const m of result.matches || []) {
      const id = String(m.studentId).replace(/^#/, '').trim();
      if (!valid.has(id)) continue;
      const conf = Math.max(0, Math.min(1, Number(m.confidence) || 0));
      if (!best.has(id) || best.get(id)!.confidence < conf) best.set(id, { studentId: id, confidence: conf, posicao: m.posicao });
    }
  }
  const matches = [...best.values()].sort((a, b) => b.confidence - a.confidence);
  const unmatchedCount = Math.max(0, facesDetected - matches.length);
  const unmatched = chunks.length === 1 ? (responses[0].result.unmatched || []) : Array.from({ length: unmatchedCount }, () => 'Rosto não identificado');

  return { facesDetected, matches, unmatched, model: responses[0].model };
}
