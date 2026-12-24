// สมาชิกผู้เรียน ประวัติการใช้งาน แบบประเมิน และไฟล์ที่ผู้ดูแลอัปโหลด
const crypto = require('crypto');
module.exports = ({ db, eq, hit, peek, bad, env }) => {
  const sha = t => crypto.createHash('sha256').update(t).digest('hex');
  const scrypt = (pw, salt) => crypto.scryptSync(String(pw), salt, 32).toString('hex');
  const hashPin = pin => { const s = crypto.randomBytes(16).toString('hex'); return s + '|' + scrypt(pin, s); };
  const pinOk = (pin, v) => { const [s, h] = String(v).split('|'); return crypto.timingSafeEqual(Buffer.from(scrypt(pin, s)), Buffer.from(h)); };
  const clip = (v, n) => String(v == null ? '' : v).replace(/[<>]/g, ' ').trim().slice(0, n);
  const phoneOf = v => String(v || '').replace(/\D/g, '');
  const uuid = v => /^[0-9a-f-]{36}$/.test(v || '') ? v : '00000000-0000-0000-0000-000000000000';
  const pub = u => ({ id: u.id, name: u.name, unit: u.unit, kind: u.kind, phone: u.phone });
  const addEvent = rows => db('app_events', { method: 'POST', body: rows });

  async function session(u) {
    const token = crypto.randomBytes(32).toString('hex');
    await db('app_user_sessions', { method: 'POST', body: { token_hash: sha(token), user_id: u.id, expires: new Date(Date.now() + 180 * 864e5).toISOString() } });
    await addEvent({ user_id: u.id, type: 'login' });
    return { ok: true, member: { ...pub(u), token } };
  }
  async function who(token) {
    if (!token) return null;
    const r = await db('app_user_sessions?select=user:app_users(*)&token_hash=eq.' + sha(String(token)) + '&expires=gt.' + new Date().toISOString());
    return r[0] ? r[0].user : null;
  }
  const need = f => async b => { const u = await who(b.member); return u ? f(u, b) : bad('กรุณาเข้าสู่ระบบสมาชิกใหม่', 'member'); };

  async function register(b) {
    const name = clip(b.name, 80), unit = clip(b.unit, 80), phone = phoneOf(b.phone), pin = String(b.pin || '');
    if (name.length < 2) return bad('กรอกชื่อ–สกุล');
    if (!/^0\d{8,9}$/.test(phone)) return bad('เบอร์โทรไม่ถูกต้อง');
    if (!/^\d{6}$/.test(pin)) return bad('รหัส PIN ต้องเป็นตัวเลข 6 หลัก');
    if (!b.consent) return bad('กรุณายินยอมให้เก็บข้อมูลก่อนลงทะเบียน');
    if (await hit('reg:' + Math.floor(Date.now() / 60000), 120) > 90) return bad('มีผู้ลงทะเบียนพร้อมกันจำนวนมาก รอสักครู่แล้วลองใหม่');
    let row;
    try { row = (await db('app_users', { method: 'POST', prefer: 'return=representation', body: { phone, name, unit, kind: clip(b.kind, 80), pin_hash: hashPin(pin) } }))[0]; }
    catch (e) { if (e.status === 409) return bad('เบอร์นี้ลงทะเบียนแล้ว ให้กดแท็บ เข้าสู่ระบบ'); throw e; }
    return session(row);
  }
  async function memberLogin(b) {
    const phone = phoneOf(b.phone), k = 'mf:' + phone + ':' + Math.floor(Date.now() / 900000);
    if (await peek(k) >= 6) return bad('ใส่รหัสผิดหลายครั้ง รอ 15 นาทีแล้วลองใหม่');
    const u = (await db('app_users?select=*&phone=' + eq(phone)))[0];
    if (!u || !pinOk(String(b.pin || ''), u.pin_hash)) { await hit(k, 900); return bad('เบอร์โทรหรือ PIN ไม่ถูกต้อง'); }
    return session(u);
  }
  const memberLogout = async b => { await db('app_user_sessions?token_hash=eq.' + sha(String(b.member || '')), { method: 'DELETE' }); return { ok: true }; };

  const TYPES = ['login', 'view', 'practice', 'test', 'join', 'open'];
  const log = need(async (u, b) => {
    const now = Date.now();
    const rows = (Array.isArray(b.events) ? b.events : []).slice(0, 50).filter(e => e && TYPES.includes(e.type)).map(e => {
      const at = Number(e.at), meta = JSON.stringify(e.meta || {});
      return { user_id: u.id, type: e.type, ref: clip(e.ref, 80), meta: meta.length > 300 ? {} : JSON.parse(meta), at: new Date(at > now - 30 * 864e5 && at <= now + 60000 ? at : now).toISOString() };
    });
    if (rows.length) { await addEvent(rows); await db('app_users?id=eq.' + u.id, { method: 'PATCH', body: { last_seen: new Date().toISOString() } }); }
    return { ok: true };
  });
  async function report(id) {
    const [stats, events, responses] = await Promise.all([
      db('app_member_stats?select=*&id=eq.' + id),
      db('app_events?select=at,type,ref,meta&user_id=eq.' + id + '&order=at.desc&limit=600'),
      db('app_responses?select=form_id,answers,at&user_id=eq.' + id + '&order=at.desc')]);
    return stats[0] ? { ok: true, stats: stats[0], events, responses } : bad('ไม่พบสมาชิก');
  }
  const me = need(u => report(u.id));
  const respond = need(async (u, b) => {
    const r = await db('app_content?select=data&key=eq.forms'), f = ((r[0] && r[0].data.items) || []).find(x => x.id === b.form);
    // แบบประเมินตั้งต้นที่ยังไม่เคยแก้ จะยังไม่มีในฐานข้อมูล
    const form = f || (!r[0] && require('./_forms.json').items.find(x => x.id === b.form));
    if (!form || !form.open) return bad('แบบประเมินนี้ปิดรับคำตอบแล้ว');
    const answers = {};
    for (const q of form.questions) {
      const v = (b.answers || {})[q.id];
      if (q.type === 'rate') { const n = Number(v); if (!(n >= 1 && n <= 5 && Number.isInteger(n))) return bad('กรุณาตอบให้ครบทุกข้อ'); answers[q.id] = n; }
      else if (q.type === 'choice') { if (!q.options.includes(v)) return bad('กรุณาตอบให้ครบทุกข้อ'); answers[q.id] = v; }
      else answers[q.id] = clip(v, 1000);
    }
    await db('app_responses', { method: 'POST', prefer: 'resolution=merge-duplicates', body: { user_id: u.id, form_id: form.id, answers, at: new Date().toISOString() } });
    return { ok: true };
  });

  /* ---------- ผู้ดูแล ---------- */
  const dashboard = async () => ({ ok: true, data: await db('rpc/app_dashboard', { method: 'POST', body: {} }) });
  const members = async () => ({ ok: true, members: await db('app_member_stats?select=*&order=last_seen.desc&limit=1000') });
  const member = b => report(uuid(b.id));
  const deleteMember = async b => { await db('app_users?id=eq.' + uuid(b.id), { method: 'DELETE' }); return { ok: true }; };
  async function resetPin(b) {
    const pin = String(crypto.randomInt(0, 1e6)).padStart(6, '0'), id = uuid(b.id);
    await db('app_users?id=eq.' + id, { method: 'PATCH', body: { pin_hash: hashPin(pin) } });
    await db('app_user_sessions?user_id=eq.' + id, { method: 'DELETE' });
    return { ok: true, pin };
  }
  const responses = async b => ({ ok: true, rows: await db('app_responses?select=answers,at,user:app_users(name,unit,phone)&form_id=' + eq(clip(b.form, 40)) + '&order=at.desc&limit=1000') });
  const joins = async b => ({ ok: true, rows: await db('app_events?select=at,user:app_users(id,name,unit,phone)&type=eq.join&ref=' + eq(clip(b.ref, 80)) + '&order=at.asc&limit=1000') });

  const EXT = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'png', 'jpg', 'jpeg', 'webp', 'gif', 'mp4', 'webm', 'mov', 'mp3', 'm4a', 'zip'];
  async function uploadUrl(b) {
    const ext = String(b.name || '').split('.').pop().toLowerCase();
    if (!EXT.includes(ext)) return bad('ชนิดไฟล์นี้อัปโหลดไม่ได้ ใช้ PDF, Word, Excel, PowerPoint, รูปภาพ, วิดีโอ MP4, เสียง หรือ ZIP');
    if (!(Number(b.size) > 0 && Number(b.size) <= 52428800)) return bad('ไฟล์ใหญ่เกิน 50 MB ให้ย่อไฟล์ หรืออัปวิดีโอขึ้น YouTube แล้ววางลิงก์');
    const base = env('SUPABASE_URL').replace(/\/+$/, ''), key = env('SUPABASE_SECRET_KEY');
    const path = 'app-files/' + new Date().toISOString().slice(0, 7) + '/' + crypto.randomBytes(9).toString('hex') + '.' + ext;
    const headers = { apikey: key, 'Content-Type': 'application/json', ...(key.startsWith('eyJ') && { Authorization: 'Bearer ' + key }) };
    const r = await fetch(base + '/storage/v1/object/upload/sign/' + path, { method: 'POST', headers, body: '{}' });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.url) { console.error('Storage', r.status, j.message || ''); return bad('ที่เก็บไฟล์ไม่ตอบ (' + r.status + ')'); }
    return { ok: true, put: base + '/storage/v1' + j.url, url: base + '/storage/v1/object/public/' + path };
  }
  return {
    open: { register, memberLogin, memberLogout, log, me, respond },
    admin: { dashboard, members, member, deleteMember, resetPin, responses, joins, uploadUrl },
  };
};
