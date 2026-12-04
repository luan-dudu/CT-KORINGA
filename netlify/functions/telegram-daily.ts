import type { Config } from '@netlify/functions';
import { sql, ensureTables, todayBR } from './db';

/**
 * Envio automático diário das cobranças no Telegram (08:00 de Brasília = 11:00 UTC).
 * Não depende de ninguém abrir o painel/app. Usa a mesma trava diária do painel
 * (app_settings.telegramLastNotify), então nunca envia duas vezes no mesmo dia.
 */
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export default async (): Promise<Response> => {
  try {
    await ensureTables();

    const [cfg] = await sql`SELECT bot_token, chat_id, enabled FROM telegram_config WHERE id = 1`;
    if (!cfg || !cfg.enabled || !cfg.bot_token || !cfg.chat_id) {
      console.log('[telegram-daily] desativado ou sem configuração');
      return new Response('disabled');
    }

    const today = todayBR(); // YYYY-MM-DD em America/Sao_Paulo
    const day = Number(today.slice(8, 10));

    // Trava do dia: se o painel (ou outra execução) já enviou hoje, não repete
    const claimed = await sql`
      INSERT INTO app_settings (key, value, updated_at) VALUES ('telegramLastNotify', ${today}, NOW())
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
      WHERE app_settings.value IS DISTINCT FROM EXCLUDED.value
      RETURNING key
    `;
    if (claimed.length === 0) {
      console.log('[telegram-daily] já enviado hoje');
      return new Response('already-sent');
    }

    const due = await sql`
      SELECT nome, telefone, plano, valor_mensalidade
      FROM students
      WHERE dia_vencimento = ${day} AND status <> 'Inativo'
      ORDER BY nome
    `;
    if (due.length === 0) {
      console.log('[telegram-daily] nenhum vencimento hoje');
      return new Response('no-due');
    }

    const [y, m, d] = today.split('-');
    let total = 0;
    let text = `🔔 <b>KORINGA FIGHT TEAM - Cobranças do Dia</b>\n\n📅 Data: ${d}/${m}/${y}\n${'─'.repeat(30)}\n\n`;
    for (const s of due) {
      const valor = Number(s.valor_mensalidade) || 0;
      total += valor;
      text += `👤 <b>${esc(String(s.nome))}</b>\n📋 Plano: ${esc(String(s.plano))} | Valor: R$ ${valor.toFixed(2)}\n📱 Tel: ${esc(String(s.telefone))}\n\n`;
    }
    text += `${'─'.repeat(30)}\n💰 <b>Total a receber: R$ ${total.toFixed(2)}</b>\n📊 Total de cobranças: ${due.length}`;

    const res = await fetch(`https://api.telegram.org/bot${cfg.bot_token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: cfg.chat_id, text, parse_mode: 'HTML' }),
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; description?: string };

    if (!data.ok) {
      // Libera a trava para o painel poder tentar de novo mais tarde
      await sql`UPDATE app_settings SET value = NULL, updated_at = NOW() WHERE key = 'telegramLastNotify' AND value = ${today}`;
      console.error('[telegram-daily] falha no envio:', data.description);
      return new Response('send-failed', { status: 502 });
    }

    console.log(`[telegram-daily] ${due.length} cobrança(s) enviada(s)`);
    return new Response('sent');
  } catch (err) {
    console.error('[telegram-daily]', err);
    return new Response('error', { status: 500 });
  }
};

export const config: Config = {
  schedule: '0 11 * * *',
};
