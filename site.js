// หน้าเว็บไซต์สำหรับผู้เรียน (ไม่มีส่วนผู้ดูแลอยู่ในหน้านี้)
const Site = (() => {
  const { C, site, lessons, words, lines, quickSets, toast, play, record, stopRec, canRecord, player } = Core;
  let P = null, run = null, talk = null, tab = {}, pane = {}, hideTh = false, scope = 'all', qset = null, installEvt = null, pushT, active = false, last = '';
  let chat = { log: [], dlg: null, draft: '', busy: false }, ctl = null;
  const tone = l => 't' + (((+l.order || 1) - 1) % 5 + 5) % 5, idx = l => ((+l.order || 1) - 1) % 5;
  const S = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const IC = { cards: S('<rect x="8" y="3" width="13" height="15" rx="2.5"/><path d="M5 7.500 3 19l11 2"/>'), order: S('<path d="M3 6h7M14 6h7M3 12h12M19 12h2M3 18h5M12 18h9"/>'), talk: S('<path d="M4 4h12v8H9l-4 3.500V12H4zM19 8.500h1.500V17H19v3l-4-3h-4"/>'), fill: S('<path d="M3 18h5M16 18h5"/><rect x="9" y="6" width="6" height="12" rx="1.500"/>'), match: S('<circle cx="5" cy="6" r="2.500"/><circle cx="19" cy="6" r="2.500"/><circle cx="5" cy="18" r="2.500"/><circle cx="19" cy="18" r="2.500"/><path d="M7 8l10 8M7 16l10-8"/>'), choose: S('<path d="m3 6 2 2 3.500-4M12 6h9M3 17l2 2 3.500-4M12 17h9"/>'), listen: S('<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11"/>') };

  /* ---------- ความก้าวหน้า ---------- */
  const blankP = () => ({ srs: {}, done: {}, fav: [], days: [], scores: [], me: { name: '', unit: '' }, at: 0 });
  const GAP = [0, 1, 3, 7, 14, 30];
  function saveP() { P.at = Date.now(); const t = dayKey(); if (!P.days.includes(t)) P.days = [...P.days, t].slice(-400); LS.set('progress', P); clearTimeout(pushT); pushT = setTimeout(() => Store.pushProgress(P), 1500); }
  function grade(id, good) { const s = P.srs[id] || { b: 0, t: 0 }; const b = good ? Math.min(5, s.b + 1) : 0; P.srs[id] = { b, t: Date.now() + GAP[b] * 864e5 }; saveP(); }
  const due = sc => words(sc).filter(w => P.srs[w.id] && P.srs[w.id].t <= Date.now());
  const known = sc => words(sc).filter(w => P.srs[w.id]?.b >= 2);
  function pct(l) { const w = l.sets.flatMap(s => s.words), k = w.filter(x => P.srs[x.id]?.b >= 1).length, d = l.dialogs.filter(x => P.done[x.id]).length, n = w.length + l.dialogs.length * 5; return n ? Math.round((k + d * 5) / n * 100) : 0; }
  function streak() { let n = 0, d = new Date(); if (!P.days.includes(dayKey(d))) d.setDate(d.getDate() - 1); while (P.days.includes(dayKey(d))) { n++; d.setDate(d.getDate() - 1); } return n; }


  /* ---------- ชิ้นส่วนหน้า ---------- */
  const wordLi = w => `<li><div class="t"><div class="ml">${esc(w.ml)}</div><div class="th">${esc(w.th)}</div>${w.note ? `<small>${esc(w.note)}</small>` : ''}</div>${w.audio ? btn('play', 'play', 'ฟังเสียง ' + w.ml, `data-id="${esc(w.audio)}"`) : ''}${btn('fav', 'star', 'เก็บเป็นคำโปรด', `data-id="${esc(w.id)}" aria-pressed="${P.fav.includes(w.id)}"`, P.fav.includes(w.id) ? 'on' : '')}</li>`;
  const tile = (w, t) => `<li class="${t}"><button class="tile" data-act="show" data-id="${esc(w.id)}" data-t="${t}"><span class="th">${esc(w.th)}</span><span class="ml">${esc(w.ml)}</span></button></li>`;
  const sits = ls => `<ul class="sits">${ls.map(l => { const p = pct(l); return `<li><a class="sit ${tone(l)}" href="#lesson-${esc(l.id)}">${Art.scene(idx(l))}<div><h3>${esc(l.title)}</h3><p>${esc(l.sub)}</p><div class="bar"><i style="width:${p}%"></i></div><small>${p ? 'เรียนแล้ว ' + p + '%' : 'ยังไม่เริ่ม'}</small></div></a></li>`; }).join('')}</ul>`;
  const modes = sc => { const au = words(sc).filter(w => w.audio && !w.chk).length >= 4; return `<div class="modes">${[['talk', 'บทบาทสมมติ', 'สวมบทบาท พูดก่อน แล้วดูเฉลย', 0], ['order', 'เรียงประโยค', 'แตะคำให้เรียงเป็นประโยค', 1], ['cards', 'บัตรคำ', 'คำที่จำไม่ได้จะกลับมาบ่อยขึ้น', 2], ['fill', 'เติมคำ', 'เลือกคำที่หายไปจากประโยค', 3], ['match', 'จับคู่คำ', 'จับคู่คำแปลกับคำมลายูถิ่น', 4], ['choose', 'เลือกคำแปล', 'รู้ผลทันทีทุกข้อ', 0], ...(au ? [['listen', 'ฟังแล้วเลือก', 'ฟังเสียงเจ้าของภาษา', 3]] : [])].map(([k, t, d, c]) => `<button class="mode t${c}" data-act="mode" data-id="${k}"><i>${IC[k]}</i><span><h3>${t}</h3><p>${d}</p></span></button>`).join('')}</div>`; };
  const sched = () => C('schedule').items.map(s => `<details><summary>ครั้งที่ ${esc(s.n)} ${esc(s.title)} <span class="meta">${esc(s.date)}</span></summary><dl class="sched">${s.rows.map(r => `<dt>${esc(r.time)}</dt><dd>${esc(r.what)}</dd>`).join('')}</dl></details>`).join('') || '<p class="empty">ยังไม่มีกำหนดการ</p>';
  const nf = () => '<div class="wrap empty"><h1>ไม่พบหน้านี้</h1><p><a href="#home">กลับหน้าแรก</a></p></div>';
  const ytId = u => (/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/.exec(u) || [])[1];
  const docIcon = t => ({ ebook: '<svg viewBox="0 0 36 36"><path d="M18 8c-4-3-9-3-14-2v22c5-1 10-1 14 2 4-3 9-3 14-2V6c-5-1-10-1-14 2z" fill="#d3222f"/><path d="M18 8v22" stroke="#fff" stroke-width="2"/></svg>', slide: '<svg viewBox="0 0 36 36"><rect x="3" y="6" width="30" height="20" rx="2" fill="#b3246b"/><path d="M18 26v6M11 32h14" stroke="#b3246b" stroke-width="3"/><path d="M9 20l6-6 5 4 7-7" stroke="#fff" stroke-width="2.500" fill="none"/></svg>', doc: '<svg viewBox="0 0 36 36"><path d="M8 3h14l7 7v23H8z" fill="#f7b92e"/><path d="M13 16h11M13 21h11M13 26h7" stroke="#10262e" stroke-width="2"/></svg>' }[t] || '<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15" fill="#17773f"/><path d="M13 23l10-10M15 13h8v8" stroke="#fff" stroke-width="3" fill="none"/></svg>');

  const ASKS = ['ขอบคุณ พูดว่าอย่างไร', 'ทักทายผู้สูงอายุอย่างไรให้สุภาพ', 'ขอตรวจบัตรประชาชนพูดอย่างไร'];
  const V = {
    home() {
      scope = 'all'; const s = site(), ls = lessons(), qs = quickSets(), began = P.days.length > 0, next = ls.find(l => pct(l) < 100) || ls[0], m = C('media').items.filter(x => x.type !== 'video' && safeUrl(x.url)).slice(0, 3);
      return `${s.notice ? `<div class="notice"><div class="wrap">${esc(s.notice)}</div></div>` : ''}
<section class="hero"><div class="wrap"><div><h1>${esc(s.title)}</h1><p>${esc(s.tagline)}</p><div class="acts">${next ? `<a class="btn" href="#lesson-${esc(next.id)}">${began ? 'เรียนต่อบทที่ ' + next.order : 'เริ่มเรียนบทแรก'}</a>` : ''}<a class="btn white" href="#daily">ฝึกสั้น ๆ 8 ข้อ</a></div></div>
<form id="hf"><label><span class="say">อยากพูดว่าอะไร</span><span class="find"><input id="hq" type="search" placeholder="เช่น โรงพยาบาล" autocomplete="off"><button class="btn">ค้นหา</button></span></label></form></div>${Art.hero}</section>
<div class="wrap">${Member.partners()}</div>
<section class="band"><div class="wrap"><div class="head"><h2>เลือกสถานการณ์ที่ต้องใช้</h2><p>${words().length} คำและวลี ${ls.reduce((n, l) => n + l.dialogs.length, 0)} บทสนทนา</p></div>${sits(ls)}</div></section>
${qs.length ? `<section class="band gold-b"><div class="wrap"><div class="head"><h2>ใช้ด่วนหน้างาน</h2><p>แตะประโยคเพื่อขยายเต็มจอ</p></div><ul class="tiles">${qs.slice(0, 2).flatMap(x => x.words.slice(0, 4).map(w => tile(w, tone(x.lesson)))).join('')}</ul><p style="margin-top:20px"><a class="btn" href="#quick">ดูประโยคใช้ด่วนทั้งหมด</a></p></div></section>` : ''}
<section class="band sea-b"><div class="wrap daily"><div><h2 class="h2">ว่างไม่กี่นาทีก็ฝึกได้</h2><p style="margin:8px 0 18px">รอบสั้น 8 ข้อ รวมคำศัพท์ เติมคำ และเรียงประโยค${due().length ? ` วันนี้มี ${due().length} คำที่ควรทบทวน` : ''}</p><div class="acts"><a class="btn gold" href="#daily">เริ่มรอบสั้น</a>${due().length ? '<button class="btn white" data-act="mode" data-id="cards">ทบทวนคำ</button>' : '<a class="btn white" href="#practice">แบบฝึกทั้งหมด</a>'}</div></div><div class="nums"><div><b>${known().length}</b><span>คำที่จำได้แล้ว</span></div><div><b>${streak()}</b><span>วันต่อเนื่อง</span></div><div><b>${Object.keys(P.done).length}</b><span>บทสนทนาที่ฝึกแล้ว</span></div></div></div></section>
${Bot.cfg().on ? `<section class="band vio-b"><div class="wrap askb">${Art.dove}<div><h2 class="h2">ถาม${esc(Bot.cfg().name)}</h2><p>ผู้ช่วย AI ตอบจากคำในบทเรียน และติดป้ายบอกว่าคำไหนมีในบทเรียน คำไหนควรถามเจ้าของภาษา</p><div class="asks">${ASKS.map(q => `<button data-act="ask" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div></div></div></section>` : ''}
<section class="band"><div class="wrap grid2"><div><div class="head"><h2>หนังสือและสื่อ</h2><a href="#library">ดูทั้งหมด</a></div><ul class="docs" style="grid-template-columns:minmax(0,1fr)">${m.map(doc).join('')}</ul></div><div><div class="head"><h2>กำหนดการอบรม</h2></div>${sched()}</div></div></section>`;
    },
    lessons() { return `<div class="wrap band"><div class="head"><h1>บทเรียน</h1><p>เลือกตามงานที่ต้องใช้ ไม่จำเป็นต้องเรียงลำดับ</p></div>${sits(lessons())}</div>`; },
    lesson(id) {
      const l = lessons().find(x => x.id === id); if (!l) return nf();
      const p = pane[id] || 'w', t = Math.min(tab[id] || 0, l.sets.length - 1), set = l.sets[t]; scope = id;
      return `<div class="${tone(l)}"><div class="lh"><div class="wrap"><div><a class="back" href="#lessons">กลับไปบทเรียนทั้งหมด</a><h1>${esc(l.title)}</h1><p>${esc(l.sub)}</p></div>${Art.scene(idx(l))}</div></div><div class="wrap">
<div class="seg" role="group" aria-label="ส่วนของบทเรียน">${[['w', 'คำศัพท์'], ['d', 'บทสนทนา'], ['p', 'ฝึกบทนี้']].map(([k, n]) => `<button data-act="pane" data-id="${esc(id)}" data-i="${k}" aria-pressed="${p === k}">${n}</button>`).join('')}</div>
${p === 'w' ? (set ? `<div class="chips" role="group" aria-label="หมวดคำศัพท์">${l.sets.map((s, i) => `<button data-act="tab" data-id="${esc(id)}" data-i="${i}" aria-pressed="${i === t}">${esc(s.title)}</button>`).join('')}</div><label class="switch"><input type="checkbox" id="hide" ${hideTh ? 'checked' : ''}>ซ่อนคำแปล แล้วแตะเพื่อเปิดทีละคำ</label><div id="wl" class="${hideTh ? 'hide-th' : ''}" style="margin-top:10px"><ul class="words">${set.words.map(wordLi).join('')}</ul></div>` : '<p class="empty">ยังไม่มีคำศัพท์ในบทนี้</p>')
: p === 'd' ? (l.dialogs.length ? `<ul class="talks">${l.dialogs.map(d => `<li><a href="#dialog-${esc(d.id)}"><i>${P.done[d.id] ? S('<path d="m5 12.500 4.500 4.500L19 7.500"/>') : IC.talk}</i><span><strong>${esc(d.title)}</strong><span class="meta">${P.done[d.id] ? 'ฝึกแล้ว' : d.lines.length + ' ประโยค'}</span></span></a></li>`).join('')}</ul>` : '<p class="empty">ยังไม่มีบทสนทนาในบทนี้</p>') : modes(id)}<div style="height:50px"></div></div></div>`;
    },
    dialog(id) {
      const l = lessons().find(x => x.dialogs.some(d => d.id === id)); if (!l) return nf();
      const d = l.dialogs.find(x => x.id === id); if (talk?.id !== id) talk = { id, role: '', open: new Set(), rec: {}, th: true };
      const r = talk.role;
      return `<div class="wrap t${(l.order - 1) % 5}"><a class="crumb" href="#lesson-${esc(l.id)}">กลับไปบทที่ ${l.order}</a><div class="head"><h1>${esc(d.title)}</h1></div>
<div class="chips" role="group" aria-label="วิธีฝึก"><button data-act="role" data-id="" aria-pressed="${!r}">อ่านทั้งบท</button><button data-act="role" data-id="A" aria-pressed="${r === 'A'}">ฉันเป็น${esc(d.a)}</button><button data-act="role" data-id="B" aria-pressed="${r === 'B'}">ฉันเป็น${esc(d.b)}</button></div>
<p class="meta">${r ? 'พูดบทของคุณออกเสียงก่อน แล้วแตะเพื่อดูเฉลย' + (canRecord() ? ' อัดเสียงตัวเองฟังเทียบได้ เสียงนี้ไม่ถูกส่งออกจากเครื่อง' : '') : 'อ่านตามให้คล่อง แล้วเลือกบทบาทเพื่อฝึกพูดโดยไม่ดูบท'}</p>
<ol class="chat">${d.lines.map((x, i) => { const mine = r === x.r, shut = mine && !talk.open.has(i); return `<li class="${x.r === 'A' ? 'me' : ''}"><div class="who">${esc(x.r === 'A' ? d.a : d.b)}${mine ? ' (คุณ)' : ''}</div>${shut ? `<div class="th">${esc(x.th)}</div><button class="cover" data-act="reveal" data-i="${i}">ดูคำมลายู</button>` : `<div class="row"><div class="ml">${esc(x.ml)}</div>${x.audio ? btn('play', 'play', 'ฟังเสียง', `data-id="${esc(x.audio)}"`) : ''}</div><div class="th">${esc(x.th)}</div>`}${mine && canRecord() ? `<div class="row">${btn('rec', 'mic', 'อัดเสียงของฉัน', `data-i="${i}"`)}${talk.rec[i] ? btn('playrec', 'play', 'ฟังเสียงของฉัน', `data-i="${i}"`) : ''}</div>` : ''}</li>`; }).join('')}</ol>
<div class="acts" style="justify-content:center;padding-bottom:46px"><button class="btn" data-act="done" data-id="${esc(id)}">${P.done[id] ? 'ฝึกอีกครั้งแล้ว' : 'ฝึกจบแล้ว'}</button>${Bot.cfg().on ? `<button class="btn violet" data-act="cplay" data-id="${esc(id)}">ซ้อมกับ${esc(Bot.cfg().name)}</button>` : ''}</div></div>`;
    },
    quick() {
      const q = quickSets(); if (!q.length) return '<div class="wrap empty"><h1>ใช้ด่วน</h1><p>ยังไม่มีประโยคใช้ด่วน</p></div>';
      const s = q.find(x => x.id === qset) || q[0], t = tone(s.lesson);
      return `<div class="wrap band quick"><div class="head"><h1>ใช้ด่วนหน้างาน</h1><p>แตะประโยคเพื่อขยายเต็มจอ ใช้ได้แม้ไม่มีเน็ต</p></div><div class="chips" role="group" aria-label="หมวดประโยค">${q.map(x => `<button class="${tone(x.lesson)}" data-act="qset" data-id="${esc(x.id)}" aria-pressed="${x.id === s.id}">${esc(x.title)}</button>`).join('')}</div><ul class="tiles">${s.words.map(w => tile(w, t)).join('')}</ul></div>`;
    },
    practice() { return `<div class="wrap band"><div class="head"><h1>ฝึก</h1><a class="btn" href="#daily">รอบสั้น 8 ข้อ</a></div><div class="chips" role="group" aria-label="เลือกเนื้อหา"><button data-act="scope" data-id="all" aria-pressed="${scope === 'all'}">ทุกบท</button>${lessons().map(l => `<button class="${tone(l)}" data-act="scope" data-id="${esc(l.id)}" aria-pressed="${scope === l.id}">${esc(l.title)}</button>`).join('')}</div>${modes(scope)}</div>`; },
    cards() {
      if (run?.kind !== 'cards') { const dw = due(scope), nw = words(scope).filter(w => !P.srs[w.id]); const q = [...shuffle(dw), ...nw].slice(0, 15); run = { kind: 'cards', q: q.length ? q : shuffle(words(scope)).slice(0, 15), i: 0, flip: false, good: 0 }; }
      const w = run.q[run.i];
      if (!w) return endScreen(run.good, run.q.length, 'คำที่จำได้', 'cards');
      return stage(run.i, run.q.length, `<button class="card" data-act="flip">${run.flip ? `<span class="ml">${esc(w.ml)}</span><span class="th">${esc(w.th)}</span>${w.note ? `<small>${esc(w.note)}</small>` : ''}` : `<span class="ml" style="font-size:clamp(25px,6vw,35px)">${esc(w.th)}</span><small>พูดเป็นภาษามลายูถิ่น แล้วแตะเพื่อดูเฉลย</small>`}</button>
${run.flip ? `${w.audio ? `<div class="acts" style="justify-content:center;margin-top:10px"><button class="btn small line" data-act="play" data-id="${esc(w.audio)}">ฟังเสียง</button></div>` : ''}<div class="two"><button class="btn line" data-act="card" data-ok="">ยังจำไม่ได้</button><button class="btn sea" data-act="card" data-ok="1">จำได้</button></div>` : ''}`);
    },
    match() {
      if (run?.kind !== 'match') { const u = uniq(words(scope)); const s = shuffle(u).slice(0, 6); run = { kind: 'match', q: s, L: shuffle(s.map(w => w.id)), R: shuffle(s.map(w => w.id)), sel: null, ok: [], miss: 0 }; }
      const g = id => run.q.find(w => w.id === id); if (run.ok.length === run.q.length) return endScreen(run.q.length, run.q.length, run.miss ? `จับคู่ครบ พลาด ${run.miss} ครั้ง` : 'จับคู่ถูกทั้งหมด', 'match');
      const col = (a, side, f) => `<div>${a.map(id => `<button data-act="pair" data-side="${side}" data-id="${esc(id)}" class="${run.sel?.side === side && run.sel.id === id ? 'sel ' : ''}${run.bad?.includes(side + id) ? 'no-ok' : ''}" ${run.ok.includes(id) ? 'disabled' : ''}>${esc(f(g(id)))}</button>`).join('')}</div>`;
      return stage(run.ok.length, run.q.length, `<h1 class="q">จับคู่คำแปลกับคำมลายูถิ่น</h1><div class="opts pair">${col(run.L, 'L', w => w.th)}${col(run.R, 'R', w => w.ml)}</div>`);
    },
    order: () => quizView('order'), fill: () => quizView('fill'), listen: () => quizView('listen'), choose: () => quizView('choose'),
    daily: () => quizView('daily'),
    test() {
      if (run?.kind === 'test') return run.i < run.q.length ? stage(run.i, run.q.length, question(run.q[run.i])) : testResult();
      const s = site(), best = P.scores.slice(0, 5), me = Member.get(); if (me) P.me = { name: me.name, unit: me.unit };
      return `<div class="wrap band"><div class="head"><h1>แบบทดสอบ</h1><p>${s.quizN} ข้อ ผ่านที่ร้อยละ ${s.pass_}</p></div><div class="grid2"><form id="tf"><label class="field"><span>ชื่อ–สกุล</span><input id="tname" required maxlength="80" autocomplete="name" value="${esc(P.me.name)}"></label>
<label class="field"><span>หน่วยงาน</span><select id="tunit" required><option value="">เลือกหน่วยงาน</option>${s.units.map(u => `<option ${u === P.me.unit ? 'selected' : ''}>${esc(u)}</option>`).join('')}</select></label>
<label class="field"><span>เนื้อหาที่ต้องการสอบ</span><select id="tscope"><option value="all">ทุกบท</option>${lessons().map(l => `<option value="${esc(l.id)}">${esc(l.title)}</option>`).join('')}</select></label>
<button class="btn">เริ่มทำแบบทดสอบ</button><p class="meta" style="margin-top:12px">${Store.mode === 'local' ? 'ผลสอบเก็บไว้ในเครื่องนี้' : 'ชื่อ หน่วยงาน และคะแนนจะส่งให้ผู้ดูแลหลักสูตร'}</p></form>
<div><h2 class="h2">ข้อสอบวัดอะไรบ้าง</h2><p>คำศัพท์สองทาง เติมคำในประโยค เรียงคำเป็นประโยค และมารยาทกับวัฒนธรรมในชุมชน ข้อสอบสุ่มใหม่ทุกครั้ง</p>${best.length ? `<h3 style="margin-top:22px">ผลล่าสุดของคุณ</h3><ul class="review">${best.map(b => `<li><strong>${Math.round(b.score / b.total * 100)}%</strong> (${b.score}/${b.total}) ${b.pass ? 'ผ่าน' : 'ยังไม่ผ่าน'}<br><span class="meta">${esc(fmtDate(b.at))}</span></li>`).join('')}</ul>` : ''}</div></div></div>`;
    },
    library() {
      const m = C('media').items, v = m.filter(x => x.type === 'video' && safeUrl(x.url)), o = m.filter(x => x.type !== 'video' && safeUrl(x.url)), pl = '<svg class="pl" viewBox="0 0 66 66"><circle cx="33" cy="33" r="31" fill="#d3222f" stroke="#fff" stroke-width="3"/><path d="M27 21v24l19-12z" fill="#fff"/></svg>';
      return `<div class="wrap band"><div class="head"><h1>คลังสื่อ</h1></div><h2 class="h2" style="margin-bottom:12px">หนังสือและเอกสาร</h2><ul class="docs">${o.map(doc).join('')}</ul>
<h2 class="h2" style="margin:36px 0 14px">วิดีโอสนทนา</h2><div class="media">${v.map((x, i) => { const id = ytId(x.url), pic = Art.scene(i) + pl; return `<div class="m t${i % 5}">${Member.isVideo(x.url) ? `<video controls preload="metadata" src="${esc(x.url)}"></video>` : id && Store.mode !== 'claude' ? `<button class="pic" data-act="yt" data-id="${id}" aria-label="เล่น ${esc(x.title)}">${pic}</button>` : `<a class="pic" href="${esc(x.url)}" target="_blank" rel="noopener" aria-label="เปิด ${esc(x.title)}">${pic}</a>`}<div><strong>${esc(x.title)}</strong>${x.note ? `<p class="meta">${esc(x.note)}</p>` : ''}</div></div>`; }).join('') || '<p class="empty">ยังไม่มีวิดีโอ</p>'}</div></div>`;
    },
    chat() {
      const g = Bot.cfg(); if (!g.on) return '<div class="wrap empty"><h1>ผู้ช่วยปิดอยู่</h1><p><a href="#dictionary">ค้นคำศัพท์แทน</a></p></div>';
      return `<div class="wrap chatp"><div class="chead">${Art.dove}<div><h1>${esc(g.name)}</h1><p>ผู้ช่วยฝึกภาษามลายูถิ่น</p></div><div class="acts"><button class="btn small line" data-act="cnew">เริ่มใหม่</button></div></div><div id="clog" aria-live="polite"></div>
<form id="cf"><label class="sr" for="cq">พิมพ์คำถาม</label><textarea id="cq" rows="1" maxlength="500" placeholder="พิมพ์คำถามเรื่องภาษามลายูถิ่น">${esc(chat.draft)}</textarea><button class="btn violet" id="csend" aria-label="ส่ง">${I.send}</button></form>
<p class="meta cnote">${esc(g.name)}ตอบผิดได้ ดูป้ายใต้คำมลายูก่อนนำไปใช้ และอย่าพิมพ์ชื่อบุคคลหรือข้อมูลราชการ${Store.mode === 'gas' ? ' ข้อความจะถูกส่งไปยังผู้ให้บริการ AI' : ''}</p></div>`;
    },
    dictionary() { return `<div class="wrap band"><div class="head"><h1>ค้นคำศัพท์</h1></div><label class="field"><span>พิมพ์คำไทย หรือคำอ่านมลายูถิ่น</span><input id="dq" type="search" autocomplete="off" value="${esc(V.dq || '')}"></label><label class="switch"><input type="checkbox" id="dfav" ${V.dfav ? 'checked' : ''}>เฉพาะคำโปรด</label><div id="dres"></div></div>`; },
    installhelp() { return `<div class="wrap band"><div class="head"><h1>วิธีติดตั้งแอป</h1></div>${Store.mode === 'claude' ? '<p class="fb">หน้านี้เป็นตัวอย่างออนไลน์ การติดตั้งเป็นแอปใช้ได้เมื่อเปิดจากเว็บไซต์จริงที่นำชุดไฟล์ไปวางแล้ว</p>' : ''}${Member.installBox()}<div class="docs">${[['Android', 'เปิดด้วย Chrome แตะปุ่ม “ติดตั้งแอป” ด้านบน หรือเมนูจุดสามจุด แล้วเลือก “ติดตั้งแอป”', 't2'], ['iPhone และ iPad', 'เปิดด้วย Safari แตะ ⋯ แล้วแชร์ (รุ่นเก่าแตะปุ่มแชร์) เลื่อนลง เลือก “เพิ่มไปยังหน้าจอโฮม”', 't1'], ['คอมพิวเตอร์', 'เปิดด้วย Chrome หรือ Edge แล้วกดไอคอนติดตั้งที่ท้ายช่องที่อยู่เว็บ', 't0']].map(([h, p, t]) => `<div class="${t}" style="background:var(--tint);border-radius:18px;padding:20px"><h3>${h}</h3><p>${p}</p></div>`).join('')}</div><p style="margin-top:20px">ติดตั้งแล้วเปิดเรียนได้แม้ไม่มีอินเทอร์เน็ต ยกเว้นวิดีโอ เอกสารออนไลน์ และเสียงที่ยังไม่เคยเปิดฟัง</p></div>`; },
  };
  const doc = x => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener">${docIcon(x.type)}<div><strong>${esc(x.title)}</strong>${x.note ? `<p>${esc(x.note)}</p>` : ''}</div></a></li>`;
  const stage = (i, n, html) => `<div class="wrap"><div class="stage"><div class="prog"><button class="btn small line" data-act="quit">ออก</button><div class="bar"><i style="width:${n ? i / n * 100 : 0}%"></i></div><span class="meta">${Math.min(i + 1, n)}/${n}</span></div>${html}</div></div>`;
  const endScreen = (g, n, t, again) => (run && !run.logged && (run.logged = 1, Member.log('practice', again, { score: g, total: n })), `<div class="wrap"><div class="stage"><div class="score"><h1>${esc(t)}</h1><b>${g}/${n}</b></div><div class="acts" style="justify-content:center"><button class="btn" data-act="mode" data-id="${again}">ฝึกอีกรอบ</button><a class="btn line" href="#practice">เลือกแบบฝึกอื่น</a></div>${run?.log?.length ? `<h3 style="margin-top:30px">ข้อที่ควรทบทวน</h3><ul class="review">${run.log.map(revLi).join('')}</ul>` : ''}</div></div>`);
  const revLi = q => `<li><strong class="say">${esc(q.full || q.key)}</strong><br>${esc(q.why || q.sub || '')}</li>`;

  /* ---------- สร้างข้อคำถาม ---------- */
  const mainMl = w => w.ml.split(' / ')[0].trim();
  // ตัดคำที่ยังไม่ผ่านการตรวจ คำที่ไทยกับมลายูเหมือนกัน และแม่แบบที่มีจุดไข่ปลา
  const uniq = a => { const t = new Set(), m = new Set(); return shuffle(a).filter(w => { if (w.chk || w.ml === w.th || w.ml.includes('...')) return false; if (t.has(w.th) || m.has(mainMl(w))) return false; t.add(w.th); m.add(mainMl(w)); return true; }); };
  const toks = s => s.replace(/ ๆ/g, '\u00a0ๆ').split(' ').filter(Boolean);
  const goodLines = sc => { const s = new Set(); return shuffle(lines(sc)).filter(x => { const n = toks(x.ml).length; if (x.chk || /[/.]/.test(x.ml) || n < 3 || n > 7 || s.has(x.ml)) return false; s.add(x.ml); return true; }); };
  const mk = (o) => { const ans = o.options[0]; o.options = shuffle(o.options); o.answer = o.options.indexOf(ans); o.key = ans; return o; };
  function gen(type, sc, n) {
    if (type === 'order') return goodLines(sc).slice(0, n).map(x => { const t = toks(x.ml); let b; do b = shuffle(t.map((_, i) => i)); while (b.every((v, i) => v === i)); return { type, lesson: x.lesson, prompt: x.th, toks: t, bank: b, key: t.join(' '), full: x.ml, why: x.th }; });
    if (type === 'fill') { const all = goodLines('all'), pool = [...new Set(all.flatMap(x => toks(x.ml)))]; return goodLines(sc).slice(0, n).map(x => { const t = toks(x.ml), i = Math.random() * t.length | 0; const ds = shuffle(pool.filter(w => !t.includes(w) && w !== t[i])).slice(0, 3); return mk({ type, lesson: x.lesson, sub: x.th, gap: [t.slice(0, i).join(' '), t.slice(i + 1).join(' ')], options: [t[i], ...ds], full: x.ml, why: x.th }); }); }
    const all = uniq(words()), src = uniq(words(sc)).filter(w => type !== 'listen' || w.audio);
    return src.slice(0, n).map((w, k) => {
      const same = all.filter(x => x.set === w.set && x.th !== w.th && mainMl(x) !== mainMl(w)), rest = all.filter(x => x.set !== w.set && x.th !== w.th && mainMl(x) !== mainMl(w)), ds = [...shuffle(same).slice(0, 3), ...shuffle(rest)].slice(0, 3);
      const rev = type === 'listen' || k % 2; return mk({ type, lesson: w.lesson, wid: w.id, audio: w.audio, prompt: type === 'listen' ? 'ฟังเสียงแล้วเลือกความหมาย' : rev ? w.ml : w.th, sub: type === 'listen' ? '' : rev ? 'แปลว่าอะไร' : 'ภาษามลายูถิ่นพูดว่าอย่างไร', options: [w, ...ds].map(x => rev ? x.th : x.ml), full: w.ml, why: w.th });
    });
  }
  const bankQ = sc => shuffle((C('quiz').items || []).filter(q => sc === 'all' || q.lesson === sc)).map(q => { const a = q.options[q.answer]; return mk({ type: 'choose', lesson: q.lesson, prompt: q.q, sub: '', options: [a, ...q.options.filter((o, i) => i !== q.answer && o)], full: q.q + " ตอบ: " + a, why: q.why, bank_: true }); });
  function makeTest(sc, n) {
    const nb = Math.round(n * .25), no = Math.round(n * .25), nf = Math.round(n * .2); const b = bankQ(sc).slice(0, nb), o = gen('order', sc, no), f = gen('fill', sc, nf);
    const c = gen('choose', sc, n - b.length - o.length - f.length); return [...c, ...f, ...o, ...b];
  }
  function quizView(kind) {
    if (run?.kind !== kind) run = { kind, q: kind === 'daily' ? [...gen('choose', 'all', 4), ...gen('fill', 'all', 2), ...gen('order', 'all', 2)] : gen(kind, scope, 10), i: 0, score: 0, log: [] };
    if (!run.q.length) return `<div class="wrap empty"><p>บทนี้ยังไม่มีเนื้อหาพอสำหรับแบบฝึกนี้</p><a href="#practice">เลือกบทอื่น</a></div>`;
    return run.i < run.q.length ? stage(run.i, run.q.length, question(run.q[run.i])) : endScreen(run.score, run.q.length, 'จบรอบฝึก', kind);
  }
  function question(q) {
    const t = run.kind === 'test', d = q.done && !t;
    let h;
    if (q.type === 'order') { q.pick ||= []; h = `<p class="meta">เรียงคำให้ตรงความหมาย</p><h1 class="q">${esc(q.prompt)}</h1><div class="slots ${d ? (q.right ? 'ok' : 'no-ok') : ''}" aria-label="คำตอบของคุณ">${q.pick.map((i, k) => `<button class="tok" data-act="unpick" data-i="${k}" ${d ? 'disabled' : ''}>${esc(q.toks[i])}</button>`).join('')}</div><div class="bank">${q.bank.filter(i => !q.pick.includes(i)).map(i => `<button class="tok" data-act="pick" data-i="${i}">${esc(q.toks[i])}</button>`).join('')}</div>${d ? '' : `<div class="acts" style="margin-top:22px"><button class="btn" data-act="check" ${q.pick.length < q.toks.length ? 'disabled' : ''}>${t ? 'ข้อถัดไป' : 'ตรวจคำตอบ'}</button></div>`}`; }
    else { const p = q.type === 'fill' ? `${esc(q.gap[0])} <span class="gap">${d ? esc(q.key) : '&nbsp;'}</span> ${esc(q.gap[1])}` : esc(q.prompt);
      h = `${q.sub ? `<p class="meta">${esc(q.sub)}</p>` : ''}<h1 class="q">${p}</h1>${q.type === 'listen' ? `<p style="margin-bottom:16px"><button class="btn sea" data-act="play" data-id="${esc(q.audio)}">ฟังเสียง</button></p>` : ''}<div class="opts">${q.options.map((o, i) => `<button data-act="opt" data-i="${i}" ${d ? 'disabled' : ''} class="${d ? (i === q.answer ? 'ok' : i === q.sel ? 'no-ok' : '') : ''}">${esc(o)}</button>`).join('')}</div>`; }
    return h + (d ? `<div class="fb" role="status"><strong>${q.right ? 'ถูกต้อง' : 'ยังไม่ถูก'}</strong><br><span class="say">${esc(q.full)}</span><br>${esc(q.why || '')}</div><button class="btn" data-act="next">${run.i + 1 < run.q.length ? 'ข้อถัดไป' : 'ดูผล'}</button>` : '');
  }
  function answer(right, sel) {
    const q = run.q[run.i]; q.done = true; q.right = right; q.sel = sel; if (right) run.score++; else run.log.push(q); if (q.wid) grade(q.wid, right); else saveP();
    if (run.kind === 'test') { run.i++; if (run.i >= run.q.length) finishTest(); } draw();
  }
  async function finishTest() {
    const s = site(), tot = run.q.length, parts = {}; run.q.forEach(q => { const k = q.type === 'order' ? 'เรียงประโยค' : q.type === 'fill' ? 'เติมคำ' : q.bank_ ? 'มารยาทและการใช้' : 'คำศัพท์'; parts[k] ||= [0, 0]; parts[k][1]++; if (q.right) parts[k][0]++; });
    Member.log('test', run.scope, { score: run.score, total: tot, pct: Math.round(run.score / tot * 100), pass: run.score / tot * 100 >= s.pass_ });
    const r = { id: uidNew(), name: P.me.name, unit: P.me.unit, scope: run.scope, score: run.score, total: tot, pass: run.score / tot * 100 >= s.pass_, parts, at: Date.now(), sec: Math.round((Date.now() - run.t0) / 1000) };
    run.r = r; run.sent = 'กำลังส่งผล…'; P.scores = [r, ...P.scores].slice(0, 30); saveP();
    const x = await Store.submit(r).catch(() => 'device'); run && (run.sent = { sent: 'ส่งผลให้ผู้ดูแลแล้ว', queued: 'ออฟไลน์อยู่ ระบบจะส่งผลให้เองเมื่อกลับมาออนไลน์', device: 'ผลนี้เก็บไว้ในเครื่องนี้' }[x]); if (route()[0] === 'test') draw();
  }
  function testResult() {
    const r = run.r; return `<div class="wrap"><div class="stage"><div class="score ${r.pass ? '' : 'fail'}"><h1>${r.pass ? 'ผ่านเกณฑ์' : 'ยังไม่ผ่านเกณฑ์'}</h1><b>${Math.round(r.score / r.total * 100)}%</b><p>${r.score} จาก ${r.total} ข้อ</p><p class="meta">${esc(run.sent)}</p></div>
${Object.entries(r.parts).map(([k, [a, b]]) => `<div style="margin-bottom:12px"><div style="display:flex;justify-content:space-between"><span>${esc(k)}</span><span>${a}/${b}</span></div><div class="bar"><i style="width:${a / b * 100}%"></i></div></div>`).join('')}
<div class="acts" style="margin:24px 0;justify-content:center"><button class="btn" data-act="retest">ทำแบบทดสอบใหม่</button><a class="btn line" href="#practice">ไปฝึกเพิ่ม</a></div>${run.log.length ? `<h3>ข้อที่ควรทบทวน</h3><ul class="review">${run.log.map(revLi).join('')}</ul>` : ''}</div></div>`;
  }

  /* ---------- คุยกับผู้ช่วย AI ---------- */
  function clog(bottom = true) {
    const el = $('#clog'); if (!el) return; const g = Bot.cfg();
    el.innerHTML = `<div class="msg bot">${Art.dove}<div class="bb2"><p>${esc(g.greet || 'ถามเรื่องภาษามลายูถิ่นได้เลย')}</p>${chat.log.length ? '' : `<div class="asks">${ASKS.map(q => `<button data-act="ask" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div><label class="field" style="margin:14px 0 0"><span>หรือซ้อมสนทนา</span><select id="cdlg"><option value="">เลือกสถานการณ์</option>${lessons().map(l => `<optgroup label="${esc(l.title)}">${l.dialogs.map(d => `<option value="${esc(d.id)}">${esc(d.title)}</option>`).join('')}</optgroup>`).join('')}</select></label>`}</div></div>` +
      chat.log.map(m => m.role === 'user' ? `<div class="msg you"><div class="bb2"><p>${esc(m.show || m.text)}</p></div></div>` : `<div class="msg bot">${Art.dove}<div class="bb2">${m.text ? Bot.html(m.text) : m.err ? '' : '<p class="think">กำลังคิด…</p>'}${m.err ? `<p class="cerr">${esc(m.err)}</p>` : ''}${m.plain ? '<p class="meta">คำตอบนี้มาจากการค้นคำในบทเรียน ไม่ได้ใช้ AI</p>' : ''}</div></div>`).join('');
    const b = $('#csend'); b.innerHTML = chat.busy ? I.stop : I.send; b.setAttribute('aria-label', chat.busy ? 'หยุดตอบ' : 'ส่ง'); if (bottom) scrollTo(0, document.body.scrollHeight);
  }
  async function say(text, show) {
    text = text.trim(); if (!text || chat.busy) return; const c = chat, prev = c.log.filter(m => m.role === 'user').at(-1)?.text; c.log.push({ role: 'user', text, show }); const a = { role: 'assistant', text: '' }; c.log.push(a); c.busy = true; c.draft = ''; const my = ctl = new AbortController(); clog();
    const near = () => innerHeight + scrollY > document.body.scrollHeight - 160;
    try {
      let turns = c.log.slice(0, -1).filter((m, i, l) => m.text && !m.plain && !m.err && !(m.role === 'user' && l[i + 1] && (l[i + 1].err || l[i + 1].plain))).slice(-9).map(m => ({ role: m.role, content: m.text })); while (turns[0]?.role !== 'user') turns.shift();
      const r = await Store.ask({ turns, ctx: Bot.context(text, prev, c.dlg), signal: my.signal, onText: t => { if (chat !== c) return; a.text = t; clog(near()); } });
      if (r == null) { a.text = Bot.offline(text, show && c.dlg); a.plain = true; } else a.text = r;
    } catch (e) { a.err = e.message; if (e.part != null) a.text = e.part; }
    c.busy = false; if (chat === c && active) clog();
  }
  /* ---------- เส้นทางและการวาดหน้า ---------- */
  const RUNS = ['cards', 'match', 'order', 'fill', 'listen', 'choose', 'daily'];
  function route() { const h = location.hash.slice(1) || 'home'; if (h.startsWith('lesson-')) return ['lesson', h.slice(7)]; if (h.startsWith('dialog-')) return ['dialog', h.slice(7)]; if (h === 'install-help') return ['installhelp']; if (h.startsWith('form-')) return ['form', h.slice(5)]; return typeof V[h] === 'function' && !['lesson', 'dialog', 'installhelp', 'form'].includes(h) ? [h] : ['nf']; }
  function draw() {
    const [v, a] = route(), h = v + (a || ''), fresh = h !== last, f = document.activeElement?.closest?.('#view [data-act]')?.dataset; if (fresh && last && RUNS.includes(run?.kind) && run.kind !== v) run = null; if (fresh) $('#show').close();
    if (fresh) Member.view(v, a);
    $('#view').innerHTML = v === 'nf' ? nf() : V[v](a); const s = site(); $('#foot').textContent = [s.title, s.org].filter(Boolean).join(' '); $('#partners').innerHTML = Member.partners(); Member.gate();
    const nav = { lesson: 'lessons', dialog: 'lessons', forms: 'activities', form: 'activities' }[v] || (RUNS.includes(v) ? 'practice' : v); $$('.main a').forEach(x => x.getAttribute('href') === '#' + nav ? x.setAttribute('aria-current', 'page') : x.removeAttribute('aria-current'));
    if (v === 'dictionary') dict(); if (v === 'chat' && Bot.cfg().on) clog(chat.log.length > 0); const bot = Bot.cfg(); $$('.botlink').forEach(x => { x.hidden = !bot.on || (x.id === 'fab' && (v === 'chat' || !!run && (RUNS.includes(v) || v === 'test'))); x.querySelector('span').textContent = 'ถาม' + bot.name; });
    if (fresh) { if (last) { scrollTo({ top: 0, behavior: 'instant' }); $('#view').focus({ preventScroll: true }); const m = $('#view'); m.classList.remove('enter'); void m.offsetWidth; m.classList.add('enter'); } last = h; }
    else if (f) ($(`#view [data-act="${f.act}"]${f.i ? `[data-i="${f.i}"]` : ''}${f.id ? `[data-id="${f.id}"]` : ''}:not(:disabled)`) || $('#view [data-act="next"], #view [data-act="check"]:not(:disabled), #view .bank button, #view .opts button:not(:disabled)'))?.focus({ preventScroll: true });
  }
  const still = () => { const y = scrollY; draw(); scrollTo(0, y); };
  function dict() {
    const q = (V.dq || '').trim().toLowerCase(); let r = words().filter(w => (!q || (w.th + ' ' + w.ml + ' ' + (w.note || '')).toLowerCase().includes(q)) && (!V.dfav || P.fav.includes(w.id)));
    const ln = q ? lines().filter(x => (x.th + ' ' + x.ml).toLowerCase().includes(q)).slice(0, 30) : [];
    $('#dres').innerHTML = r.length + ln.length ? `<p class="meta">พบ ${r.length} คำ${ln.length ? ' และ ' + ln.length + ' ประโยค' : ''}</p><ul class="words">${r.map(wordLi).join('')}</ul>${ln.length ? `<h2 style="margin:28px 0 8px">ในบทสนทนา</h2><ul class="words">${ln.map(x => `<li><div class="t"><div class="ml">${esc(x.ml)}</div><div class="th">${esc(x.th)}</div><small>${esc(x.dialog)}</small></div></li>`).join('')}</ul>` : ''}` : `<p class="empty">${V.dfav && !q ? 'ยังไม่มีคำโปรด แตะรูปดาวข้างคำศัพท์เพื่อเก็บไว้ที่นี่' : 'ไม่พบคำนี้ ลองพิมพ์ให้สั้นลง'}</p>`;
  }
  const go = h => { if (location.hash === '#' + h) draw(); else location.hash = h; };

  const A = {
    ask(d) { go('chat'); setTimeout(() => say(d.q)); }, cnew() { ctl?.abort(); chat = { log: [], dlg: null, draft: '', busy: false }; draw(); }, cplay(d) { ctl?.abort(); chat = { log: [], dlg: d.id, draft: '', busy: false }; const x = Bot.dialog(d.id); go('chat'); setTimeout(() => say(`ซ้อมสนทนาเรื่อง “${x.title}” ฉันเป็น${x.a} คุณเป็น${x.b} เริ่มเลย`, `ซ้อมสนทนา: ${x.title}`)); },
    showml(d) { const g = $('#show'); g.className = 'show t4'; g.innerHTML = `<div class="in"><div class="ml">${esc(d.ml)}</div><div class="th">${esc(d.th)}</div><div class="acts"><button class="btn white" data-act="hide-show" autofocus>ปิด</button></div></div>`; g.showModal(); },
    play: d => play(d.id), fav(d, el) { const on = P.fav.includes(d.id); P.fav = on ? P.fav.filter(x => x !== d.id) : [...P.fav, d.id]; saveP(); el.classList.toggle('on', !on); el.setAttribute('aria-pressed', !on); toast(on ? 'นำออกจากคำโปรดแล้ว' : 'เก็บเป็นคำโปรดแล้ว'); },
    pane(d) { pane[d.id] = d.i; still(); }, tab(d) { tab[d.id] = +d.i; still(); }, scope(d) { scope = d.id; run = null; still(); }, qset(d) { qset = d.id; still(); },
    show(d) { const w = words().find(x => x.id === d.id); if (!w) return; const g = $('#show'); g.className = 'show ' + d.t; g.innerHTML = `<div class="in"><div class="ml">${esc(w.ml)}</div><div class="th">${esc(w.th)}</div><div class="acts">${w.audio ? `<button class="btn gold" data-act="play" data-id="${esc(w.audio)}">${I.play}ฟังเสียง</button>` : ''}<button class="btn white" data-act="hide-show" autofocus>ปิด</button></div></div>`; g.showModal(); }, 'hide-show'() { $('#show').close(); },
    mode(d) { run = null; if (d.id === 'talk') { const p = lessons().filter(l => scope === 'all' || l.id === scope).flatMap(l => l.dialogs), n = p.find(x => !P.done[x.id]) || shuffle(p)[0]; if (!n) return toast('บทนี้ยังไม่มีบทสนทนา'); talk = { id: n.id, role: 'A', open: new Set(), rec: {} }; return go('dialog-' + n.id); } go(d.id); },
    role(d) { talk.role = d.id; talk.open = new Set(); still(); }, reveal(d) { talk.open.add(+d.i); still(); },
    done(d) { Member.log('practice', 'dialog:' + d.id); P.done[d.id] = Date.now(); saveP(); toast('บันทึกแล้วว่าฝึกบทนี้จบ'); const l = lessons().find(x => x.dialogs.some(y => y.id === d.id)); pane[l.id] = 'd'; go('lesson-' + l.id); },
    rec(d, el) { const i = +d.i; if (Core.recording) return stopRec(); const t = talk; record(b => { t.rec[i] && URL.revokeObjectURL(t.rec[i]); t.rec[i] = URL.createObjectURL(b); if (active && route()[0] === 'dialog') still(); }, () => { el.innerHTML = I.stop; el.setAttribute('aria-label', 'หยุดอัด'); toast('กำลังอัดเสียง แตะอีกครั้งเพื่อหยุด'); }); },
    playrec(d) { player.src = talk.rec[+d.i]; player.play(); },
    flip() { run.flip = !run.flip; draw(); }, card(d) { grade(run.q[run.i].id, !!d.ok); if (d.ok) run.good++; run.i++; run.flip = false; draw(); },
    pair(d) { if (run.bad) return; const s = run.sel; if (!s || s.side === d.side) { run.sel = { side: d.side, id: d.id }; return draw(); } if (s.id === d.id) { run.ok.push(d.id); grade(d.id, true); run.sel = null; draw(); } else { run.miss++; run.bad = [s.side + s.id, d.side + d.id]; run.sel = null; draw(); const r = run; setTimeout(() => { r.bad = null; if (run === r && active) draw(); }, 650); } },
    pick(d) { run.q[run.i].pick.push(+d.i); draw(); }, unpick(d) { run.q[run.i].pick.splice(+d.i, 1); draw(); },
    check() { const q = run.q[run.i]; answer(q.pick.map(i => q.toks[i]).join(' ') === q.key); }, opt(d) { const q = run.q[run.i]; answer(q.options[+d.i] === q.key, +d.i); }, next() { run.i++; draw(); scrollTo(0, 0); },
    quit() { const t = run?.kind === 'test'; run = null; go(t ? 'test' : 'practice'); }, retest() { run = null; draw(); scrollTo(0, 0); },
    big() { const b = !document.documentElement.classList.contains('big'); document.documentElement.classList.toggle('big', b); LS.set('big', b); toast(b ? 'ขยายตัวอักษรแล้ว' : 'กลับเป็นขนาดปกติ'); },
    yt(d, el) { const f = document.createElement('iframe'); f.src = 'https://www.youtube-nocookie.com/embed/' + d.id + '?autoplay=1'; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.title = el.getAttribute('aria-label'); el.replaceWith(f); },
  };
  let wired = false;
  function wire() {
    if (wired) return; wired = true; Object.assign(V, Member.pages); Object.assign(A, Member.acts); Member.onDraw(() => active && still()); Member.visit(); P = { ...blankP(), ...LS.get('progress', {}) };
    const on = (t, f) => document.addEventListener(t, e => active && f(e));
    on('click', e => { const el = e.target.closest('[data-act]'); if (el) return A[el.dataset.act]?.(el.dataset, el, e); e.target.closest('.hide-th .words li')?.classList.toggle('show'); });
    on('keydown', e => { if (e.target.id === 'cq' && e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); $('#cf').requestSubmit(); } });
    on('input', e => { if (e.target.id === 'cq') chat.draft = e.target.value; if (e.target.id === 'dq') { V.dq = e.target.value; dict(); } });
    on('change', e => { if (e.target.id === 'cdlg' && e.target.value) return A.cplay({ id: e.target.value }); if (e.target.id === 'hide') { hideTh = e.target.checked; $('#wl').classList.toggle('hide-th', hideTh); } if (e.target.id === 'dfav') { V.dfav = e.target.checked; dict(); } });
    on('submit', e => { e.preventDefault(); if (e.target.id === 'cf') { if (chat.busy) return ctl?.abort(); const t = $('#cq').value; $('#cq').value = ''; return say(t); } if (e.target.id === 'hf') { V.dq = $('#hq').value; V.dfav = false; return go('dictionary'); } if (e.target.id !== 'tf') return; P.me = { name: $('#tname').value.trim(), unit: $('#tunit').value }; if (!P.me.name) return toast('กรอกชื่อก่อนเริ่มสอบ'); const sc = $('#tscope').value; saveP(); run = { kind: 'test', scope: sc, q: makeTest(sc, site().quizN), i: 0, score: 0, log: [], t0: Date.now() }; draw(); scrollTo(0, 0); });
    if (Store.mode === 'claude') return;
    const net = () => { $('#net').hidden = navigator.onLine; if (navigator.onLine) Store.flush(); }; addEventListener('online', net); addEventListener('offline', net); net();
    addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('#install').hidden = false; }); addEventListener('appinstalled', () => { $('#install').hidden = true; toast('ติดตั้งแอปแล้ว'); });
    $('#install').onclick = async () => { installEvt?.prompt(); await installEvt?.userChoice; installEvt = null; $('#install').hidden = true; };
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  return {
    show() { wire(); active = true; $('#site').hidden = false; document.documentElement.classList.toggle('big', LS.get('big', false)); $('#css-site').disabled = false; document.title = site().title; last = ''; draw(); }, hide() { active = false; $('#show').close(); $('#site').hidden = true; $('#css-site').disabled = true; },
    route() { stopRec(); draw(); }, snap: () => ({ run, chat: chat.busy ? undefined : chat }), restore(d) { if (d?.run) run = d.run; if (d?.chat) chat = structuredClone(d.chat); },
    onContent() { const [v] = route(); if (!(v === 'chat' && chat.log.length) && !RUNS.includes(v) && !(v === 'test' && run) && !document.activeElement?.matches('input,textarea,select')) still(); },
    async onReady() { const r = await Store.pullProgress(); if (r && r.at > P.at) { P = { ...blankP(), ...structuredClone(r) }; LS.set('progress', P); if (active && route()[0] === 'home') still(); } }, makeTest,
  };
})();
