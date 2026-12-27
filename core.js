// ส่วนกลางที่หน้าเว็บไซต์และระบบหลังบ้านใช้ร่วมกัน
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = u => /^https:\/\//i.test(u || '') ? u : '';
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const uidNew = () => 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fmtDate = t => new Date(t).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' });
const I = {
  star: '<svg viewBox="0 0 24 24"><path d="m12 3 2.8 5.8 6.2.9-4.500 4.400 1.100 6.300L12 17.400 6.400 20.400l1.100-6.300L3 9.700l6.200-.9z"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11"/></svg>',
  mic: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/></svg>',
  stop: '<svg viewBox="0 0 24 24"><rect x="6.500" y="6.500" width="11" height="11" rx="1.500" fill="currentColor"/></svg>',
  bin: '<svg viewBox="0 0 24 24"><path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l1 13h9l1-13M10 11v5M14 11v5"/></svg>',
  send: '<svg viewBox="0 0 24 24"><path d="M4 12 20 4l-5 16-3.5-6.500zM11.500 13.500 20 4"/></svg>',
  up: '<svg viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
  file: '<svg viewBox="0 0 24 24"><path d="M12 16V4M7 9l5-5 5 5M5 16v4h14v-4"/></svg>',
};
const btn = (act, icon, label, data = '', cls = '') => `<button type="button" class="icon-btn ${cls}" data-act="${act}" ${data} aria-label="${esc(label)}" title="${esc(label)}">${I[icon]}</button>`;


