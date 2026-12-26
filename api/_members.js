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

  // log = นาทีฝึก, mission = ภารกิจ, self = ตรวจตัวเองท้ายหน่วย, clinic = จุดที่ต้องแก้, speak = คะแนนพูดจากกรรมการ (ผู้ดูแลเท่านั้น)
  const TRAIN = ['log', 'mission', 'self', 'clinic', 'word', 'speak'];
  const TYPES = ['login', 'view', 'practice', 'test', 'join', 'open', 'log', 'mission', 'self', 'clinic', 'word'];
  const metaOf = v => { const t = JSON.stringify(v && typeof v === 'object' && !Array.isArray(v) ? v : {}); return t.length > 400 ? {} : JSON.parse(t); };
  const log = need(async (u, b) => {
    const now = Date.now();
    const rows = (Array.isArray(b.events) ? b.events : []).slice(0, 50).filter(e => e && TYPES.includes(e.type)).map(e => {
      const at = Number(e.at), m = metaOf(e.meta); delete m.by; // by ใส่ได้เฉพาะรายการที่ผู้ดูแลบันทึก
      return { user_id: u.id, type: e.type, ref: clip(e.ref, 80), meta: m, at: new Date(at > now - 30 * 864e5 && at <= now + 60000 ? at : now).toISOString() };
    });
    if (rows.length) { await addEvent(rows); await db('app_users?id=eq.' + u.id, { method: 'PATCH', body: { last_seen: new Date().toISOString() } }); }
    return { ok: true };
  });
  async function report(id) {
    const [stats, events, responses, train, tests] = await Promise.all([
      db('app_member_stats?select=*&id=eq.' + id),
      db('app_events?select=at,type,ref,meta&user_id=eq.' + id + '&order=at.desc&limit=600'),
      db('app_responses?select=form_id,answers,at&user_id=eq.' + id + '&order=at.desc'),
      trainRows('&user_id=eq.' + id + '&order=at.desc&limit=1000'),
      db('app_events?select=at,type,ref,meta&type=eq.test&user_id=eq.' + id + '&order=at.desc&limit=200')]);
    return stats[0] ? { ok: true, stats: stats[0], events, responses, train, tests } : bad('ไม่พบสมาชิก');
  }
  const me = need(u => report(u.id));
  /* ---------- บันทึกฝึก ภารกิจ คลินิกภาษา ---------- */
  const trainRows = q => db('app_events?select=id,user_id,at,type,ref,meta&type=in.(' + TRAIN.join(',') + ')' + q);
  const train = need(async u => {
    const [events, tests, resp] = await Promise.all([trainRows('&user_id=eq.' + u.id + '&order=at.desc&limit=1000'), db('app_events?select=id,at,ref,meta&type=eq.test&user_id=eq.' + u.id + '&order=at.desc&limit=1000'), db('app_responses?select=form_id&user_id=eq.' + u.id)]);
    return { ok: true, events, tests, forms: resp.map(r => r.form_id) };
  });
  // ผู้เรียนลบได้เฉพาะรายการของตัวเองที่ไม่ได้มาจากผู้ดูแล
  const trainDelete = need(async (u, b) => {
    const k = String(b.k || ''); if (!/^[a-z0-9]{6,24}$/.test(k)) return bad('ไม่พบรายการนี้');
    await db('app_events?user_id=eq.' + u.id + '&type=in.(log,mission,self,clinic,word)&meta->>k=eq.' + k + '&meta->>by=is.null', { method: 'DELETE' });
    return { ok: true };
  });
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
  // ผู้ที่ลงชื่อ (rows) และผู้ที่กดทำเสร็จแล้ว (done) ของกิจกรรมหนึ่งรายการ
  const joins = async b => {
    const ref = clip(b.ref, 70), q = (type, r) => db('app_events?select=at,meta,user:app_users(id,name,unit,phone)&type=eq.' + type + '&ref=' + eq(r) + '&order=at.asc&limit=1000');
    const [rows, marks] = await Promise.all([q('join', ref), q('mission', 'act:' + ref)]), done = new Map();
    marks.forEach(m => { if (!m.user) return; if (m.meta && m.meta.off) done.delete(m.user.id); else done.set(m.user.id, m); });
    return { ok: true, rows, done: [...done.values()] };
  };

  /* ---------- ภาพรวมการฝึกของทุกคน และรายการที่ผู้ดูแลบันทึก ---------- */
  async function cohort() {
    const page = async f => { const out = []; for (let i = 0; i < 10; i++) { const r = await f('&limit=1000&offset=' + i * 1000); out.push(...r); if (r.length < 1000) break; } return out; };
    const [users, events, tests, forms] = await Promise.all([
      page(q => db('app_users?select=id,name,unit,kind,phone&order=name.asc,id.asc' + q)),
      page(q => trainRows('&order=at.desc,id.desc' + q)),
      page(q => db('app_events?select=id,user_id,at,ref,meta&type=eq.test&order=at.desc,id.desc' + q)),
      page(q => db('app_responses?select=user_id,form_id,answers,at&form_id=in.(b2pre,b2post)&order=at.desc,user_id.asc' + q))]);
    return { ok: true, users, events, tests, forms };
  }
  async function addEventFor(b) {
    if (!TRAIN.includes(b.type)) return bad('ชนิดรายการไม่ถูกต้อง');
    const id = uuid(b.user), u = await db('app_users?select=id&id=eq.' + id); if (!u[0]) return bad('ไม่พบผู้เรียน');
    const at = Number(b.at), now = Date.now(), meta = metaOf(b.meta); if (!Object.keys(meta).length) return bad('ข้อมูลยาวเกินไป ย่อข้อความแล้วลองใหม่');
    const r = await db('app_events', { method: 'POST', prefer: 'return=representation', body: { user_id: id, type: b.type, ref: clip(b.ref, 80), meta: { ...meta, by: 'staff' }, at: new Date(at > now - 400 * 864e5 && at <= now + 864e5 ? at : now).toISOString() } });
    return { ok: true, event: r[0] };
  }
  async function deleteEvent(b) {
    const id = Number(b.id); if (!Number.isSafeInteger(id) || id < 1) return bad('ไม่พบรายการนี้');
    await db('app_events?id=eq.' + id + '&type=in.(' + TRAIN.join(',') + ')', { method: 'DELETE' }); return { ok: true };
  }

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
  // ลบไฟล์ที่เคยอัปโหลด เฉพาะไฟล์ในที่เก็บของแอปนี้
  async function deleteFile(b) {
    const base = env('SUPABASE_URL').replace(/\/+$/, ''), key = env('SUPABASE_SECRET_KEY'), pre = base + '/storage/v1/object/public/app-files/', u = String(b.url || '');
    const path = u.startsWith(pre) ? u.slice(pre.length) : ''; if (!/^\d{4}-\d{2}\/[0-9a-f]{18}\.[a-z0-9]{2,5}$/.test(path)) return { ok: true, skipped: true };
    const r = await fetch(base + '/storage/v1/object/app-files', { method: 'DELETE', headers: { apikey: key, 'Content-Type': 'application/json', ...(key.startsWith('eyJ') && { Authorization: 'Bearer ' + key }) }, body: JSON.stringify({ prefixes: [path] }) });
    if (!r.ok) { console.error('Storage delete', r.status); return bad('ลบไฟล์ในที่เก็บไม่สำเร็จ'); }
    return { ok: true };
  }
  return {
    open: { register, memberLogin, memberLogout, log, me, respond, train, trainDelete },
    admin: { dashboard, members, member, deleteMember, resetPin, responses, joins, uploadUrl, deleteFile, cohort, addEvent: addEventFor, deleteEvent },
  };
};
