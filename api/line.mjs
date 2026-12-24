// แชตบอต LINE OA: ตั้ง Webhook URL เป็น https://<โดเมนของคุณ>/api/line
// Environment Variables: LINE_CHANNEL_SECRET, LINE_CHANNEL_ACCESS_TOKEN
import crypto from 'node:crypto';
import api from './index.js';
import makeBot from './_bot.js';
import base from './_content.json' with { type: 'json' };

const env = k => String(process.env[k] || '').trim();
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

// บทเรียนชุดเริ่มต้น ทับด้วยส่วนที่ผู้ดูแลแก้ในหลังบ้าน
async function loadBot() {
  const over = {};
  try { const saved = await api.content(); for (const k in saved) over[k] = saved[k].data; } catch (e) { console.error(e); }
  const C = k => over[k] ?? base[k];
  const lessons = () => [...new Set([...Object.keys(base), ...Object.keys(over)])].filter(k => k.startsWith('lesson-')).map(C).filter(l => l && !l.deleted).sort((a, b) => a.order - b.order);
  const words = () => lessons().flatMap(l => l.sets.flatMap(s => s.words.map(w => ({ ...w, lesson: l.id, set: s.title }))));
  const lines = () => lessons().flatMap(l => l.dialogs.flatMap(d => d.lines.map(x => ({ ...x, lesson: l.id, dialog: d.title }))));
  return makeBot({ C, lessons, words, lines, over: () => over });
}

// {{คำมลายู}} เป็นข้อความธรรมดา พร้อมเตือนคำที่ยังไม่ได้ตรวจ
function plain(text, Bot) {
  const warn = new Map();
  const out = text.replace(/\{\{(.+?)\}\}/g, (_, ml) => {
    const s = Bot.verify(ml.trim()).s;
    if (s !== 'ok') warn.set(ml.trim(), { chk: 'รอเจ้าของภาษาตรวจ', mix: 'ประกอบจากคำในบทเรียน ยังไม่มีผู้ตรวจ', new: 'ไม่พบในบทเรียน ควรถามเจ้าของภาษา' }[s]);
    return '“' + ml.trim() + '”';
  }).replace(/\*\*|__|^#+\s*/gm, '');
  return (out + (warn.size ? '\n\n⚠️ ' + [...warn].map(([m, w]) => m + ': ' + w).join('\n⚠️ ') : '')).slice(0, 4900);
}

const HELP = name => `สวัสดีครับ ผมคือ${name} ผู้ช่วยฝึกภาษามลายูถิ่น\nพิมพ์ถามได้เลย เช่น\n• ขอบคุณ\n• โรงพยาบาล\n• ถามทางอย่างไร\nหรือกดเมนูด้านล่างเพื่อเรียนในเว็บ`;

async function answer(q, userId) {
  const Bot = await loadBot(), cfg = Bot.cfg();
  if (/^(ถาม ?(เมยายู)?|เมนู|help|ช่วยเหลือ)$/i.test(q) || q === 'ถาม' + cfg.name) return HELP(cfg.name);
  if (cfg.on) {
    const r = await api.chat({ client: 'line-' + crypto.createHash('sha256').update(userId).digest('hex').slice(0, 24), turns: [{ role: 'user', content: q }], ...Bot.context(q) }).catch(e => { console.error(e); return null; });
    if (r?.ok) return plain(r.text, Bot);
    if (r?.code === 'limit') return r.error;
  }
  return plain(Bot.offline(q), Bot);
}

async function reply(replyToken, text) {
  const r = await fetch('https://api.line.me/v2/bot/message/reply', {
    method: 'POST', signal: AbortSignal.timeout(10000),
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env('LINE_CHANNEL_ACCESS_TOKEN') },
    body: JSON.stringify({ replyToken, messages: [{ type: 'text', text }] }),
  });
  if (!r.ok) console.error('LINE reply', r.status, (await r.text()).slice(0, 200));
}

export function GET() { return json({ ok: true, app: 'line', ready: !!(env('LINE_CHANNEL_SECRET') && env('LINE_CHANNEL_ACCESS_TOKEN')) }); }

export async function POST(request) {
  const raw = await request.text(), secret = env('LINE_CHANNEL_SECRET');
  if (!secret) return json({ ok: false, error: 'ยังไม่ได้ตั้ง LINE_CHANNEL_SECRET' }, 503);
  const want = Buffer.from(crypto.createHmac('sha256', secret).update(raw).digest('base64')), got = Buffer.from(request.headers.get('x-line-signature') || '');
  if (want.length !== got.length || !crypto.timingSafeEqual(want, got)) return json({ ok: false }, 401);
  const events = JSON.parse(raw).events || [];
  for (const e of events.slice(0, 5)) {
    try {
      if (!e.replyToken || e.source?.type !== 'user') continue; // ตอบเฉพาะแชตส่วนตัว
      if (e.type === 'follow') await reply(e.replyToken, HELP((await loadBot()).cfg().name));
      else if (e.type === 'message' && e.message.type === 'text') await reply(e.replyToken, await answer(e.message.text.trim().slice(0, 600), e.source.userId));
      else if (e.type === 'message') await reply(e.replyToken, 'ตอนนี้ตอบได้เฉพาะข้อความตัวอักษรครับ ลองพิมพ์คำไทยที่อยากพูดมาได้เลย');
    } catch (err) { console.error(err); }
  }
  return json({ ok: true });
}
