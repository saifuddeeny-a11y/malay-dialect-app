// บันทึกฝึก คลินิกภาษา ภารกิจ และแบบวัด 100 คะแนน ใช้ร่วมกันทั้งหน้าผู้เรียนและหลังบ้าน
// ทุกอย่างเก็บเป็นรายการ (event) ต่อท้ายกันไป แล้วคำนวณยอดจากรายการ ไม่มีการแก้ทับของเดิม
const Stats = (() => {
  function mean(a) { return a.length ? a.reduce((s, x) => s + x, 0) / a.length : null; }
  function sd(a) { if (a.length < 2) return null; const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) * (x - m), 0) / (a.length - 1)); }
  function lgamma(x) {
    const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
    let y = x, t = x + 5.5; t -= (x + 0.5) * Math.log(t); let s = 1.000000000190015;
    for (let j = 0; j < 6; j++) s += c[j] / ++y;
    return -t + Math.log(2.5066282746310005 * s / x);
  }
  function betacf(a, b, x) {
    const FP = 1e-30; let qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < FP) d = FP; d = 1 / d; let h = d;
    for (let m = 1; m <= 200; m++) {
      const m2 = 2 * m; let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < FP) d = FP; c = 1 + aa / c; if (Math.abs(c) < FP) c = FP; d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < FP) d = FP; c = 1 + aa / c; if (Math.abs(c) < FP) c = FP; d = 1 / d;
      const del = d * c; h *= del; if (Math.abs(del - 1) < 3e-12) break;
    }
    return h;
  }
  function ibeta(x, a, b) {
    if (x <= 0) return 0; if (x >= 1) return 1;
    const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b;
  }
  /** paired t-test → { n, mPre, mPost, diff, t, df, p } (pairs = [[pre, post], ...]) */
  function pairedT(pairs) {
    const n = pairs.length; if (!n) return { n: 0 };
    const d = pairs.map(p => p[1] - p[0]), md = mean(d), s = sd(d);
    const out = { n, mPre: mean(pairs.map(p => p[0])), mPost: mean(pairs.map(p => p[1])), diff: md, sdPre: sd(pairs.map(p => p[0])), sdPost: sd(pairs.map(p => p[1])) };
    if (n < 2) return out;
    out.df = n - 1;
    if (!s) { out.t = md === 0 ? 0 : Infinity; out.p = md === 0 ? 1 : 0; return out; }
    out.t = md / (s / Math.sqrt(n));
    out.p = ibeta(out.df / (out.df + out.t * out.t), out.df / 2, 0.5);
    return out;
  }
  const pTxt = r => r.p == null ? '–' : (r.p < 0.001 ? '&lt; .001' : r.p.toFixed(3)) + (r.p < 0.05 ? ' <span class="pill ok">มีนัยสำคัญ</span>' : ' <span class="pill">ไม่มีนัยสำคัญ</span>');
  return { mean, sd, pairedT, pTxt };
})();

