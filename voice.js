// สนทนาโต้ตอบด้วยเสียง: แอปพูดบทของอีกฝ่าย ผู้เรียนพูดตอบ แล้ว AI ฟังเทียบกับบทในเอกสารอบรม
// ไม่มี AI หรือเน็ตไม่ดี ยังฝึกได้โดยฟังเสียงตัวเองเทียบกับเฉลย
const Voice = (() => {
  const { lessons, toast, say2, mark } = Core, synth = window.speechSynthesis;
  let draw = () => {}, S = null, rec = null, ctx = null, primed = false, token = 0;
  const can = () => Core.canRecord() && !!(window.AudioContext || window.webkitAudioContext);

  /* ---------- พูด ---------- */
  const thai = () => synth?.getVoices().find(v => /^th/i.test(v.lang));
  // เครื่องหมายกำกับเสียงในคู่มือ เสียงสังเคราะห์อ่านไม่ได้ จึงตัดออก และอ่านเฉพาะแบบแรกเมื่อมีหลายแบบ
  const plain = t => String(t).split(/\s\/\s/)[0].replace(/[\u0e3a\u0331\u0303'’◆○]/g, '').replace(/\([^)]*\)/g, ' ').replace(/[-–]/g, ' ').trim();
  function hush() { token++; synth?.cancel(); Core.player.pause(); }
  // iPhone ยอมให้พูดเองได้หลังจากเคยพูดจากการแตะหนึ่งครั้ง
  function prime() { if (primed || !synth) return; primed = true; const u = new SpeechSynthesisUtterance(' '); u.volume = 0; synth.speak(u); }
  async function say(ml, audio) {
    hush(); const my = token;
    audio ||= Core.audioOf({ ml });
    if (audio) { try { const p = Core.player; p.src = await Core.getSound(audio); if (my !== token) return; await p.play(); await new Promise(r => { p.onended = p.onpause = p.onerror = r; }); return; } catch {} }
    if (!synth || my !== token) return; const v = thai(), t = plain(ml); if (!t || (synth.getVoices().length && !v)) return;
    await new Promise(r => { const u = new SpeechSynthesisUtterance(t); if (v) u.voice = v; u.lang = 'th-TH'; u.rate = .8; u.onend = u.onerror = r; synth.speak(u); setTimeout(r, 2500 + t.length * 160); });
  }
  const noVoice = () => !synth || (synth.getVoices().length > 0 && !thai());

  /* ---------- ฟัง: หยุดเองเมื่อเงียบ หรือแตะเพื่อหยุด ---------- */
  function agree() {
    if (!Store.hasAI() || LS.get('voiceok', false)) return Promise.resolve(true);
    return new Promise(ok => { UI.sheet('ใช้เสียงของคุณ', '<p>เสียงที่พูดจะถูกส่งให้ Google Gemini ฟังแล้วตอบกลับ แอปนี้ไม่เก็บไฟล์เสียงไว้</p><p>Google อาจนำข้อมูลไปปรับปรุงบริการ จึงอย่าพูดชื่อบุคคล ข้อมูลราชการ หรือคดี</p>', async () => { LS.set('voiceok', true); ok(true); }, { ok: 'ยอมรับและเริ่มพูด' }); const t = setInterval(() => { if (!document.querySelector('.sheetbox')) { clearInterval(t); ok(LS.get('voiceok', false)); } }, 300); });
  }
  async function listen(max = 12000) {
    let st; try { st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch { throw new Error('ใช้ไมโครโฟนไม่ได้ ตรวจการอนุญาตไมโครโฟนในเบราว์เซอร์'); }
    ctx ||= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume?.().catch(() => {});
    const type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find(t => MediaRecorder.isTypeSupported(t)), ch = [], an = ctx.createAnalyser(), src = ctx.createMediaStreamSource(st), buf = new Uint8Array(an.fftSize = 1024); src.connect(an);
    return new Promise((ok, no) => {
      const m = rec = new MediaRecorder(st, type ? { mimeType: type } : {}), t0 = Date.now(); let spoke = 0, quiet = 0;
      const tick = setInterval(() => { an.getByteTimeDomainData(buf); let s = 0; for (const x of buf) s += (x - 128) ** 2; const lv = Math.sqrt(s / buf.length) / 128, now = Date.now(); const b = $('#vlevel'); if (b) b.style.transform = `scale(${1 + Math.min(.6, lv * 5)})`;
        if (lv > .03) { spoke ||= now; quiet = 0; } else if (spoke) quiet ||= now; if (now - t0 > max || (spoke && quiet && now - spoke > 500 && now - quiet > 1400)) stop(); }, 80);
      m.ondataavailable = e => ch.push(e.data); m.onerror = () => { end(); no(new Error('อัดเสียงไม่สำเร็จ ลองใหม่อีกครั้ง')); };
      const end = () => { clearInterval(tick); src.disconnect(); st.getTracks().forEach(t => t.stop()); if (rec === m) rec = null; };
      m.onstop = () => { end(); ok(new Blob(ch, { type: (m.mimeType || type || 'audio/webm').split(';')[0] })); }; m.start();
    });
  }
  function stop() { if (rec && rec.state !== 'inactive') rec.stop(); }
  // แปลงเป็น WAV 16 kHz ช่องเดียว ไฟล์เล็กและใช้ได้กับทุกเครื่อง
  async function wav(blob) {
    const a = await ctx.decodeAudioData(await blob.arrayBuffer()), n = Math.min(Math.ceil(a.duration * 16000), 16000 * 14); if (n < 4000) throw new Error('ได้ยินไม่ชัด ลองพูดอีกครั้ง');
    const o = new OfflineAudioContext(1, n, 16000), s = o.createBufferSource(); s.buffer = a; s.connect(o.destination); s.start(); const d = (await o.startRendering()).getChannelData(0);
    const v = new DataView(new ArrayBuffer(44 + n * 2)), w = (i, t) => [...t].forEach((c, k) => v.setUint8(i + k, c.charCodeAt(0)));
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i])) * 32767, true);
    const u = new Uint8Array(v.buffer); let t = ''; for (let i = 0; i < u.length; i += 8192) t += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(t);
  }
  const hear = async (blob, want) => Store.api('hear', { client: Store.client(), audio: await wav(blob), want });

  /* ---------- บทสนทนาโต้ตอบ ---------- */
  const find = id => { for (const l of lessons()) { const d = l.dialogs.find(x => x.id === id); if (d) return { l, d }; } return null; };
  const mineLine = () => S && S.d.lines[S.i];
  const show = () => { if (S) { draw(); const el = $('#vend'); el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } };
  // เดินบทต่อ: บทของอีกฝ่ายแอปพูดให้ จนถึงบทของผู้เรียน
  async function step() {
    const s = S; while (s === S && s.i < s.d.lines.length) {
      const x = s.d.lines[s.i]; if (x.r === s.role) { s.ph = 'turn'; s.hint = false; s.last = null; return show(); }
      s.ph = 'speak'; s.log.push({ x }); show(); await Promise.all([say(x.ml, x.audio), new Promise(r => setTimeout(r, 700))]); if (s !== S) return; s.i++;
    }
    if (s !== S) return; s.ph = 'done'; s.fin(); show();
  }
  function begin(id, role) {
    const f = find(id); if (!f) return; hush(); prime();
    S = { id, l: f.l, d: f.d, role, i: 0, ph: 'speak', log: [], last: null, hint: false, fin() { const m = this.log.filter(e => e.mine), ok = m.filter(e => e.ok).length; Member.log('practice', 'voice:' + id, { score: ok, total: m.length }); this.onDone?.(); } }; S.onDone = () => done(id); step();
  }
  let done = () => {};
  const next = ok => { const s = S; s.log.push({ x: mineLine(), mine: true, ok, heard: s.last?.heard }); s.i++; s.last = null; step(); };
  async function talk() {
    const s = S; if (!s) return; if (s.ph === 'rec') return stop(); if (s.ph !== 'turn') return; hush(); prime();
    if (!await agree() || s !== S) return; const x = mineLine(); s.ph = 'rec'; s.last = null; show(); let b;
    try { b = await listen(); } catch (e) { if (s === S) { s.ph = 'turn'; show(); } return toast(e.message); }
    if (s !== S) return; s.ph = 'think'; if (s.url) URL.revokeObjectURL(s.url); s.url = URL.createObjectURL(b); show();
    let r; try { if (!Store.hasAI() || !navigator.onLine) throw 0; r = await hear(b, { ml: x.ml, th: x.th }); } catch (e) { r = { self: true, note: e?.message || '' }; }
    if (s !== S) return; s.last = r; s.ph = 'turn'; show(); if (r.ok2) { await new Promise(q => setTimeout(q, 1100)); if (s === S && s.last === r) next(true); }
  }
  const V = {
    voice(id) {
      const f = id && find(id);
      if (!f) { S = null; const L = lessons().filter(l => l.dialogs.length && Lock.isOpen(l)); return `<div class="narrow"><div class="card"><h2>🎙️ สนทนาโต้ตอบด้วยเสียง</h2><p>เลือกเรื่อง แอปจะพูดบทของชาวบ้าน คุณพูดตอบเป็นมลายูถิ่น แล้วแอปบอกว่าตรงบทไหม</p></div>${L.map(l => `<h2 class="sec">${esc(l.code && /^\d/.test(l.code) ? l.code + ' ' : '')}${esc(l.title)}</h2><div class="list">${l.dialogs.map(d => UI.li('🎙️', esc(d.title), `${esc(d.a)} กับ${esc(d.b)}`, '<span class="go" aria-hidden="true">›</span>', `href="#voice-${esc(d.id)}"`, 'a')).join('')}</div>`).join('')}</div>`; }
      const { l, d } = f; if (!Lock.isOpen(l)) return `<div class="card empty"><p>${esc(Lock.state(l).why)}</p><p><a href="#lessons">ดูบทเรียน</a></p></div>`;
      if (!can()) return '<div class="card empty"><p>เบราว์เซอร์นี้อัดเสียงไม่ได้ ลองเปิดด้วย Safari หรือ Chrome รุ่นใหม่</p></div>';
      if (S && S.id !== id) { hush(); stop(); S = null; }
      if (!S) return `<div class="narrow"><div class="card vstart"><div class="big1" aria-hidden="true">🎙️</div><h1>${esc(d.title)}</h1><p>คุณอยากเป็นใคร</p><div class="acts center"><button class="btn" data-act="vgo" data-id="${esc(id)}" data-r="A">ฉันเป็น${esc(d.a)}</button><button class="btn line" data-act="vgo" data-id="${esc(id)}" data-r="B">ฉันเป็น${esc(d.b)}</button></div><p class="meta">อีกฝ่ายใช้เสียงเจ้าของภาษาถ้ามี ถ้ายังไม่มีจะใช้ 🤖 เสียงสังเคราะห์ ซึ่งสำเนียงอาจไม่ตรงกับคนในพื้นที่</p>${noVoice() ? '<p class="warnbox">เครื่องนี้ไม่มีเสียงอ่านภาษาไทย จะแสดงเป็นข้อความแทน</p>' : ''}</div></div>`;
      const s = S, x = mineLine(), who = r => esc(r === 'A' ? d.a : d.b), r = s.last, m = s.log.filter(e => e.mine);
      const log = s.log.map(e => `<li class="${e.mine ? 'me' : ''}"><div class="who">${e.x.who ? esc(e.x.who) : who(e.x.r)}${e.mine ? ' (คุณ)' + (e.ok ? ' ✓' : '') : ''}</div><div class="row"><div class="ml">${say2(e.x.ml)}${mark(e.x)}</div>${btn('vsay', 'play', 'ฟังอีกครั้ง', `data-ml="${esc(e.x.ml)}" data-id="${esc(e.x.audio || '')}"`)}</div><div class="th">${esc(e.x.th)}</div></li>`).join('');
      const turn = () => `<div class="card vturn"><p class="meta">ถึงตาคุณ พูดเป็นมลายูถิ่นว่า</p><h2>${esc(x.th)}</h2>${s.hint || r ? `<div class="row vhint"><b class="ml">${say2(x.ml)}${mark(x)}</b>${btn('vsay', 'play', 'ฟังตัวอย่าง', `data-ml="${esc(x.ml)}" data-id="${esc(x.audio || '')}"`)}</div>` : ''}
${r ? (r.self ? `<div class="fb"><strong>ฟังเสียงตัวเองเทียบกับเฉลย</strong>${r.note ? `<br><span class="meta">${esc(r.note)}</span>` : ''}</div><div class="acts center"><button class="btn small line" data-act="vmine">▶ เสียงของฉัน</button><button class="btn small" data-act="vnext" data-ok="1">พูดถูกแล้ว</button></div>` : `<div class="fb ${r.ok2 ? 'good' : ''}" role="status"><strong>${r.ok2 ? '👍 ตรงบทแล้ว' : r.heard ? 'ยังไม่ตรงบท' : 'ไม่ได้ยินเสียงพูด'}</strong>${r.heard ? `<br>AI ได้ยินว่า: ${esc(r.heard)}` : ''}${r.tip ? `<br>${esc(r.tip)}` : ''}</div>`) : ''}
<button class="vmic ${s.ph}" data-act="vtalk" ${s.ph === 'think' ? 'disabled' : ''} aria-label="${s.ph === 'rec' ? 'หยุดพูด' : 'แตะแล้วพูด'}"><i id="vlevel"></i>${s.ph === 'rec' ? I.stop : I.mic}</button><p class="meta" aria-live="polite">${s.ph === 'rec' ? 'กำลังฟัง… เงียบแล้วหยุดเอง' : s.ph === 'think' ? 'กำลังตรวจ…' : r ? 'แตะไมค์เพื่อพูดใหม่' : 'แตะไมค์แล้วพูด'}</p>
<div class="acts center">${s.hint || r ? '' : '<button class="btn small line" data-act="vhint">ดูคำ</button>'}<button class="btn small line" data-act="vnext">${r ? 'ไปต่อ' : 'ข้าม'}</button></div></div>`;
      const end = () => `<div class="card vturn"><div class="big1" aria-hidden="true">🎉</div><h2>จบบทสนทนา</h2><p>พูดตรงบท ${m.filter(e => e.ok).length} จาก ${m.length} ประโยค</p><div class="acts center"><button class="btn" data-act="vgo" data-id="${esc(id)}" data-r="${s.role}">พูดอีกรอบ</button><button class="btn line" data-act="vgo" data-id="${esc(id)}" data-r="${s.role === 'A' ? 'B' : 'A'}">สลับบท</button><a class="btn line" href="#voice">เลือกเรื่องอื่น</a></div></div>`;
      return `<div class="narrow"><ol class="chat">${log}</ol>${s.ph === 'done' ? end() : s.ph === 'speak' ? '<p class="meta center">กำลังพูด…</p>' : turn()}<p class="meta">AI ฟังคร่าว ๆ และอาจฟังผิด ใช้เพื่อฝึก ไม่ใช่คะแนน ถ้าไม่แน่ใจให้ถามพี่เลี้ยง</p><div id="vend"></div></div>`;
    },
  };
  const A = {
    vgo(d) { S = null; begin(d.id, d.r); }, vtalk: () => talk(), vsay(d) { prime(); if (noVoice() && !d.id && !Core.audioOf(d)) return toast('เครื่องนี้ไม่มีเสียงอ่านภาษาไทย'); say(d.ml, d.id); },
    vhint() { S.hint = true; show(); }, vnext(d) { if (!S || !['turn'].includes(S.ph)) return; next(!!d.ok); }, vmine() { hush(); Core.player.src = S.url; Core.player.play().catch(() => {}); },
  };
  // ถามผู้ช่วยด้วยเสียง: คืนข้อความที่ได้ยิน
  async function ask(on) {
    if (rec) { stop(); return null; } hush(); prime(); if (!await agree()) return null; on('rec'); let b;
    try { b = await listen(10000); on('think'); const r = await hear(b); if (!r.heard) throw new Error('ไม่ได้ยินเสียงพูด ลองใหม่อีกครั้ง'); return r.heard; } finally { on(''); }
  }
  const leave = () => { hush(); stop(); S = null; };
  synth?.getVoices(); // ให้เบราว์เซอร์เริ่มโหลดรายชื่อเสียง
  return { can, say, ask, leave, busy: () => !!rec, pages: V, acts: A, wire(o) { draw = o.draw; done = o.done; } };
})();