const Core = (() => {
  let base = {}, over = {}, ready = false;
  const C = k => over[k] ?? base[k];
  const site = () => ({ ...base.site, ...C('site') });
  // จำผลไว้จนกว่าเนื้อหาจะเปลี่ยน จะได้ไม่คำนวณซ้ำทุกครั้งที่วาดหน้า
  let memo = {}, mb, mo; const once = (k, f) => { if (mb !== base || mo !== over) { memo = {}; mb = base; mo = over; } return memo[k] ??= f(); };
  const lessons = () => once('l', () => [...new Set([...Object.keys(base), ...Object.keys(over)])].filter(k => k.startsWith('lesson-')).map(C).filter(l => l && !l.deleted).sort((a, b) => a.order - b.order));
  const inScope = (l, sc) => sc === 'all' || l.id === sc || (sc === 'b2' && /^b2(u\d|v)$/.test(l.id)) || !!C('lesson-' + sc)?.use?.includes(l.id); // use = บทที่หน่วยนี้ดึงคำมาทบทวน
  const words = (sc = 'all') => once('w' + sc, () => lessons().filter(l => inScope(l, sc)).flatMap(l => l.sets.flatMap(s => s.words.map(w => ({ ...w, lesson: l.id, set: s.title })))));
  const lines = (sc = 'all') => once('n' + sc, () => lessons().filter(l => inScope(l, sc)).flatMap(l => l.dialogs.flatMap(d => d.lines.map(x => ({ ...x, lesson: l.id, dialog: d.title })))));
  // หมวดที่ขึ้นหน้า "ใช้ด่วน" ผู้ดูแลเปิดปิดเองได้ ค่าตั้งต้นคือหมวดคำสั่งและคำถามหลัก
  const QUICK = ['b2em1', 'b2em2', 'b2em3', 'b2em4', 'b2u5s2', 'b2u4s2', 'b2u0s7', 'u5s4', 'u2s4', 'u4s1', 'u5s3', 'u1s2'];
  // คำที่คู่มือทำเครื่องหมาย ◆ หรือ ○ ไว้ ใช้เรียนได้ แต่ต้องแสดงว่ารอเจ้าของภาษายืนยัน ส่วนคำที่ติ๊กควรตรวจโดยไม่มีเครื่องหมาย จะไม่นำไปออกโจทย์
  const usable = w => !w.chk || !!w.mark;
  const mark = w => w.chk && w.mark ? `<span class="mk" title="รอเจ้าของภาษายืนยัน">${w.mark}<span class="sr"> รอเจ้าของภาษายืนยัน</span></span>` : '';
  const isQuick = s => s.quick ?? QUICK.includes(s.id);
  const rank = s => QUICK.includes(s.id) ? QUICK.indexOf(s.id) : 99;
  const quickSets = () => lessons().flatMap(l => l.sets.filter(isQuick).map(s => ({ ...s, lesson: l, words: s.words.filter(w => usable(w) && !w.ml.includes('...')) }))).filter(s => s.words.length).sort((a, b) => rank(a) - rank(b));

  // ไม่ให้เบราว์เซอร์ตัดคำมลายูกลางคำเมื่อขึ้นบรรทัดใหม่
  const say2 = t => esc(t).split(' ').map(w => w && `<span class="w">${w}</span>`).join(' ');
  // ชื่อแอปสามมิติ ถ้าผู้ดูแลเปลี่ยนชื่อเว็บจะแสดงเป็นตัวอักษรธรรมดา
  const brand = () => site().title === 'Melayu Thin' ? '<img class="brand3d" src="icons/mt-name.webp" decoding="sync" alt="Melayu Thin" width="760" height="400">' : esc(site().title);
  let tt; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3200); }
  const player = new Audio();
  // เสียงที่ใช้เล่น: เสียงเจ้าของภาษามาก่อนเสมอ ถ้ายังไม่มีจึงใช้เสียงสังเคราะห์ (รหัสขึ้นต้นด้วย syn:)
  const audioOf = w => w.audio || (site().syn !== false && Syn.id(w.ml)) || '', isSyn = id => String(id).startsWith('syn:');
  const getSound = id => isSyn(id) ? Syn.load(id) : Store.getAudio(id);
  const playBtn = (w, label = 'ฟังเสียง') => { const id = audioOf(w); return id ? btn('play', 'play', label + (isSyn(id) ? ' (เสียงสังเคราะห์)' : ' (เจ้าของภาษา)'), `data-id="${esc(id)}"`, isSyn(id) ? 'syn' : 'native') : ''; };
  let told = false;
  async function play(id) {
    try { player.src = await getSound(id); await player.play(); if (isSyn(id) && !told) { told = true; toast('🤖 เสียงสังเคราะห์ ใช้ฝึกคร่าว ๆ สำเนียงอาจไม่ตรงกับคนในพื้นที่'); } }
    catch (e) { toast(e.message?.startsWith('ไม่พบ') ? e.message : 'เล่นเสียงไม่ได้'); }
  }
  const canRecord = () => Store.mode !== 'claude' && !!navigator.mediaDevices?.getUserMedia && !!window.MediaRecorder;
  let recorder = null;
  async function record(onDone, onStart, max = 12000) {
    if (recorder) { recorder.stop(); return; }
    let st; try { st = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { toast('ใช้ไมโครโฟนไม่ได้ ตรวจการอนุญาตในเบราว์เซอร์'); return; }
    const type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find(t => MediaRecorder.isTypeSupported(t));
    const ch = []; recorder = new MediaRecorder(st, { ...(type && { mimeType: type }), audioBitsPerSecond: 32000 });
    recorder.ondataavailable = e => ch.push(e.data);
    recorder.onstop = () => { st.getTracks().forEach(t => t.stop()); clearTimeout(tm); const b = new Blob(ch, { type: (recorder.mimeType || type || 'audio/webm').split(';')[0] }); recorder = null; onDone(b); };
    recorder.start(); onStart(); const tm = setTimeout(() => recorder?.stop(), max);
  }
  const stopRec = () => recorder && recorder.stop();


  // เปิดหน้า: site.html ส่งเฉพาะเว็บไซต์ admin.html ส่งเฉพาะหลังบ้าน หน้าตัวอย่างส่งมาทั้งสอง
  async function boot({ site: S, admin: A }) {
    let cur = null; if (S && A) { S.hide(); A.hide(); } const pick = () => A && (!S || location.hash.startsWith('#backoffice')) ? A : S;
    const swap = () => { const n = pick(); if (n === cur) return cur.route(); stopRec(); cur?.hide(); cur = n; n.show(); };
    try { await load(); } catch { document.body.insertAdjacentHTML('afterbegin', '<p style="padding:30px;font-size:18px">เปิดข้อมูลบทเรียนไม่ได้ ต้องเปิดผ่านเว็บไซต์ ไม่ใช่ดับเบิลคลิกไฟล์ หากเปิดผ่านเว็บแล้ว ให้ตรวจอินเทอร์เน็ตแล้วโหลดหน้าใหม่</p>'); return; }
    const hot = window.claude?.hot, go = d => { if (d?.hash && !location.hash) location.hash = d.hash; S?.restore(d?.site); A?.restore(d?.admin); swap(); addEventListener('hashchange', swap); };
    if (hot?.ready) { hot.snapshot(() => ({ hash: location.hash.slice(1), site: S?.snap(), admin: A?.snap() })); hot.ready(go); } else go();
    await Store.init(o => { over = o; cur?.onContent(); }); ready = true;
    document.body.classList.toggle('can-edit', Store.mode === 'claude' && Store.canEdit()); cur?.onReady();
  }
  async function load() {
    over = Store.cached();
    if (location.protocol !== 'file:') { base = await (await fetch('content.json')).json(); return; }
    // เปิดจากไฟล์ในเครื่อง: เบราว์เซอร์ไม่ให้อ่าน content.json จึงใช้สำเนา content.js
    await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'content.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
    base = window.APP_CONTENT;
  }
  return { boot, C, site, lessons, words, lines, isQuick, usable, mark, say2, brand, inScope, quickSets, toast, play, audioOf, isSyn, getSound, playBtn, record, stopRec, canRecord, player, base: () => base, over: () => over, setAll: o => over = o, setOver(k, v) { over = { ...over }; if (v === undefined) delete over[k]; else over[k] = v; }, get ready() { return ready; }, get recording() { return !!recorder; } };
})();