// ชิ้นส่วนหน้าจอแบบเดียวกันทั้งแอป
const UI = (() => {
  let el = null, back = null;
  // แผ่นฟอร์มเลื่อนขึ้นจากด้านล่าง: ส่งค่าในฟอร์มให้ onSave ถ้าไม่ผิดพลาดจึงปิด
  function sheet(title, body, onSave, { ok = 'บันทึก', wire } = {}) {
    close(); back = document.activeElement;
    el = document.createElement('div'); el.className = 'sheetbox';
    el.innerHTML = `<div class="scrim"></div><form class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="grab"></div><h2>${esc(title)}</h2>${body}<p class="cerr" role="alert"></p><div class="sfoot"><button type="button" class="btn line" data-x>${onSave ? 'ยกเลิก' : 'ปิด'}</button>${onSave ? `<button class="btn">${esc(ok)}</button>` : ''}</div></form>`;
    document.body.appendChild(el); void el.offsetWidth; el.classList.add('on');
    const f = el.querySelector('form');
    el.addEventListener('click', e => { if (e.target.closest('.scrim,[data-x]')) close(); });
    el.addEventListener('keydown', e => {
      if (e.key === 'Escape') return close(); if (e.key !== 'Tab') return;
      const t = [...f.querySelectorAll('button,input,select,textarea,a[href]')].filter(x => !x.disabled && x.offsetParent), a = document.activeElement;
      if (e.shiftKey ? a === t[0] : a === t.at(-1)) { e.preventDefault(); (e.shiftKey ? t.at(-1) : t[0]).focus(); }
    });
    f.addEventListener('submit', async e => {
      e.preventDefault(); e.stopPropagation(); const b = f.querySelector('.sfoot .btn:not(.line)'), err = f.querySelector('.cerr'); if (!b || b.disabled) return; b.disabled = true; err.textContent = '';
      try { await onSave(Object.fromEntries(new FormData(f)), f); if (f.isConnected) close(); } catch (x) { err.textContent = x.message; b.disabled = false; }
    });
    wire?.(f); (f.querySelector('select,input:not([type=radio]):not([type=hidden]),textarea') || f.querySelector('button')).focus({ preventScroll: true });
  }
  function close() { if (!el) return; el.remove(); el = null; if (back?.isConnected) back.focus({ preventScroll: true }); }
  addEventListener('hashchange', close);
  const fld = (l, h) => `<label class="field"><span>${l}</span>${h}</label>`;
  const li = (ic, t, s, a = '', attr = '', tag = 'div') => `<${tag} class="li${tag !== 'div' ? ' tap' : ''}" ${attr}><span class="ic">${ic}</span><span class="tx"><span class="t">${t}</span>${s ? `<span class="s">${s}</span>` : ''}</span>${a !== '' ? `<span class="a">${a}</span>` : ''}</${tag}>`;
  const tiles = a => `<div class="tiles">${a.map(([l, n, u, s]) => `<div class="tile"><div class="l">${l}</div><div class="n">${n}${u ? `<small>${u}</small>` : ''}</div>${s ? `<div class="s">${s}</div>` : ''}</div>`).join('')}</div>`;
  const pbar = p => `<div class="pbar"><i style="width:${Math.max(0, Math.min(100, p || 0))}%"></i></div>`;
  const hero = (k, v, u, n, goal) => `<div class="hero"><div class="k">${k}</div><div class="v">${v}${u ? `<small>${u}</small>` : ''}</div>${goal ? `<div class="goal"><div class="gt"><span>${goal[0]}</span><span>${goal[1]}%</span></div><div class="bar"><i style="width:${Math.min(100, goal[1])}%"></i></div></div>` : ''}${n ? `<div class="n">${n}</div>` : ''}</div>`;
  const hbars = (rows, u = '') => { const mx = Math.max(1, ...rows.map(r => r[1])); return `<div class="hbars">${rows.map(([l, v]) => `<div class="hb"><div class="lb">${esc(l)}</div><div class="tr">${v ? `<i style="width:${v / mx * 100}%"></i>` : ''}</div><div class="v">${v}${u}</div></div>`).join('')}</div>`; };
  const f2 = v => v == null || isNaN(v) ? '–' : Number(v).toFixed(2);
  const dual = (rows, max) => `<div class="legend"><span><i style="background:var(--s2)"></i>ก่อน</span><span><i style="background:var(--brand)"></i>หลัง</span></div><div class="dbars">${rows.map(r => `<div class="db"><div class="lb">${esc(r[0])}</div><div class="pair">${[[r[1], 's2'], [r[2], 'brand']].map(([v, c]) => `<div class="tr"><i style="width:${Math.max(0, (v || 0) / max * 85)}%;background:var(--${c})"></i><span>${f2(v)}</span></div>`).join('')}</div></div>`).join('')}</div>`;
  const day = t => new Date(t).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
  return { sheet, close, fld, li, tiles, pbar, hero, hbars, dual, f2, day };
})();

