// ชั้นข้อมูล: เลือกฐานข้อมูลให้เอง 3 แบบ
//   gas    = Google Sheets ผ่าน Apps Script (เมื่อใส่ลิงก์ใน config.js)
//   claude = ฐานข้อมูลของหน้า artifact
//   local  = เก็บในเครื่องนี้เท่านั้น
const LS = {
  get(k, d) { try { const v = localStorage.getItem('mly:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('mly:' + k, JSON.stringify(v)); return true; } catch { return false; } },
};
const Store = (() => {
  const api = (window.APP_CONFIG?.api || '').trim();
  const mode = window.claude?.use ? 'claude' : api ? 'gas' : 'local';
  let db = null, user = null, uid = null, token = null, editor = false, onContent = () => {};
  const vers = {};                       // เวอร์ชันของแต่ละส่วน ใช้กันการบันทึกทับกัน
  let open = false, weak = false, sample = null, ai = false, waitAI = null; // open = ใส่รหัสผ่านแล้ว (โหมดตัวอย่างและโหมดเก็บในเครื่อง)
  try { token = sessionStorage.getItem('mly:token'); open = sessionStorage.getItem('mly:open') === '1'; weak = sessionStorage.getItem('mly:weak') === '1'; } catch {}
  const mem = (k, v) => { try { v ? sessionStorage.setItem(k, '1') : sessionStorage.removeItem(k); } catch {} };
  // รหัสของโหมดตัวอย่าง (เก็บเป็นค่าแฮช) เมื่อเชื่อม Google Sheets แล้วจะตรวจรหัสที่เซิร์ฟเวอร์แทน
  const GATE = '32596661da6b8ecfb4ee5c11f1be7244766ba98ee0357ea6cf4739a39ab5043b';
  const sha = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(x => x.toString(16).padStart(2, '0')).join('');

  async function call(body) {
    let r;
    try { r = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) }); }
    catch { throw new Error('เชื่อมต่อฐานข้อมูลไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง'); }
    let j; try { j = await r.json(); } catch { throw new Error('ฐานข้อมูลตอบกลับไม่ถูกต้อง ตรวจการตั้งค่าโครงการใน Vercel'); }
    if (!j.ok) { if (j.code === 'auth') setToken(null); const e = new Error(j.error || 'บันทึกไม่สำเร็จ'); e.code = j.code; throw e; }
    return j;
  }
  function setToken(t) { token = t; try { t ? sessionStorage.setItem('mly:token', t) : sessionStorage.removeItem('mly:token'); } catch {} }
  const applyItems = items => { const out = {}; for (const k in items) { vers[k] = items[k].ver; out[k] = items[k].data; } LS.set('content', out); onContent(out); };

  const S = {
    mode, ready: Promise.resolve(),
    api: (action, body = {}) => call({ action, ...body }),
    admin: (action, body = {}) => call({ action, token, ...body }),
    // อัปโหลดไฟล์ตรงไปที่เก็บไฟล์ ด้วยลิงก์ชั่วคราวที่เซิร์ฟเวอร์ออกให้
    // ชนิดไฟล์ตามนามสกุล เพราะโทรศัพท์และ Windows ส่งชื่อชนิดไม่ตรงกับที่เก็บไฟล์รับ (เช่น m4a, zip)
    async upload(file, progress) {
      const MIME = { m4a: 'audio/mp4', mp3: 'audio/mpeg', mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', zip: 'application/zip', pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' }, type = MIME[file.name.split('.').pop().toLowerCase()] || file.type;
      if (mode !== 'gas') throw new Error('อัปโหลดได้บนเว็บจริงเท่านั้น');
      const j = await call({ action: 'uploadUrl', token, name: file.name, size: file.size });
      await new Promise((ok, no) => {
        const x = new XMLHttpRequest(), fail = () => no(new Error('อัปโหลดไม่สำเร็จ ตรวจชนิดไฟล์และอินเทอร์เน็ตแล้วลองใหม่'));
        x.open('PUT', j.put); if (type) x.setRequestHeader('Content-Type', type);
        x.upload.onprogress = e => e.lengthComputable && progress?.(Math.round(e.loaded / e.total * 100));
        x.onload = () => x.status < 300 ? ok() : fail(); x.onerror = fail; x.send(file);
      });
      return j.url;
    },
    cached: () => LS.get('content', {}),
    async init(cb) {
      onContent = cb;
      if (mode === 'gas') { try { const r = await fetch(api + '?action=content'); const j = await r.json(); if (j.ok && j.items) { ai = !!j.ai; applyItems(j.items); } } catch {} S.flush(); }
      if (mode === 'claude') {
        [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
        waitAI = claude.use('sample').then(s => { sample = s; ai = !!s; }).catch(() => {});
        if (user) { editor = await user.canEdit(); uid = await user.id(); }
        if (db) db.collection('content').onSnapshot(s => { if (s.metadata.fromCache && s.empty) return; const o = {}; s.docs.forEach(d => { const v = d.data(); o[d.id] = { data: v.data, ver: v.at }; }); applyItems(o); }, () => {});
      }
    },
    async refresh() { const j = await (await fetch(api + '?action=content')).json(); if (j.ok && j.items) applyItems(j.items); },
    canEdit: () => mode !== 'claude' || (editor && !!db),
    isAdmin: () => mode === 'gas' ? !!token : S.canEdit() && open,
    usesDefault: () => mode === 'gas' && weak,
    async login(pw) {
      if (mode === 'gas') { const j = await call({ action: 'login', password: pw }); weak = !!j.isDefault; mem('mly:weak', weak); return setToken(j.token); }
      if (await sha('mly|' + pw) !== GATE) throw new Error('รหัสผ่านไม่ถูกต้อง');
      open = true; mem('mly:open', true);
    },
    logout() { setToken(null); open = false; mem('mly:open', false); },
    async changePassword(a, b) { await call({ action: 'password', token, old: a, next: b }); weak = false; mem('mly:weak', false); },
    async save(key, data) {
      if (mode === 'gas') { const j = await call({ action: 'save', token, key, data, ver: vers[key] || 0 }); vers[key] = j.ver; const c = S.cached(); c[key] = data; LS.set('content', c); }
      else if (mode === 'claude') await db.doc('content/' + key).set({ data, at: Date.now() });
      else { const c = S.cached(); c[key] = data; if (!LS.set('content', c)) throw new Error('พื้นที่เก็บข้อมูลในเครื่องเต็ม'); }
    },
    async reset(key) {
      if (mode === 'gas') { await call({ action: 'reset', token, key }); delete vers[key]; }
      else if (mode === 'claude') await db.doc('content/' + key).delete();
      const c = S.cached(); delete c[key]; LS.set('content', c);
    },
    // ผู้ช่วย AI: คืนค่า null เมื่อยังไม่มี AI ให้ใช้
    hasAI: () => ai,
    async ask({ turns, ctx, onText, signal }) {
      if (waitAI && !sample) await Promise.race([waitAI, new Promise(r => setTimeout(r, 5000))]);
      if (!ai || !navigator.onLine) return null;
      if (mode === 'gas') {
        const stop = new Promise((_, no) => signal.addEventListener('abort', () => no(new Error('หยุดตอบแล้ว'))));
        try { return (await Promise.race([call({ action: 'chat', client: S.client(), turns, ...ctx }), stop])).text; }
        catch (e) { if (e.code === 'nokey') { ai = false; return null; } throw e; }
      }
      try { return (await sample([{ role: 'user', content: Bot.prompt(ctx) }, ...turns], { cache: false, signal, onText: x => onText(x.text) })).text; }
      catch (e) { if (['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed'].includes(e.code)) { ai = false; return null; } const x = new Error({ cancelled: 'หยุดตอบแล้ว', rate_limited: 'ใช้งานถี่เกินไปหรือถึงขีดจำกัดการใช้งานแล้ว รอสักครู่แล้วลองใหม่', session_expired: 'หมดเวลาเข้าสู่ระบบ โหลดหน้าใหม่แล้วลองอีกครั้ง', refused: 'ตอบคำถามนี้ไม่ได้ ลองถามเรื่องภาษามลายูถิ่น' }[e.code] || 'AI ตอบไม่สำเร็จ ลองส่งอีกครั้ง'); x.part = e.code === 'refused' ? '' : e.text; throw x; }
    },
    client() { let c = LS.get('client'); if (!c) { c = uidNew() + uidNew(); LS.set('client', c); } return c; },
    aiStatus: () => mode === 'gas' ? call({ action: 'aiStatus', token }) : null,
    // ผลสอบ
    async submit(r) {
      if (mode === 'local') { const a = LS.get('results', []); a.unshift(r); LS.set('results', a.slice(0, 300)); return 'device'; }
      if (mode === 'gas') { const q = LS.get('queue', []); q.push(r); LS.set('queue', q); return (await S.flush()) ? 'sent' : 'queued'; }
      if (!db || !uid) return 'device';
      const ref = db.doc('results/' + uid);
      try { const s = await ref.get(); const items = s.exists ? [...s.data().items] : []; items.unshift(r); await ref.set({ items: items.slice(0, 60) }); return 'sent'; } catch { return 'device'; }
    },
    async flush() {
      if (mode !== 'gas') return true;
      for (let q = LS.get('queue', []); q.length; q = LS.get('queue', [])) {
        try { await call({ action: 'submit', result: q[0] }); } catch (e) { if (e.code !== 'bad') return false; }
        LS.set('queue', LS.get('queue', []).filter(x => x.id !== q[0].id));
      }
      return true;
    },
    async results() {
      if (mode === 'local') return LS.get('results', []);
      if (mode === 'gas') return (await call({ action: 'results', token })).results;
      const s = await db.collection('results').get(); return s.docs.flatMap(d => (d.data().items || []).map(x => ({ ...x, _doc: d.id }))).sort((a, b) => b.at - a.at);
    },
    async removeResult(r) {
      if (mode === 'local') LS.set('results', LS.get('results', []).filter(x => x.id !== r.id));
      else if (mode === 'gas') await call({ action: 'deleteResult', token, id: r.id });
      else { const ref = db.doc('results/' + r._doc), s = await ref.get(); if (s.exists) await ref.set({ items: s.data().items.filter(x => x.id !== r.id) }); }
    },
    // เสียงเจ้าของภาษา (คลิปสั้น เก็บเป็น data URL)
    async putAudio(id, url) {
      if (mode === 'gas') await call({ action: 'putAudio', token, id, data: url });
      else if (mode === 'claude') await db.doc('audio/' + id).set({ data: url });
      else { const a = LS.get('audio', {}); a[id] = url; if (!LS.set('audio', a)) throw new Error('พื้นที่เก็บเสียงในเครื่องเต็ม เชื่อม Google Sheets ก่อนเพิ่มเสียงจำนวนมาก'); }
    },
    async getAudio(id) {
      if (mode === 'gas') { const j = await (await fetch(api + '?action=audio&id=' + encodeURIComponent(id))).json(); if (!j.ok) throw new Error('ไม่พบไฟล์เสียง'); return j.data; }
      if (mode === 'claude') { const s = await db?.doc('audio/' + id).get(); if (!s?.exists) throw new Error('ไม่พบไฟล์เสียง'); return s.data().data; }
      const u = LS.get('audio', {})[id]; if (!u) throw new Error('ไม่พบไฟล์เสียงในเครื่องนี้'); return u;
    },
    // ความก้าวหน้าผู้เรียน (ซิงก์เฉพาะโหมด artifact)
    async pullProgress() { if (mode !== 'claude' || !db || !uid) return null; try { const s = await db.doc('data/users/' + uid + '/progress').get(); return s.exists ? s.data() : null; } catch { return null; } },
    async pushProgress(p) { if (mode === 'claude' && db && uid) try { await db.doc('data/users/' + uid + '/progress').set(p); } catch {} },
    async saveFile(name, text, type) {
      if (mode === 'claude') { const d = await claude.use('downloads'); if (!d) throw new Error('หน้านี้ดาวน์โหลดไฟล์ไม่ได้'); await d.save({ filename: name, data: text }); return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    },
  };
  return S;
})();