const Train = (() => {
  const STAGE = { pre: 'ก่อนเรียน', post: 'หลังเรียน', practice: 'ซ้อม' };
  const ACC = { self: ['📖', 'เรียนด้วยตนเอง'], mentor: ['🧑‍🏫', 'ฝึกกับพี่เลี้ยง'] };
  const KIND = { sound: ['👂', 'การออกเสียง'], word: ['🔤', 'คำศัพท์'], order: ['🧩', 'การเรียงประโยค'], polite: ['🙏', 'มารยาทและความสุภาพ'], speak: ['💬', 'ความคล่องในการพูด'] };
  const CRIT = [['การออกเสียง', ['ชัดเจน ถูกสำเนียงถิ่น', 'พอฟังเข้าใจ', 'บางคำไม่ชัด', 'ฟังไม่เข้าใจเกินครึ่ง']], ['คำศัพท์และการเลือกใช้คำ', ['เลือกคำเหมาะกับบริบท', 'ใช้คำทั่วไปได้', 'สับสนบางคำ', 'ใช้คำผิดหลายคำ']], ['โครงสร้างประโยค', ['ลำดับและสำนวนถูกต้อง', 'มีผิดเล็กน้อย', 'ผิดลำดับบ่อย', 'สื่อสารไม่สำเร็จ']], ['มารยาทและความสุภาพ', ['เคารพ เหมาะกับวัยและสถานะ', 'พอสุภาพ', 'ขาดคำสุภาพบางจุด', 'ไม่สุภาพชัดเจน']], ['ความเข้าใจวัฒนธรรม', ['ปฏิบัติตามมารยาทครบถ้วน', 'ปฏิบัติได้ส่วนใหญ่', 'มีข้อบกพร่องสำคัญ', 'ไม่ปฏิบัติตามมารยาท']]];
  const EXAM = 'b2exam';
  // หน่วย 2.1–2.5 ที่มีเป้าหมายชั่วโมงฝึก ภารกิจ และการตรวจตัวเอง
  const units = () => Core.lessons().filter(l => l.missions?.length);
  const goal = () => +Core.site().goalMin || 60;
  const unitName = id => { const l = Core.lessons().find(x => x.id === id); return l ? (/^\d/.test(l.code || '') ? 'หน่วยที่ ' + l.code + ' ' : '') + l.title : 'ไม่ระบุหน่วย'; };
  const time = e => +new Date(e.at);

  // ยอดทั้งหมดของผู้เรียนหนึ่งคน จากรายการของคนนั้น
  function sum(events, tests = []) {
    const ev = [...events].sort((a, b) => time(a) - time(b)), logs = ev.filter(e => e.type === 'log'), per = {}, mis = new Set(), self = {};
    let min = 0, mentor = 0;
    logs.forEach(e => { const m = +e.meta?.min || 0; min += m; if (e.meta?.acct === 'mentor') mentor += m; per[e.ref] = (per[e.ref] || 0) + m; });
    ev.forEach(e => { if (e.type === 'mission') e.meta?.off ? mis.delete(e.ref) : mis.add(e.ref); if (e.type === 'self') self[e.ref] = e.meta?.s || []; });
    const us = units(), G = goal();
    const unitsDone = us.map(l => { const m = l.missions.filter((_, i) => mis.has(l.id + ':' + i)).length; const s = self[l.id] || []; return { l, min: per[l.id] || 0, m, self: s, pass: (per[l.id] || 0) >= G && m === l.missions.length && s.length === l.self.length && !s.includes(0) }; });
    return { ev, tests, logs: logs.reverse(), min, mentor, per, mis, self, units: unitsDone, stamps: unitsDone.filter(u => u.pass).length, missions: unitsDone.reduce((n, u) => n + u.m, 0), missionsAll: us.reduce((n, l) => n + l.missions.length, 0), goalAll: us.length * G, clinic: clinic(ev), exam: Object.fromEntries(Object.keys(STAGE).map(s => [s, exam(ev, tests, s)])) };
  }
  // คลินิก: จุดที่ต้องแก้หนึ่งจุด = หนี้หนึ่งก้อน ฝึกหนึ่งรอบ = จ่ายหนึ่งงวด
  function clinic(ev) {
    const m = {};
    ev.filter(e => e.type === 'clinic').forEach(e => {
      const x = e.meta || {}; if (x.a === 'open') { m[e.ref] = { id: e.ref, t: x.t || 'จุดที่ต้องแก้', kind: x.kind || 'speak', n: Math.max(1, +x.n || 5), how: x.how || '', done: 0, notes: [], at: e.at, events: [e] }; return; }
      const c = m[e.ref]; if (!c) return; c.events.push(e);
      if (x.a === 'pay') { c.done += +x.n || 1; c.last = e.at; } if (x.a === 'note') c.notes.push({ t: x.t, at: e.at, by: x.by }); if (x.a === 'close') c.closed = e.at;
    });
    const all = Object.values(m); all.forEach(c => { c.left = Math.max(0, c.n - c.done); c.ok = !!c.closed || !c.left; });
    return { all, open: all.filter(c => !c.ok).sort((a, b) => a.left - b.left), done: all.filter(c => c.ok), left: all.filter(c => !c.ok).reduce((n, c) => n + c.left, 0) };
  }
  // แบบวัด 100 คะแนน: ข้อเขียน 60 ในแอป + พูด 40 จากกรรมการ ผ่านเมื่อรวม ≥ 70% และพูด ≥ 60%
  function exam(ev, tests, stage) {
    const last = a => a.sort((x, y) => time(y) - time(x))[0], w = last(tests.filter(t => t.ref === EXAM && (t.meta?.stage || 'practice') === stage)), s = last(ev.filter(e => e.type === 'speak' && (e.meta?.stage || 'practice') === stage));
    const wr = w ? +w.meta.score || 0 : null, sp = s ? +s.meta.score || 0 : null, total = wr != null && sp != null ? wr + sp : null;
    return { w, s, wr, sp, total, pass: total != null && total >= 70 && sp >= 24 };
  }
  const logRow = (e, name) => { const a = ACC[e.meta?.acct] || ACC.self; return [a[0], esc(name || e.meta?.topic || a[1]), esc([UI.day(e.at), unitName(e.ref), name ? e.meta?.topic : a[1], e.meta?.fix && 'แก้: ' + e.meta.fix].filter(Boolean).join(' · ')), `<b class="p">+${+e.meta?.min || 0}</b><small>นาที</small>`]; };
  const kindOpts = () => Object.entries(KIND).map(([k, v]) => `<option value="${k}">${v[0]} ${v[1]}</option>`).join('');
  const unitOpts = sel => Core.lessons().filter(l => l.book && !/^b\d(v|ve)$/.test(l.id)).map(l => `<option value="${esc(l.id)}" ${l.id === sel ? 'selected' : ''}>${esc(unitName(l.id))}</option>`).join('');
  const pick = (name, list, cur) => `<div class="seg" role="radiogroup">${list.map(([v, t]) => `<label><input type="radio" name="${name}" value="${v}" ${v === cur ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>`;
  const today = () => dayKey(), atOf = d => d === today() ? Date.now() : +new Date(d + 'T12:00');
  const logForm = (o = {}) => `${pick('acct', Object.entries(ACC).map(([k, v]) => [k, v.join(' ')]), o.acct || 'self')}${UI.fld('หน่วย', `<select name="ref">${unitOpts(o.unit || (cache().events.length ? sum(cache().events).units.find(u => u.min < goal())?.l.id : '') || units()[0]?.id)}</select>`)}<div class="grid2 g2k">${UI.fld('วันที่', `<input type="date" name="d" value="${today()}" max="${today()}" required>`)}${UI.fld('ฝึกกี่นาที', '<input type="number" name="min" min="1" max="600" inputmode="numeric" required>')}</div>${UI.fld('เรื่องที่ฝึก', '<input name="topic" maxlength="80" placeholder="เช่น ถามอาการผู้บาดเจ็บ">')}${UI.fld('จุดที่ต้องแก้ 1 ข้อ (ถ้ามี)', '<input name="fix" maxlength="80" placeholder="เช่น แยกเสียง เดาะ กับ เดาะฮ">')}<label class="switch"><input type="checkbox" name="cl" value="1">ส่งจุดที่ต้องแก้เข้าคลินิกภาษา</label>`;
  const logData = f => { const min = Math.round(+f.min); if (!(min >= 1 && min <= 600)) throw new Error('ใส่จำนวนนาที 1 ถึง 600'); return { type: 'log', ref: f.ref, at: atOf(f.d), meta: { min, acct: f.acct || 'self', topic: f.topic.trim(), fix: f.fix.trim() } }; };
  const clinicForm = () => `${UI.fld('จุดที่ต้องแก้', '<input name="t" maxlength="80" required placeholder="เช่น ลืมคำสุภาพตอนขอดูบัตร">')}${UI.fld('ประเภท', `<select name="kind">${kindOpts()}</select>`)}${UI.fld('ตั้งใจฝึกกี่รอบ', '<input type="number" name="n" min="1" max="100" value="10" required inputmode="numeric">')}${UI.fld('วิธีฝึก (ถ้ามี)', '<input name="how" maxlength="80" placeholder="เช่น พูดกับพี่เลี้ยงวันละ 2 รอบ">')}`;
  const clinicData = f => { const n = Math.round(+f.n), t = f.t.trim(); if (!t) throw new Error('เขียนจุดที่ต้องแก้ก่อน'); if (!(n >= 1 && n <= 100)) throw new Error('ใส่จำนวนรอบ 1 ถึง 100'); return { type: 'clinic', ref: uidNew(), at: Date.now(), meta: { a: 'open', t, kind: f.kind, n, how: f.how.trim() } }; };

  /* ---------- ฝั่งผู้เรียน: เก็บในเครื่องก่อน แล้วส่งขึ้นฐานข้อมูล ---------- */
  let redraw = () => {}, loading = false, loaded = false;
  const uid = () => LS.get('member', null)?.id || '';
  const cache = () => { const c = LS.get('train', null); return c && c.uid === uid() ? c : { uid: uid(), events: [], tests: [], forms: [] }; };
  const put = c => LS.set('train', c);
  const mine = () => { const c = cache(); return { ...sum(c.events, c.tests), forms: c.forms }; };
  function add(type, ref, meta, at = Date.now()) { const c = cache(), e = { type, ref, at, meta: { ...meta, k: uidNew() } }; c.events.push(e); put(c); Member.log(type, ref, e.meta, at); Member.flush(); }
  function addTest(ref, meta) { const c = cache(); c.tests.push({ ref, meta, at: Date.now() }); put(c); }
  async function del(k) {
    const q = LS.get('events', []), inQ = q.some(e => e.meta?.k === k);
    if (inQ) LS.set('events', q.filter(e => e.meta?.k !== k));
    if (Store.mode === 'gas' && uid()) await Store.api('trainDelete', { member: LS.get('member').token, k });
    const c = cache(); c.events = c.events.filter(e => e.meta?.k !== k); put(c);
  }
  // ดึงของจริงจากฐานข้อมูลเมื่อเปิดแอป แล้วรวมกับรายการที่ยังส่งไม่สำเร็จ
  async function pull(force) {
    if (Store.mode !== 'gas' || !uid() || loading || (loaded && !force)) return; loading = true; const id = uid();
    try {
      await Member.flush(); const r = await Store.api('train', { member: LS.get('member').token }); if (uid() !== id) return;
      const have = new Set(r.events.map(e => e.meta?.k).filter(Boolean)), wait = LS.get('events', []);
      const old = cache(); put({ uid: id, forms: r.forms, events: [...r.events, ...old.events.filter(e => !have.has(e.meta?.k) && wait.some(w => w.meta?.k && w.meta.k === e.meta?.k))], tests: [...r.tests, ...wait.filter(w => w.type === 'test')] });
      loaded = true; redraw();
    } catch {} finally { loading = false; }
  }
  return { STAGE, ACC, KIND, CRIT, EXAM, units, goal, unitName, sum, exam, logRow, logForm, logData, clinicForm, clinicData, pick, atOf, today, mine, add, addTest, del, pull, onDraw: f => redraw = f };
})();
