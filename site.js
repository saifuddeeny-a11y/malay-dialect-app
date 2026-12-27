// หน้าเว็บไซต์สำหรับผู้เรียน (ไม่มีส่วนผู้ดูแลอยู่ในหน้านี้)
const Site = (() => {
  const { C, site, lessons, quickSets, usable, mark, say2, brand, toast, play, record, stopRec, canRecord, player } = Core;
  // ขอบเขต 'open' = เฉพาะบทที่เปิดให้เรียนแล้ว ใช้กับแบบฝึกที่เลือก “ทุกบท”
  const openIds = () => new Set(lessons().filter(l => Lock.isOpen(l)).map(l => l.id)), only = f => { const o = openIds(); return f().filter(w => o.has(w.lesson)); };
  const words = sc => sc === 'open' ? only(Core.words) : Core.words(sc), lines = sc => sc === 'open' ? only(Core.lines) : Core.lines(sc), inScope = (l, sc) => sc === 'open' ? !!l.id && Lock.isOpen(l) : Core.inScope(l, sc);
  let P = null, run = null, talk = null, tab = {}, pane = {}, hideTh = false, scope = 'open', qset = null, installEvt = null, pushT, dictT, active = false, last = '', html = '', trail = [], upd = false;
  let chat = { log: [], dlg: null, draft: '', busy: false }, ctl = null;
  const tone = l => 't' + (((+l.order || 1) - 1) % 5 + 5) % 5, idx = l => ((+l.order || 1) - 1) % 5;
  const S = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const IC = { voice: I.mic, cards: S('<rect x="8" y="3" width="13" height="15" rx="2.5"/><path d="M5 7.500 3 19l11 2"/>'), order: S('<path d="M3 6h7M14 6h7M3 12h12M19 12h2M3 18h5M12 18h9"/>'), talk: S('<path d="M4 4h12v8H9l-4 3.500V12H4zM19 8.500h1.500V17H19v3l-4-3h-4"/>'), fill: S('<path d="M3 18h5M16 18h5"/><rect x="9" y="6" width="6" height="12" rx="1.500"/>'), match: S('<circle cx="5" cy="6" r="2.500"/><circle cx="19" cy="6" r="2.500"/><circle cx="5" cy="18" r="2.500"/><circle cx="19" cy="18" r="2.500"/><path d="M7 8l10 8M7 16l10-8"/>'), choose: S('<path d="m3 6 2 2 3.500-4M12 6h9M3 17l2 2 3.500-4M12 17h9"/>'), listen: S('<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11"/>') };

  /* ---------- ความก้าวหน้า ---------- */
  const blankP = () => ({ srs: {}, done: {}, fav: [], days: [], scores: [], me: { name: '', unit: '' }, at: 0 });
  const GAP = [0, 1, 3, 7, 14, 30];
  function saveP() { P.at = Date.now(); const t = dayKey(); if (!P.days.includes(t)) P.days = [...P.days, t].slice(-400); LS.set('progress', P); clearTimeout(pushT); pushT = setTimeout(() => Store.pushProgress(P), 1500); }
  function grade(id, good) { const s = P.srs[id] || { b: 0, t: 0 }; const b = good ? Math.min(5, s.b + 1) : 0; P.srs[id] = { b, t: Date.now() + GAP[b] * 864e5 }; saveP(); }
  const due = sc => words(sc).filter(w => P.srs[w.id] && P.srs[w.id].t <= Date.now());
  const known = (sc) => words(sc).filter(w => P.srs[w.id]?.b >= 2);
  function pct(l) { const w = l.sets.flatMap(s => s.words), k = w.filter(x => P.srs[x.id]?.b >= 1).length, d = l.dialogs.filter(x => P.done[x.id]).length, n = w.length + l.dialogs.length * 5; return n ? Math.round((k + d * 5) / n * 100) : 0; }
  function streak() { let n = 0, d = new Date(); if (!P.days.includes(dayKey(d))) d.setDate(d.getDate() - 1); while (P.days.includes(dayKey(d))) { n++; d.setDate(d.getDate() - 1); } return n; }


  /* ---------- ชิ้นส่วนหน้า ---------- */
  const sndName = w => Core.isSyn(Core.audioOf(w)) ? '🤖 ฟังเสียงสังเคราะห์' : 'ฟังเสียงเจ้าของภาษา';
  const wordLi = w => `<li><div class="t"><div class="ml">${w.e ? `<span class="em" aria-hidden="true">${w.e}</span> ` : ''}${say2(w.ml)}${mark(w)}</div><div class="th">${esc(w.th)}</div>${w.note ? `<small>${esc(w.note)}</small>` : ''}</div>${Core.playBtn(w, 'ฟังเสียง ' + w.ml)}${btn('fav', 'star', 'เก็บเป็นคำโปรด', `data-id="${esc(w.id)}" aria-pressed="${P.fav.includes(w.id)}"`, P.fav.includes(w.id) ? 'on' : '')}</li>`;
  const tile = (w, t) => `<li class="${t}"><button class="qt" data-act="show" data-id="${esc(w.id)}" data-t="${t}"><span class="th">${esc(w.th)}</span><span class="ml">${say2(w.ml)}${mark(w)}</span></button></li>`;
  const no = l => l.code ? (/^\d/.test(l.code) ? 'หน่วยที่ ' + l.code : l.code) : 'บทที่ ' + l.order;
  const lessonLi = l => { const p = pct(l), k = Lock.state(l); if (!k.open) return UI.li('🔒', esc((/^\d/.test(l.code || '') ? l.code + ' ' : '') + l.title), esc(l.sub), '<span class="pill">ล็อก</span>', `class="li tap lk" href="#lesson-${esc(l.id)}"`, 'a'); const b = Lock.need(l.id) ? Lock.best(l.id) : -1; return UI.li(l.icon || '📖', esc((/^\d/.test(l.code || '') ? l.code + ' ' : '') + l.title), esc(l.sub) + UI.pbar(p), b >= Lock.cfg().pct ? '<span class="pill ok">สอบผ่าน</span>' : p >= 100 ? '<span class="pill ok">ครบ</span>' : p ? p + '%' : '<span class="go" aria-hidden="true">›</span>', `href="#lesson-${esc(l.id)}"`, 'a'); };
  const listOf = a => `<div class="list">${a.join('')}</div>`;
  const markNote = '<p class="meta mknote"><span class="mk">◆</span><span class="mk">○</span> คือคำที่คู่มือระบุว่ารอเจ้าของภาษายืนยันเสียงหรือการใช้</p>';
  const modes = sc => { const lw = words(sc).filter(w => Core.audioOf(w) && usable(w)), au = lw.length >= 4, nat = lw.every(w => w.audio); return `<div class="modes">${[...(Voice.can() ? [['voice', 'สนทนาด้วยเสียง', 'แอปพูด คุณพูดตอบ แล้วรู้ผลทันที', 2]] : []), ['talk', 'บทบาทสมมติ', 'สวมบทบาท พูดก่อน แล้วดูเฉลย', 0], ['order', 'เรียงประโยค', 'แตะคำให้เรียงเป็นประโยค', 1], ['cards', 'บัตรคำ', 'คำที่จำไม่ได้จะกลับมาบ่อยขึ้น', 2], ['fill', 'เติมคำ', 'เลือกคำที่หายไปจากประโยค', 3], ['match', 'จับคู่คำ', 'จับคู่คำแปลกับคำมลายูถิ่น', 4], ['choose', 'เลือกคำแปล', 'รู้ผลทันทีทุกข้อ', 0], ...(au ? [['listen', 'ฟังแล้วเลือก', nat ? 'ฟังเสียงเจ้าของภาษา' : 'ข้อที่มี 🤖 คือเสียงสังเคราะห์', 3]] : [])].map(([k, t, d, c]) => `<button class="mode" data-act="mode" data-id="${k}"><i>${IC[k]}</i><span><h3>${t}</h3><p>${d}</p></span></button>`).join('')}</div>`; };
  const sched = () => C('schedule').items.map(s => `<details><summary>ครั้งที่ ${esc(s.n)} ${esc(s.title)} <span class="meta">${esc(s.date)}</span></summary><dl class="sched">${s.rows.map(r => `<dt>${esc(r.time)}</dt><dd>${esc(r.what)}</dd>`).join('')}</dl></details>`).join('') || '<p class="empty">ยังไม่มีกำหนดการ</p>';
  const locked = l => { const k = Lock.state(l), cur = Lock.units(Lock.current().n).find(x => Lock.isOpen(x) && Lock.best(x.id) < Lock.cfg().pct); return `<div class="narrow"><div class="card lockbox"><div class="big1" aria-hidden="true">🔒</div><h1>${esc(k.prev ? Lock.name(l) : 'รอบที่ ' + l.book + ' ยังไม่เปิด')}</h1><p>${esc(k.why)}</p><div class="acts center">${k.prev ? `<button class="btn" data-act="unittest" data-id="${esc(k.prev.id)}">สอบหน่วยที่ ${esc(k.prev.code)}</button><a class="btn line" href="#lesson-${esc(k.prev.id)}">ไปทบทวนก่อน</a>` : cur ? `<a class="btn" href="#lesson-${esc(cur.id)}">ไป${esc(Lock.name(cur))}</a>` : '<a class="btn" href="#lessons">ดูบทเรียนทั้งหมด</a>'}</div><p class="meta">ระหว่างนี้ใช้ <a href="#quick">ประโยคใช้ด่วน</a> และ <a href="#dictionary">ค้นคำศัพท์</a> ได้ทุกบท</p></div></div>`; };
  // กล่องสอบท้ายหน่วยใต้บทเรียน
  function endTest(l) {
    const p = Lock.need(l.id); if (p == null) return ''; const b = Lock.best(l.id), n = Lock.next(l), ok = b >= p, r = Lock.round(l.book);
    return `<div class="card endt"><div class="between"><b class="ct">${ok ? '✅ สอบท้ายหน่วยผ่านแล้ว' : '🏁 สอบท้ายหน่วย'}</b>${b >= 0 ? `<span class="pill ${ok ? 'ok' : 'warn'}">สูงสุด ${b}%</span>` : ''}</div><p class="meta">${ok ? '' : `${site().quizN} ข้อ ต้องได้ ${p}% สอบซ้ำได้ `}${r.byStaff ? `หน่วยงานของคุณผ่านรอบที่ ${r.n} แล้ว` : `รอบที่ ${r.n} ผ่านแล้ว ${r.got} จาก ${r.total} หน่วย`}</p><div class="acts">${ok && n && Lock.isOpen(n) ? `<a class="btn" href="#lesson-${esc(n.id)}">ไป${esc(Lock.name(n))}</a>` : ''}<button class="btn ${ok ? 'line' : ''}" data-act="unittest" data-id="${esc(l.id)}">${b >= 0 ? 'สอบอีกครั้ง' : 'เริ่มสอบ'}</button></div></div>`;
  }
  const nf = () => '<div class="wrap empty"><h1>ไม่พบหน้านี้</h1><p><a href="#home">กลับหน้าแรก</a></p></div>';

  const ASKS = ['คุณชื่ออะไร', 'บ้านคุณอยู่ไกลไหม', 'ขอดูบัตรประชาชน', 'ทักทายผู้สูงอายุอย่างไรให้สุภาพ'];
  const PRAC = [['practice', 'แบบฝึก'], ['test', 'แบบทดสอบ'], ['exam', 'แบบวัด 100 คะแนน']];
  const V = {
    home() {
      scope = 'open'; Train.pull(); const s = site(), ls = lessons().filter(l => Lock.isOpen(l)), T = Train.mine(), lon = Lock.cfg().on, rd = Lock.current(), wait = lon && Lock.ROUNDS.map(r => Lock.round(r.n)).find(r => r.ready && r.n > 1), next = (lon && Lock.units(rd.n).find(l => Lock.isOpen(l) && Lock.best(l.id) < Lock.cfg().pct)) || ls.find(l => !Lock.isTool(l) && pct(l) < 100) || ls[0], g = Bot.cfg(), me = Member.get();
      const h = new Date().getHours(), hi = h < 11 ? 'สวัสดีตอนเช้า' : h < 16 ? 'สวัสดีตอนบ่าย' : 'สวัสดีตอนเย็น', p = T.goalAll ? Math.round(T.units.reduce((n, u) => n + Math.min(u.min, Train.goal()), 0) / T.goalAll * 100) : 0;
      const ex = T.exam.post.wr != null ? ['หลังเรียน', T.exam.post] : T.exam.pre.wr != null ? ['ก่อนเรียน', T.exam.pre] : null, sv = surveys(T, true);
      return `${s.notice ? `<div class="msgbox">${esc(s.notice)}</div>` : ''}
${safeUrl(s.hero) ? `<img src="${esc(s.hero)}" alt="" class="ownpic">` : ''}<div class="brandrow">${brand()}</div>${UI.hero(`${hi}${me ? ' ' + esc(me.name) : ''}`, T.min.toLocaleString(), 'นาทีฝึกสะสม', T.mentor ? `ฝึกกับพี่เลี้ยง ${T.mentor.toLocaleString()} นาที` : esc(s.tagline), lon ? [rd.done ? `เรียนจบรอบที่ ${rd.n} แล้ว` : `รอบที่ ${rd.n} ผ่านแล้ว ${rd.got} จาก ${rd.total} หน่วย`, rd.done ? 100 : Math.round(rd.got / (rd.total || 1) * 100)] : [`เป้าหมายหน่วยละ ${Train.goal()} นาที`, p])}${wait ? `<div class="msgbox">🎉 ${esc(wait.why)}</div>` : ''}
${g.on ? `<form id="trf" class="card trf"><div class="between"><label for="trq" class="ct">💬 แปลไทยเป็นมลายูถิ่น</label><a href="#chat">คุยกับ${esc(g.name)}</a></div><div class="trow"><input id="trq" maxlength="300" autocomplete="off" enterkeyhint="send" placeholder="เช่น คุณชื่ออะไร"><button class="btn">แปล</button></div></form>` : ''}${Voice.can() ? `<div class="list">${UI.li('🎙️', 'สนทนาโต้ตอบด้วยเสียง', 'แอปพูด คุณพูดตอบเป็นมลายูถิ่น', '<span class="go" aria-hidden="true">›</span>', 'href="#voice"', 'a')}</div>` : ''}
${next ? `<a class="card nextc" href="#lesson-${esc(next.id)}"><span class="ic">${next.icon || '📖'}</span><span class="grow"><small>${P.days.length ? 'เรียนต่อ' : 'เริ่มที่นี่'}</small><b>${/^\d/.test(next.code || '') ? esc(no(next)) + ' ' : ''}${esc(next.title)}</b>${UI.pbar(pct(next))}</span><span class="btn small">${P.days.length ? 'เรียนต่อ' : 'เริ่มเรียน'}</span></a>` : ''}
${Plan.nextCard() ? `<div class="list">${Plan.nextCard()}</div>` : ''}${Media.strip()}
${UI.tiles([['คำที่จำได้', known('all').length, 'คำ', `จาก ${words().length} คำ`], ['ฝึกต่อเนื่อง', streak(), 'วัน', T.stamps ? `ผ่านแล้ว ${T.stamps} หน่วย` : ''], ['ภารกิจ', T.missions, '/' + T.missionsAll, 'ทำจริงในพื้นที่'], ['แบบวัด 100 คะแนน', ex ? (ex[1].total ?? ex[1].wr) : '–', ex ? '/' + (ex[1].total == null ? 60 : 100) : '', ex ? ex[0] + (ex[1].total == null ? ' รอคะแนนพูด' : '') : 'ยังไม่ได้ทำ']])}
<div class="acts4">${[['⚡', 'ใช้ด่วน', '#quick'], ['🎯', 'ฝึกและสอบ', '#practice'], ['🔎', 'ค้นคำศัพท์', '#dictionary'], ['📅', 'กิจกรรมและสื่อ', '#activities']].map(([e, t, u]) => `<a href="${u}"><span>${e}</span>${t}</a>`).join('')}</div>
${sv ? `<h2 class="sec">แบบประเมินตนเอง</h2>${sv}` : ''}
<div class="secrow"><h2 class="sec">บันทึกฝึกล่าสุด</h2><button class="btn small" data-act="logadd">＋ บันทึก</button></div>${T.logs.length ? listOf(T.logs.slice(0, 5).map(e => UI.li(...Train.logRow(e)))) : '<div class="card empty">ยังไม่มีบันทึก ฝึกเสร็จแล้วกด “บันทึก” เพื่อสะสมนาที</div>'}`;
    },
    lessons() {
      scope = 'open'; Train.pull(); const on = Lock.cfg().on, ls = lessons(), cur = Lock.current().n, tool = ls.filter(Lock.isTool), ot = ls.filter(l => !Lock.ROUNDS.some(r => r.n === l.book));
      const part = R => { const r = Lock.round(R.n), a = ls.filter(l => l.book === R.n && !Lock.isTool(l)); if (!a.length) return ''; const tag = !on ? '' : r.done ? '<span class="pill ok">ผ่านแล้ว</span>' : r.open ? `<span class="pill warn">ผ่าน ${r.got}/${r.total} หน่วย</span>` : '<span class="pill">🔒 ยังไม่เปิด</span>'; return `<div class="secrow rd"><h2 class="sec">${R.name} ${esc(R.t)}</h2>${tag}</div>${on && !r.open ? `<p class="meta">${esc(r.why)}</p>` : ''}${listOf(a.map(lessonLi))}`; };
      return `${on ? `<div class="msgbox">เรียนทีละรอบ สอบท้ายหน่วยให้ได้ ${Lock.cfg().pct}% ครบทุกหน่วย แล้วผู้ดูแลจะเปิดรอบถัดไป</div>` : ''}${(on ? [...Lock.ROUNDS].sort((a, b) => (b.n === cur) - (a.n === cur) || a.n - b.n) : Lock.ROUNDS).map(part).join('')}${tool.length ? `<h2 class="sec">ใช้ได้ทุกรอบ</h2>${listOf(tool.map(lessonLi))}` : ''}${ot.length ? `<h2 class="sec">บทเรียนเพิ่มเติม</h2>${listOf(ot.map(lessonLi))}` : ''}${C('schedule').items.length ? `${Plan.table() ? `<h2 class="sec">กำหนดการอบรม</h2>${Plan.table()}` : ''}<h2 class="sec">${Plan.get() ? 'กำหนดการรุ่นที่ผ่านมา' : 'กำหนดการอบรม'}</h2>${sched()}` : ''}`;
    },
    log() {
      Train.pull(); const T = Train.mine(), f = V.logf || 'all', L = T.logs.filter(e => f === 'all' || (e.meta?.acct || 'self') === f);
      return `${UI.hero('นาทีฝึกสะสม', T.min.toLocaleString(), 'นาที', `📖 เรียนด้วยตนเอง ${(T.min - T.mentor).toLocaleString()} · 🧑‍🏫 กับพี่เลี้ยง ${T.mentor.toLocaleString()}`)}
<div class="acts block2"><button class="btn" data-act="logadd">＋ บันทึกการฝึก</button><button class="btn gold" data-act="logadd" data-id="mentor">🧑‍🏫 ฝึกกับพี่เลี้ยง</button></div>
<h2 class="sec">เป้าหมายรายหน่วย</h2><div class="card">${T.units.map(u => { const p = Math.round(u.min / Train.goal() * 100); return `<div class="goal"><div class="gt"><a href="#lesson-${esc(u.l.id)}">${esc(u.l.code + ' ' + u.l.title)}</a><span>${u.min}/${Train.goal()} นาที${u.min >= Train.goal() ? ' ✓' : ''}</span></div>${UI.pbar(p)}</div>`; }).join('')}<p class="meta" style="margin-top:10px">คู่มือกำหนดให้พบพี่เลี้ยงอย่างน้อยหน่วยละ 1 ชั่วโมง พี่เลี้ยงแก้ครั้งละหนึ่งจุด แล้วให้พูดซ้ำทันที</p></div>
<h2 class="sec">รายการ</h2><div class="seg">${[['all', 'ทั้งหมด'], ['self', '📖 ด้วยตนเอง'], ['mentor', '🧑‍🏫 พี่เลี้ยง']].map(([k, t]) => `<button data-act="logf" data-id="${k}" aria-pressed="${f === k}">${t}</button>`).join('')}</div>${L.length ? listOf(L.slice(0, 200).map(e => UI.li(...Train.logRow(e), `data-act="logview" data-id="${esc(e.meta?.k || '')}"`, 'button'))) : '<div class="card empty">ยังไม่มีรายการ</div>'}`;
    },
    clinic() {
      Train.pull(); const T = Train.mine(), c = T.clinic, tot = c.all.reduce((n, x) => n + x.n, 0), dn = c.all.reduce((n, x) => n + Math.min(x.done, x.n), 0), weak = words().filter(w => P.srs[w.id]?.b === 0).length, rate = V.rate || 2;
      let acc = 0; const plan = c.open.map((x, i) => { acc += x.left; const d = new Date(Date.now() + Math.ceil(acc / rate) * 864e5); return `<tr><td>${i + 1}. ${esc(x.t)}</td><td>${x.left}</td><td>${esc(UI.day(d))}</td></tr>`; }).join('');
      const card = x => { const p = Math.round(Math.min(1, x.done / x.n) * 100), k = Train.KIND[x.kind] || Train.KIND.speak; return `<div class="card"><div class="between"><b class="ct">${k[0]} ${esc(x.t)}</b>${x.ok ? '<span class="pill ok">ผ่านแล้ว</span>' : `<span class="pill warn">เหลือ ${x.left} รอบ</span>`}</div><p class="meta">${k[1]}${x.how ? ' · ' + esc(x.how) : ''}</p>${UI.pbar(p)}<div class="gt2"><span>ฝึกแล้ว ${x.done}/${x.n} รอบ</span><span>${p}%</span></div>${x.notes.map(n => `<div class="advice">${n.by === 'staff' ? '👩‍🏫 คำแนะนำ' : '📝 บันทึก'} ${esc(UI.day(n.at))}: ${esc(n.t)}</div>`).join('')}${x.ok ? '' : `<div class="acts"><button class="btn small" data-act="cpay" data-id="${esc(x.id)}">＋ ฝึกแล้ว 1 รอบ</button><button class="btn small line" data-act="cclose" data-id="${esc(x.id)}">ทำได้แล้ว</button></div>`}</div>`; };
      return `${UI.hero('รอบฝึกที่เหลือ', c.left, 'รอบ', c.open.length ? `${c.open.length} จุดที่กำลังแก้` : 'ไม่มีจุดค้างอยู่', tot ? ['ความคืบหน้า', Math.round(dn / tot * 100)] : null)}
${UI.tiles([['กำลังแก้', c.open.length, 'จุด', ''], ['ผ่านแล้ว', c.done.length, 'จุด', ''], ['ฝึกแล้ว', dn, 'รอบ', ''], ['คำที่ยังจำไม่ได้', weak, 'คำ', 'จากบัตรคำ']])}
<div class="acts block2"><button class="btn" data-act="cadd">＋ เพิ่มจุดที่ต้องแก้</button><button class="btn line" data-act="mode" data-id="cards">🃏 ทบทวนบัตรคำ</button></div>
${c.open.length ? `<h2 class="sec">กำลังแก้</h2>${c.open.map(card).join('')}<h2 class="sec">แผนฝึก</h2><div class="card"><div class="between"><span>ถ้าฝึกวันละ</span><div class="seg mini">${[1, 2, 3, 5].map(n => `<button data-act="crate" data-i="${n}" aria-pressed="${rate === n}">${n} รอบ</button>`).join('')}</div></div><div class="tbl"><table class="tb"><thead><tr><th>แก้จุดที่ใกล้เสร็จก่อน</th><th>เหลือ</th><th>เสร็จประมาณ</th></tr></thead><tbody>${plan}</tbody></table></div></div>` : '<div class="card empty">พี่เลี้ยงแก้ให้จุดไหน เพิ่มไว้ที่นี่ แล้วนับรอบฝึกจนกว่าจะผ่าน</div>'}
${c.done.length ? `<h2 class="sec">ผ่านแล้ว</h2>${c.done.map(card).join('')}` : ''}`;
    },
    exam() {
      if (run?.kind === 'exam') return run.i < run.q.length ? stage(run.i, run.q.length, question(run.q[run.i])) : examResult();
      Train.pull(); const T = Train.mine(), box = k => { const x = T.exam[k]; return UI.li({ pre: '📝', post: '🏁', practice: '🎯' }[k], 'แบบวัด' + Train.STAGE[k], x.wr == null ? 'ยังไม่ได้ทำ' : `ข้อเขียน ${x.wr}/60 · พูด ${x.sp == null ? 'รอกรรมการให้คะแนน' : x.sp + '/40'}${x.total == null ? '' : ` · รวม ${x.total}/100`}`, x.total != null ? `<span class="pill ${x.pass ? 'ok' : 'bad'}">${x.pass ? 'ผ่าน' : 'ยังไม่ผ่าน'}</span>` : '') + (k === 'pre' && x.wr != null || k === 'post' && x.pass ? '' : `<div class="liact"><button class="btn small ${k === 'practice' ? 'line' : ''}" data-act="examgo" data-id="${k}">${x.wr == null ? 'เริ่มทำ' : 'ทำอีกครั้ง'}</button></div>`); };
      return `${SubTabs('exam', PRAC)}<div class="card"><h2>แบบวัด 100 คะแนน เล่ม 2</h2><div class="tbl"><table class="tb"><thead><tr><th>ตอน</th><th>คะแนน</th></tr></thead><tbody><tr><td>1. คำศัพท์และการเรียงประโยค (15 ข้อ)</td><td>30</td></tr><tr><td>2. ภาษาจากภาพ (15 ข้อ)</td><td>30</td></tr><tr><td>3. พูดในสถานการณ์จำลอง 2 เรื่อง (กรรมการให้คะแนน)</td><td>40</td></tr></tbody></table></div><p class="meta">ผ่านเมื่อคะแนนรวมไม่น้อยกว่าร้อยละ 70 และคะแนนพูดไม่น้อยกว่าร้อยละ 60</p></div>${listOf([box('pre'), box('post'), box('practice')])}
<details class="card"><summary>เกณฑ์ให้คะแนนภาคพูด</summary><div class="tbl"><table class="tb wraptb"><thead><tr><th>ด้าน</th><th>4 ดี</th><th>3 พอใช้</th><th>2 ควรปรับปรุง</th><th>1 ต้องฝึกเพิ่ม</th></tr></thead><tbody>${Train.CRIT.map(([t, a]) => `<tr><td>${t}</td>${a.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
    },
    lesson(id) {
      const l = lessons().find(x => x.id === id); if (!l) return nf(); Train.pull(); if (!Lock.isOpen(l)) return locked(l); scope = id;
      const U = Train.mine(), un = U.units.find(u => u.l.id === id), info = !!(l.guide?.length || l.cards?.length || l.story || l.pics?.length || l.see?.length);
      const panes = [(l.sets.length || !l.use) && ['w', 'คำศัพท์'], l.dialogs.length && ['d', 'สนทนา'], info && ['s', 'เนื้อหา'], ['p', 'ฝึก'], l.self?.length && ['m', l.missions ? 'ภารกิจ' : 'เช็กตัวเอง']].filter(Boolean), p = panes.some(x => x[0] === pane[id]) ? pane[id] : panes[0][0];
      const t = Math.min(tab[id] || 0, l.sets.length - 1), set = l.sets[t], any = [...l.sets.flatMap(s => s.words), ...l.dialogs.flatMap(d => d.lines)].some(w => w.chk && w.mark);
      const body = {
        w: () => set ? `<div class="chips" role="group" aria-label="หมวดคำศัพท์">${l.sets.map((s, i) => `<button data-act="tab" data-id="${esc(id)}" data-i="${i}" aria-pressed="${i === t}">${esc(s.title)}</button>`).join('')}</div><label class="switch"><input type="checkbox" id="hide" ${hideTh ? 'checked' : ''}>ซ่อนคำแปล แล้วแตะเพื่อเปิดทีละคำ</label><div id="wl" class="${hideTh ? 'hide-th' : ''}"><ul class="words">${set.words.map(wordLi).join('')}</ul></div>` : '<div class="card empty">ยังไม่มีคำศัพท์ในบทนี้</div>',
        d: () => listOf(l.dialogs.map(d => UI.li(P.done[d.id] ? '✅' : '💬', esc(d.title), P.done[d.id] ? 'ฝึกแล้ว' : `${esc(d.a)} กับ${esc(d.b)} ${d.lines.length} ประโยค`, '<span class="go" aria-hidden="true">›</span>', `href="#dialog-${esc(d.id)}"`, 'a'))),
        s: () => `${l.see || l.use ? `<h2 class="sec">ทบทวนเนื้อหาจาก</h2>${listOf(lessons().filter(x => (l.see || l.use).includes(x.id)).map(lessonLi))}` : ''}${l.pics?.length ? `<div class="card"><h2>ก่อนเริ่ม นึกภาพแล้วตอบ</h2><ol>${l.pics.map(x => `<li>${esc(x)}</li>`).join('')}</ol></div>` : ''}${(l.guide || []).map(guide).join('')}${l.cards?.length ? `<h2 class="sec">บัตรสถานการณ์</h2>${l.cards.map(role).join('')}` : ''}${l.free ? rounds(l) : ''}${l.story ? `<div class="card"><h2>เรื่องเล่าสั้น: ${esc(l.story.title)}</h2><p class="meta">อ่านตามทีละบรรทัด แล้วปิดคำแปลและเล่าซ้ำด้วยคำของตนเอง</p>${l.story.note ? `<p class="meta">${esc(l.story.note)}</p>` : ''}<ol class="story">${l.story.lines.map(x => `<li><div class="ml">${say2(x.ml)}${mark(x)}</div><details><summary>คำแปล</summary>${esc(x.th)}</details></li>`).join('')}</ol></div>` : ''}`,
        p: () => modes(id),
        m: () => mission(l, un, U),
      }[p]();
      return `<div class="hero lhero"><div class="k">${esc(no(l))}</div><div class="v2">${esc(l.title)}</div><p class="n">${esc(l.lead || l.sub)}</p>${un ? `<div class="goal"><div class="gt"><span>ฝึกแล้ว ${un.min}/${Train.goal()} นาที · ภารกิจ ${un.m}/${l.missions.length}</span><span>${un.pass ? 'ผ่านหน่วย ✓' : ''}</span></div><div class="bar"><i style="width:${Math.min(100, un.min / Train.goal() * 100)}%"></i></div></div>` : ''}</div>
${l.goals?.length ? `<details class="card"><summary>เรียนจบแล้วทำอะไรได้</summary><ul>${l.goals.map(g => `<li>${esc(g)}</li>`).join('')}</ul></details>` : ''}
<div class="seg" role="group" aria-label="ส่วนของบทเรียน">${panes.map(([k, n]) => `<button data-act="pane" data-id="${esc(id)}" data-i="${k}" aria-pressed="${p === k}">${n}</button>`).join('')}</div>${any && 'wds'.includes(p) ? markNote : ''}${body}${endTest(l)}${Media.forLesson(id)}`;
    },
    dialog(id) {
      const l = lessons().find(x => x.dialogs.some(d => d.id === id)); if (!l) return nf(); if (!Lock.isOpen(l)) return locked(l);
      const d = l.dialogs.find(x => x.id === id); if (talk?.id !== id) talk = { id, role: '', open: new Set(), rec: {}, th: true };
      const r = talk.role;
      return `<div>
<div class="chips" role="group" aria-label="วิธีฝึก"><button data-act="role" data-id="" aria-pressed="${!r}">อ่านทั้งบท</button><button data-act="role" data-id="A" aria-pressed="${r === 'A'}">ฉันเป็น${esc(d.a)}</button><button data-act="role" data-id="B" aria-pressed="${r === 'B'}">ฉันเป็น${esc(d.b)}</button></div>
<p class="meta">${r ? 'พูดบทของคุณออกเสียงก่อน แล้วแตะเพื่อดูเฉลย' + (canRecord() ? ' อัดเสียงตัวเองฟังเทียบได้ เสียงนี้ไม่ถูกส่งออกจากเครื่อง' : '') : 'อ่านตามให้คล่อง แล้วเลือกบทบาทเพื่อฝึกพูดโดยไม่ดูบท'}</p>
${d.lines.some(x => x.chk && x.mark) ? markNote : ''}<ol class="chat">${d.lines.map((x, i) => { const mine = r === x.r, shut = mine && !talk.open.has(i); return `<li class="${x.r === 'A' ? 'me' : ''}"><div class="who">${esc(x.who || (x.r === 'A' ? d.a : d.b))}${mine ? ' (คุณ)' : ''}</div>${shut ? `<div class="th">${esc(x.th)}</div><button class="cover" data-act="reveal" data-i="${i}">ดูคำมลายู</button>` : `<div class="row"><div class="ml">${say2(x.ml)}${mark(x)}</div>${Core.playBtn(x)}</div><div class="th">${esc(x.th)}</div>`}${mine && canRecord() ? `<div class="row">${btn('rec', 'mic', 'อัดเสียงของฉัน', `data-i="${i}"`)}${talk.rec[i] ? btn('playrec', 'play', 'ฟังเสียงของฉัน', `data-i="${i}"`) : ''}</div>` : ''}</li>`; }).join('')}</ol>${d.note ? `<div class="advice">${esc(d.note)}</div>` : ''}
<div class="acts center">${Voice.can() ? `<a class="btn" href="#voice-${esc(id)}">🎙️ โต้ตอบด้วยเสียง</a>` : ''}<button class="btn ${Voice.can() ? 'line' : ''}" data-act="done" data-id="${esc(id)}">${P.done[id] ? 'ฝึกอีกครั้งแล้ว' : 'ฝึกจบแล้ว'}</button>${Bot.cfg().on ? `<button class="btn gold" data-act="cplay" data-id="${esc(id)}">ซ้อมกับ${esc(Bot.cfg().name)}</button>` : ''}</div></div>`;
    },
    quick() {
      const q = quickSets(); if (!q.length) return '<div class="wrap empty"><h1>ใช้ด่วน</h1><p>ยังไม่มีประโยคใช้ด่วน</p></div>';
      const s = q.find(x => x.id === qset) || q[0], t = tone(s.lesson);
      return `<div class="quick"><p class="meta" style="margin-bottom:10px">แตะประโยคเพื่อขยายเต็มจอ ใช้ได้แม้ไม่มีเน็ต</p><div class="chips" role="group" aria-label="หมวดประโยค">${q.map(x => `<button class="${tone(x.lesson)}" data-act="qset" data-id="${esc(x.id)}" aria-pressed="${x.id === s.id}">${esc(x.title.replace('บัตรฉุกเฉิน: ', '🚨 '))}</button>`).join('')}</div>${s.words.some(w => w.chk) ? markNote : ''}<ul class="qts">${s.words.map(w => tile(w, t)).join('')}</ul></div>`;
    },
    practice() { return `<div class="wrap band">${SubTabs('practice', PRAC)}${UI.tiles([['จำได้แล้ว', known('all').length, 'คำ'], ['ต่อเนื่อง', streak(), 'วัน'], ['บทสนทนา', Object.keys(P.done).length, 'บท'], ['ถึงเวลาทบทวน', due('all').length, 'คำ']])}<a class="btn block" href="#daily" style="margin-bottom:14px">⏱️ รอบสั้น 8 ข้อ</a><div class="chips" role="group" aria-label="เลือกเนื้อหา"><button data-act="scope" data-id="open" aria-pressed="${scope === 'open'}">ทุกบทที่เปิดแล้ว</button>${lessons().filter(l => Lock.isOpen(l)).map(l => `<button class="${tone(l)}" data-act="scope" data-id="${esc(l.id)}" aria-pressed="${scope === l.id}">${esc(l.title)}</button>`).join('')}</div>${modes(scope)}</div>`; },
    cards() {
      if (run?.kind !== 'cards') { const dw = due(scope), nw = words(scope).filter(w => !P.srs[w.id]); const q = [...shuffle(dw), ...nw].slice(0, 15); run = { kind: 'cards', q: q.length ? q : shuffle(words(scope)).slice(0, 15), i: 0, flip: false, good: 0 }; }
      const w = run.q[run.i];
      if (!w) return endScreen(run.good, run.q.length, 'คำที่จำได้', 'cards');
      return stage(run.i, run.q.length, `<button class="fcard" data-act="flip">${run.flip ? `<span class="ml">${say2(w.ml)}</span><span class="th">${esc(w.th)}</span>${w.note ? `<small>${esc(w.note)}</small>` : ''}` : `<span class="ml" style="font-size:clamp(25px,6vw,35px)">${esc(w.th)}</span><small>พูดเป็นภาษามลายูถิ่น แล้วแตะเพื่อดูเฉลย</small>`}</button>
${run.flip ? `${Core.audioOf(w) ? `<div class="acts" style="justify-content:center;margin-top:10px"><button class="btn small line" data-act="play" data-id="${esc(Core.audioOf(w))}">${sndName(w)}</button></div>` : ''}<div class="two"><button class="btn line" data-act="card" data-ok="">ยังจำไม่ได้</button><button class="btn sea" data-act="card" data-ok="1">จำได้</button></div>` : ''}`);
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
      return `<div class="wrap band">${SubTabs('test', PRAC)}<div class="head"><h2>แบบทดสอบ</h2><p>${s.quizN} ข้อ ผ่านที่ร้อยละ ${s.pass_}</p></div><div class="grid2"><form id="tf"><label class="field"><span>ชื่อ–สกุล</span><input id="tname" required maxlength="80" autocomplete="name" value="${esc(P.me.name)}"></label>
<label class="field"><span>หน่วยงาน</span><select id="tunit" required><option value="">เลือกหน่วยงาน</option>${s.units.map(u => `<option ${u === P.me.unit ? 'selected' : ''}>${esc(u)}</option>`).join('')}</select></label>
<label class="field"><span>เนื้อหาที่ต้องการสอบ</span><select id="tscope"><option value="all">ทุกบท</option><option value="b2">เล่ม 2 ทั้งเล่ม</option>${lessons().filter(l => Lock.isOpen(l)).map(l => `<option value="${esc(l.id)}">${esc(l.title)}</option>`).join('')}</select></label>
<button class="btn">เริ่มทำแบบทดสอบ</button><p class="meta" style="margin-top:12px">${Store.mode === 'local' ? 'ผลสอบเก็บไว้ในเครื่องนี้' : 'ชื่อ หน่วยงาน และคะแนนจะส่งให้ผู้ดูแลหลักสูตร'}</p></form>
<div><h2 class="h2">ข้อสอบวัดอะไรบ้าง</h2><p>คำศัพท์สองทาง เติมคำในประโยค เรียงคำเป็นประโยค และมารยาทกับวัฒนธรรมในชุมชน ข้อสอบสุ่มใหม่ทุกครั้ง</p>${best.length ? `<h3 style="margin-top:22px">ผลล่าสุดของคุณ</h3><ul class="review">${best.map(b => `<li><strong>${Math.round(b.score / b.total * 100)}%</strong> (${b.score}/${b.total}) ${b.pass ? 'ผ่าน' : 'ยังไม่ผ่าน'}<br><span class="meta">${esc(fmtDate(b.at))}</span></li>`).join('')}</ul>` : ''}</div></div></div>`;
    },
    library(one) {
      if (one === 'admin') V.lbook = 0;
      const m = Media.list(), kit = Media.kit(), hit = m.find(x => x.id === one), kh = kit.find(x => x.id === one && Media.driveId(x.url)), bk = kh?.book ?? (hit || !kit.length ? 0 : V.lbook ?? Lock.current().n), B = kit.filter(x => x.book === bk), part = (t, a) => a.length ? `<h2 class="sec">${t}</h2>${Media.kitList(a)}` : '', rest = m.filter(x => x !== hit);
      return `<div class="wrap band">${SubTabs('library', ACT_TABS)}${kh ? Media.player(kh) : ''}${hit ? Media.grid([hit]) : ''}<div class="chips" role="group" aria-label="เลือกชุดสื่อ">${[1, 2, 3].filter(n => kit.some(x => x.book === n)).map(n => [n, 'เล่ม ' + n]).concat(m.length ? [[0, 'จากผู้ดูแล']] : []).map(([n, t]) => `<button data-act="lbook" data-id="${n}" aria-pressed="${n === bk}">${t}</button>`).join('')}</div>${bk ? part('คู่มือ สไลด์ และการ์ด', B.filter(x => x.type !== 'video')) + part('วิดีโอ 16 ตอน', B.filter(x => x.type === 'video')) : rest.length ? Media.grid(rest) : hit ? '' : '<div class="card empty">ยังไม่มีสื่อ</div>'}</div>`;
    },
    schedule: () => Plan.get() ? Plan.page() : sched(), guide: () => Guide.page(), mywords: () => Guide.words(),
    chat() {
      const g = Bot.cfg(); if (!g.on) return '<div class="wrap empty"><h1>ผู้ช่วยปิดอยู่</h1><p><a href="#dictionary">ค้นคำศัพท์แทน</a></p></div>';
      return `<div class="wrap chatp"><div class="chead">${Art.dove}<div><h1>${esc(g.name)}</h1><p>แปลไทยเป็นมลายูถิ่น ตามเอกสารอบรม</p></div><div class="acts"><button class="btn small line" data-act="cnew">เริ่มใหม่</button></div></div><div id="clog" aria-live="polite"></div>
<form id="cf"><label class="sr" for="cq">พิมพ์คำหรือประโยคภาษาไทย</label><textarea id="cq" rows="1" maxlength="500" placeholder="พิมพ์คำหรือประโยคภาษาไทย">${esc(chat.draft)}</textarea>${Voice.can() && Store.hasAI() ? `<button type="button" class="btn line" id="cmic" data-act="cmic" aria-label="ถามด้วยเสียง">${I.mic}</button>` : ''}<button class="btn " id="csend" aria-label="ส่ง">${I.send}</button></form>
<p class="meta cnote">${esc(g.name)}ตอบผิดได้ ดูป้ายใต้คำมลายูก่อนนำไปใช้ คำที่ยังไม่มีเสียงเจ้าของภาษาจะอ่านด้วยเสียงสังเคราะห์ ซึ่งสำเนียงไม่ตรงทั้งหมด และอย่าพิมพ์ชื่อบุคคลหรือข้อมูลราชการ${Store.hasAI() ? ' ข้อความจะถูกส่งไปยังผู้ให้บริการ AI' : ''}</p></div>`;
    },
    dictionary() { return `<div class="wrap band"><div class="head"><h1>ค้นคำศัพท์</h1></div><label class="field"><span>พิมพ์คำไทย หรือคำอ่านมลายูถิ่น</span><input id="dq" type="search" autocomplete="off" value="${esc(V.dq || '')}"></label><label class="switch"><input type="checkbox" id="dfav" ${V.dfav ? 'checked' : ''}>เฉพาะคำโปรด</label><div id="dres"></div></div>`; },
    installhelp() { return `<div class="wrap band">${Store.mode === 'claude' ? '<p class="fb">หน้านี้เป็นตัวอย่างออนไลน์ การติดตั้งเป็นแอปใช้ได้เมื่อเปิดจากเว็บไซต์จริงที่นำชุดไฟล์ไปวางแล้ว</p>' : ''}${Member.installBox()}<div class="docs">${[['Android', 'เปิดด้วย Chrome แตะปุ่ม “ติดตั้งแอป” ด้านบน หรือเมนูจุดสามจุด แล้วเลือก “ติดตั้งแอป”', 't2'], ['iPhone และ iPad', 'เปิดด้วย Safari แตะ ⋯ แล้วแชร์ (รุ่นเก่าแตะปุ่มแชร์) เลื่อนลง เลือก “เพิ่มไปยังหน้าจอโฮม”', 't1'], ['คอมพิวเตอร์', 'เปิดด้วย Chrome หรือ Edge แล้วกดไอคอนติดตั้งที่ท้ายช่องที่อยู่เว็บ', 't0']].map(([h, p, t]) => `<div><h3>${h}</h3><p>${p}</p></div>`).join('')}</div><p style="margin-top:20px">ติดตั้งแล้วเปิดเรียนได้แม้ไม่มีอินเทอร์เน็ต ยกเว้นวิดีโอ เอกสารออนไลน์ และเสียงที่ยังไม่เคยเปิดฟัง</p></div>`; },
  };
  const guide = g => `<div class="card"><h2>${esc(g.t)}</h2>${(g.p || []).map(x => `<p>${esc(x)}</p>`).join('')}${g.rows ? `<div class="tbl"><table class="tb wraptb">${g.head ? `<thead><tr>${g.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>` : ''}<tbody>${g.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}${g.ol ? `<ol>${g.ol.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}</div>`;
  // พูดเองโดยไม่มีบท ฝึกสามรอบตามคู่มือ
  const ROUNDS = [['มองบทได้', 'จับคู่ อ่านออกเสียงและสลับบทบาท'], ['เห็นแค่คำหลัก', 'ปิดบท ใช้คำหลักด้านล่างช่วยจำ'], ['ไม่มีบท', 'เปลี่ยนคู่ ปิดหน้าจอ แล้วพูดจนจบ']];
  const rounds = l => `<div class="card"><h2>พูดเองโดยไม่มีบท</h2><p>${esc(l.free)}</p>${l.keys?.length ? `<ul class="keys">${l.keys.map(w => `<li><b class="ml">${say2(w.ml)}${mark(w)}</b><span>${esc(w.th)}</span></li>`).join('')}</ul>` : ''}</div>${listOf(ROUNDS.map(([t, d], i) => { const id = `r:${l.id}:${i}`, on = !!P.done[id]; return UI.li(on ? '✅' : i + 1, `รอบที่ ${i + 1} ${t}`, d, on ? '<span class="pill ok">ทำได้แล้ว</span>' : '<span class="pill">แตะเมื่อทำได้</span>', `data-act="round" data-id="${esc(id)}" aria-pressed="${on}"`, 'button'); }))}`;
  const role = c => `<div class="card"><h2>${esc(c.t)}</h2><p><b>บทบาท</b> ${esc(c.who)}</p><p><b>เป้าหมาย</b> ${esc(c.goal)}</p>${c.secret ? `<details><summary>ข้อมูลของผู้รับบทชาวบ้าน (อย่าให้เจ้าหน้าที่เห็น)</summary>${esc(c.secret)}</details>` : ''}</div>`;
  const SELF = [['2', 'ทำได้เอง'], ['1', 'มีคนช่วย'], ['0', 'ฝึกเพิ่ม']];
  // ภารกิจ 4 สัปดาห์ และตรวจตัวเองท้ายหน่วย
  function mission(l, un, T) {
    const sv = T.self[l.id] || [];
    return `${l.missions ? `<h2 class="sec">ภารกิจ 4 สัปดาห์</h2><p class="meta" style="margin-bottom:10px">ทำสัปดาห์ละหนึ่งอย่าง ไม่ใช้ภารกิจฝึกภาษาเพื่อสืบถามข้อมูลบุคคลหรือคดี</p>${listOf(l.missions.map((m, i) => { const on = T.mis.has(l.id + ':' + i); return UI.li(on ? '✅' : i + 1, esc(m), 'สัปดาห์ที่ ' + (i + 1), on ? '<span class="pill ok">ทำแล้ว</span>' : '<span class="pill">แตะเมื่อเสร็จ</span>', `data-act="mis" data-id="${esc(l.id + ':' + i)}" aria-pressed="${on}"`, 'button'); }))}` : ''}
<h2 class="sec">ตรวจตัวเอง</h2><form class="card" id="selff" data-id="${esc(l.id)}">${l.self.map((q, i) => `<fieldset class="q"><legend>${esc(q)}</legend><div class="ch3">${SELF.map(([v, t]) => `<label><input type="radio" name="s${i}" value="${v}" required ${String(sv[i] ?? '') === v ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>`).join('')}<button class="btn">บันทึกผลตรวจ</button></form>
${l.summary ? `<div class="card"><h2>สรุปท้ายหน่วย</h2><ul>${l.summary.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}${un ? `<div class="card stamp ${un.pass ? 'on' : ''}"><b>${un.pass ? '🏅 ผ่านหน่วยที่ ' + esc(l.code) : 'ผ่านหน่วยนี้เมื่อครบ 3 ข้อ'}</b><ul><li>${un.min >= Train.goal() ? '✓' : '○'} ฝึกครบ ${Train.goal()} นาที (ตอนนี้ ${un.min})</li><li>${un.m === l.missions.length ? '✓' : '○'} ทำภารกิจครบ ${l.missions.length} อย่าง (ตอนนี้ ${un.m})</li><li>${sv.length && !sv.includes(0) ? '✓' : '○'} ตรวจตัวเองครบ และไม่มีข้อที่ต้องฝึกเพิ่ม</li></ul><button class="btn small" data-act="logadd" data-u="${esc(l.id)}">＋ บันทึกการฝึก</button></div>` : ''}`;
  }
  function surveys(T, todo) {
    const f = (C('forms')?.items || []).filter(x => x.open && (!todo || !T.forms.includes(x.id))); if (!f.length || !Member.get()) return '';
    return listOf(f.map(x => { const a = T.forms.includes(x.id); return UI.li(x.id === 'b2post' ? '🏁' : '📝', esc(x.title), a ? 'แตะเพื่อแก้คำตอบ' : x.questions.length + ' ข้อ', a ? '<span class="pill ok">ตอบแล้ว</span>' : '<span class="pill warn">ยังไม่ตอบ</span>', `href="#form-${esc(x.id)}"`, 'a'); }));
  }
  const stage = (i, n, html) => `<div class="wrap"><div class="stage"><div class="prog"><button class="btn small line" data-act="quit">ออก</button><div class="bar"><i style="width:${n ? i / n * 100 : 0}%"></i></div><span class="meta">${Math.min(i + 1, n)}/${n}</span></div>${html}</div></div>`;
  const endScreen = (g, n, t, again) => (run && !run.logged && (run.logged = 1, Member.log('practice', again, { score: g, total: n })), `<div class="wrap"><div class="stage"><div class="score"><h1>${esc(t)}</h1><b>${g}/${n}</b></div><div class="acts" style="justify-content:center"><button class="btn" data-act="mode" data-id="${again}">ฝึกอีกรอบ</button><a class="btn line" href="#practice">เลือกแบบฝึกอื่น</a></div>${run?.log?.length ? `<h3 style="margin-top:30px">ข้อที่ควรทบทวน</h3><ul class="review">${run.log.map(revLi).join('')}</ul>` : ''}</div></div>`);
  const revLi = q => `<li>${q.pic ? q.pic + ' ' : ''}<strong class="say">${esc(q.full || q.key)}</strong><br>${esc(q.why || q.sub || '')}</li>`;

  /* ---------- สร้างข้อคำถาม ---------- */
  const mainMl = w => w.ml.split(' / ')[0].trim();
  // ตัดคำที่ยังไม่ผ่านการตรวจ คำที่ไทยกับมลายูเหมือนกัน และแม่แบบที่มีจุดไข่ปลา
  const uniq = a => { const t = new Set(), m = new Set(); return shuffle(a).filter(w => { if (!usable(w) || w.ml === w.th || w.ml.includes('...')) return false; if (t.has(w.th) || m.has(mainMl(w))) return false; t.add(w.th); m.add(mainMl(w)); return true; }); };
  const toks = s => s.replace(/ ๆ/g, '\u00a0ๆ').split(' ').filter(Boolean);
  const goodLines = sc => { const s = new Set(); return shuffle(lines(sc)).filter(x => { const n = toks(x.ml).length; if (!usable(x) || /[/.!]/.test(x.ml) || n < 3 || n > 7 || s.has(x.ml)) return false; s.add(x.ml); return true; }); };
  const mix = t => { let b; do b = shuffle(t.map((_, i) => i)); while (t.length > 1 && b.every((v, i) => v === i)); return b; };
  const mk = (o) => { const ans = o.options[0]; o.options = shuffle(o.options); o.answer = o.options.indexOf(ans); o.key = ans; return o; };
  const unitQ = (k, sc) => shuffle(lessons().filter(l => inScope(l, sc)).flatMap(l => (l[k] || []).map(x => ({ ...x, lesson: l.id }))));
  function gen(type, sc, n) {
    // โจทย์จากคู่มือก่อน แล้วเติมด้วยโจทย์ที่สุ่มจากบทสนทนา
    if (type === 'order') { const own = unitQ('orders', sc).slice(0, Math.ceil(n * .7)).map(x => ({ type, lesson: x.lesson, prompt: x.th, toks: x.toks, alt: x.alt, bank: mix(x.toks), key: x.toks.join(' '), full: x.toks.join(' '), why: x.th })), seen = new Set(own.map(q => q.key)); return [...own, ...gen('order0', sc, n).filter(q => !seen.has(q.key))].slice(0, n); }
    if (type === 'fill') { const own = unitQ('fills', sc).slice(0, Math.ceil(n * .5)).map(x => mk({ type, lesson: x.lesson, sub: x.th, gap: [x.a, x.b], options: [x.key, ...x.options.filter(o => o !== x.key)], full: [x.a, x.key, x.b].filter(Boolean).join(' '), why: x.th })), seen = new Set(own.map(q => q.full)); return [...own, ...gen('fill0', sc, n).filter(q => !seen.has(q.full))].slice(0, n); }
    if (type === 'pic') { const all = uniq(words('b2').filter(w => w.e)); return all.slice(0, n).map(w => mk({ type, lesson: w.lesson, wid: w.id, pic: w.e, prompt: '', sub: 'ภาพนี้ภาษามลายูถิ่นเรียกว่าอะไร', options: [w, ...shuffle(all.filter(x => x !== w && x.e !== w.e)).slice(0, 3)].map(x => x.ml), full: w.ml, why: w.th })); }
    if (type === 'order0') return goodLines(sc).slice(0, n).map(x => { const t = toks(x.ml); return { type: 'order', lesson: x.lesson, prompt: x.th, toks: t, bank: mix(t), key: t.join(' '), full: x.ml, why: x.th }; });
    if (type === 'fill0') { const all = goodLines('all'), pool = [...new Set(all.flatMap(x => toks(x.ml)))]; return goodLines(sc).slice(0, n).map(x => { const t = toks(x.ml), i = Math.random() * t.length | 0; const ds = shuffle(pool.filter(w => !t.includes(w) && w !== t[i])).slice(0, 3); return mk({ type: 'fill', lesson: x.lesson, sub: x.th, gap: [t.slice(0, i).join(' '), t.slice(i + 1).join(' ')], options: [t[i], ...ds], full: x.ml, why: x.th }); }); }
    const all = uniq(words()), src = uniq(words(sc)).filter(w => type !== 'listen' || Core.audioOf(w));
    return src.slice(0, n).map((w, k) => {
      const same = all.filter(x => x.set === w.set && x.th !== w.th && mainMl(x) !== mainMl(w)), rest = all.filter(x => x.set !== w.set && x.th !== w.th && mainMl(x) !== mainMl(w)), ds = [...shuffle(same).slice(0, 3), ...shuffle(rest)].slice(0, 3);
      const rev = type === 'listen' || k % 2; return mk({ type, lesson: w.lesson, wid: w.id, audio: Core.audioOf(w), prompt: type === 'listen' ? 'ฟังเสียงแล้วเลือกความหมาย' : rev ? w.ml : w.th, sub: type === 'listen' ? '' : rev ? 'แปลว่าอะไร' : 'ภาษามลายูถิ่นพูดว่าอย่างไร', options: [w, ...ds].map(x => rev ? x.th : x.ml), full: w.ml, why: w.th });
    });
  }
  const bankQ = sc => shuffle((C('quiz').items || []).filter(q => inScope(lessons().find(l => l.id === q.lesson) || {}, sc))).map(q => { const a = q.options[q.answer]; return mk({ type: 'choose', lesson: q.lesson, prompt: q.q, sub: '', options: [a, ...q.options.filter((o, i) => i !== q.answer && o)], full: q.q + " ตอบ: " + a, why: q.why, bank_: true }); });
  function makeTest(sc, n) {
    const nb = Math.round(n * .25), no = Math.round(n * .25), nf = Math.round(n * .2); const b = bankQ(sc).slice(0, nb), o = gen('order', sc, no), f = gen('fill', sc, nf);
    const c = gen('choose', sc, n - b.length - o.length - f.length); return [...c, ...f, ...o, ...b];
  }
  const newTest = sc => ({ kind: 'test', scope: sc, q: makeTest(sc, site().quizN), i: 0, score: 0, log: [], t0: Date.now() });
  function makeExam(st) { return { kind: 'exam', stage: st, q: [...gen('choose', 'b2', 8), ...gen('order', 'b2', 7), ...gen('pic', 'b2', 15)], i: 0, score: 0, log: [], t0: Date.now() }; }
  async function finishExam() {
    const p = [0, 0]; run.q.forEach((q, i) => { if (q.right) p[i < 15 ? 0 : 1] += 2; }); const sc = p[0] + p[1], me = Member.get(), meta = { stage: run.stage, score: sc, total: 60, pct: Math.round(sc / 60 * 100), pass: sc >= 42, p1: p[0], p2: p[1] };
    run.p = p; run.sent = me ? 'บันทึกคะแนนแล้ว' : 'ผลนี้เก็บไว้ในเครื่องนี้'; Member.log('test', Train.EXAM, meta); Member.flush(); Train.addTest(Train.EXAM, meta);
    if (me) Store.submit({ id: uidNew(), name: me.name, unit: me.unit, scope: Train.EXAM + '-' + run.stage, score: sc, total: 60, pass: meta.pass, parts: { 'คำศัพท์และเรียงประโยค': [p[0], 30], 'ภาษาจากภาพ': [p[1], 30] }, at: Date.now(), sec: Math.round((Date.now() - run.t0) / 1000) }).catch(() => {});
  }
  const examResult = () => `<div class="stage">${UI.hero('แบบวัด' + Train.STAGE[run.stage], run.p[0] + run.p[1], '/ 60', esc(run.sent))}${UI.tiles([['คำศัพท์และเรียงประโยค', run.p[0], '/30'], ['ภาษาจากภาพ', run.p[1], '/30'], ['พูด', '–', '/40', 'กรรมการให้คะแนนแยก'], ['ผ่านเมื่อรวมได้', 70, '/100', 'และพูดได้ 24 ขึ้นไป']])}<div class="acts center"><button class="btn" data-act="quit">เสร็จสิ้น</button></div>${run.log.length ? `<h2 class="sec">ข้อที่ควรทบทวน</h2><ul class="review card">${run.log.map(revLi).join('')}</ul>` : ''}</div>`;
  function quizView(kind) {
    if (run?.kind !== kind) run = { kind, q: kind === 'daily' ? [...gen('choose', 'open', 4), ...gen('fill', 'open', 2), ...gen('order', 'open', 2)] : gen(kind, scope, 10), i: 0, score: 0, log: [] };
    if (!run.q.length) return `<div class="wrap empty"><p>บทนี้ยังไม่มีเนื้อหาพอสำหรับแบบฝึกนี้</p><a href="#practice">เลือกบทอื่น</a></div>`;
    return run.i < run.q.length ? stage(run.i, run.q.length, question(run.q[run.i])) : endScreen(run.score, run.q.length, 'จบรอบฝึก', kind);
  }
  function question(q) {
    const t = run.kind === 'test' || run.kind === 'exam', d = q.done && !t;
    let h;
    if (q.type === 'order') { q.pick ||= []; h = `<p class="meta">เรียงคำให้ตรงความหมาย</p><h1 class="q">${esc(q.prompt)}</h1><div class="slots ${d ? (q.right ? 'ok' : 'no-ok') : ''}" aria-label="คำตอบของคุณ">${q.pick.map((i, k) => `<button class="tok" data-act="unpick" data-i="${k}" ${d ? 'disabled' : ''}>${esc(q.toks[i])}</button>`).join('')}</div><div class="bank">${q.bank.filter(i => !q.pick.includes(i)).map(i => `<button class="tok" data-act="pick" data-i="${i}">${esc(q.toks[i])}</button>`).join('')}</div>${d ? '' : `<div class="acts" style="margin-top:22px"><button class="btn" data-act="check" ${q.pick.length < q.toks.length ? 'disabled' : ''}>${t ? 'ข้อถัดไป' : 'ตรวจคำตอบ'}</button></div>`}`; }
    else { const p = q.type === 'fill' ? `${say2(q.gap[0])} <span class="gap">${d ? esc(q.key) : '&nbsp;'}</span> ${say2(q.gap[1])}` : say2(q.prompt);
      h = `${q.sub ? `<p class="meta">${esc(q.sub)}</p>` : ''}${q.pic ? `<div class="pic1" role="img" aria-label="ภาพคำถาม">${q.pic}</div>` : `<h1 class="q">${p}</h1>`}${q.type === 'listen' ? `<p style="margin-bottom:16px"><button class="btn sea" data-act="play" data-id="${esc(q.audio)}">${Core.isSyn(q.audio) ? '🤖 ฟังเสียงสังเคราะห์' : 'ฟังเสียงเจ้าของภาษา'}</button></p>` : ''}<div class="opts">${q.options.map((o, i) => `<button data-act="opt" data-i="${i}" ${d ? 'disabled' : ''} class="${d ? (i === q.answer ? 'ok' : i === q.sel ? 'no-ok' : '') : ''}">${esc(o)}</button>`).join('')}</div>`; }
    return h + (d ? `<div class="fb" role="status"><strong>${q.right ? 'ถูกต้อง' : 'ยังไม่ถูก'}</strong><br><span class="say">${esc(q.full)}</span><br>${esc(q.why || '')}</div><button class="btn" data-act="next">${run.i + 1 < run.q.length ? 'ข้อถัดไป' : 'ดูผล'}</button>` : '');
  }
  function answer(right, sel) {
    const q = run.q[run.i]; q.done = true; q.right = right; q.sel = sel; if (right) run.score++; else run.log.push(q); if (q.wid) grade(q.wid, right); else saveP();
    if (run.kind === 'test') { run.i++; if (run.i >= run.q.length) finishTest(); } if (run.kind === 'exam') { run.i++; if (run.i >= run.q.length) finishExam(); scrollTo(0, 0); } draw();
  }
  async function finishTest() {
    const tot = run.q.length, mark100 = Math.round(run.score / tot * 100), pass = mark100 >= (Lock.need(run.scope) ?? site().pass_), parts = {}; run.q.forEach(q => { const k = q.type === 'order' ? 'เรียงประโยค' : q.type === 'fill' ? 'เติมคำ' : q.bank_ ? 'มารยาทและการใช้' : 'คำศัพท์'; parts[k] ||= [0, 0]; parts[k][1]++; if (q.right) parts[k][0]++; });
    const meta = { score: run.score, total: tot, pct: mark100, pass }; Member.log('test', run.scope, meta); Train.addTest(run.scope, meta); Member.flush();
    const r = { id: uidNew(), name: P.me.name, unit: P.me.unit, scope: run.scope, score: run.score, total: tot, pass, parts, at: Date.now(), sec: Math.round((Date.now() - run.t0) / 1000) };
    run.r = r; run.sent = 'กำลังส่งผล…'; P.scores = [r, ...P.scores].slice(0, 30); saveP();
    const x = await Store.submit(r).catch(() => 'device'); run && (run.sent = { sent: 'ส่งผลให้ผู้ดูแลแล้ว', queued: 'ออฟไลน์อยู่ ระบบจะส่งผลให้เองเมื่อกลับมาออนไลน์', device: 'ผลนี้เก็บไว้ในเครื่องนี้' }[x]); if (route()[0] === 'test') draw();
  }
  // หลังสอบท้ายหน่วย: ผ่านแล้วพาไปหน่วยถัดไป ไม่ผ่านให้สอบใหม่หรือกลับไปทบทวน
  function unitEnd(r) {
    const l = Lock.need(r.scope) != null && lessons().find(x => x.id === r.scope); if (!l) return '<button class="btn" data-act="retest">ทำแบบทดสอบใหม่</button><a class="btn line" href="#practice">ไปฝึกเพิ่ม</a>';
    const n = Lock.next(l), R = Lock.round(l.book), up = Lock.ROUNDS.some(x => x.n === l.book + 1) && Lock.round(l.book + 1);
    const msg = !r.pass ? `ต้องได้ ${Lock.need(l.id)}%` : R.done && !R.byStaff ? `🎉 เรียนจบรอบที่ ${R.n} แล้ว${up && !up.open ? ' รอผู้ดูแลเปิดรอบที่ ' + up.n : ''}` : R.byStaff ? '' : `รอบที่ ${R.n} ผ่านแล้ว ${R.got} จาก ${R.total} หน่วย`;
    return `${msg ? `<p class="meta" style="width:100%;text-align:center">${msg}</p>` : ''}${!r.pass ? `<a class="btn" href="#lesson-${esc(l.id)}">กลับไปทบทวน</a><button class="btn line" data-act="unittest" data-id="${esc(l.id)}">สอบใหม่</button>` : `${n && Lock.isOpen(n) ? `<a class="btn" href="#lesson-${esc(n.id)}">ไป${esc(Lock.name(n))}</a>` : ''}<a class="btn line" href="#lessons">ดูบทเรียนทั้งหมด</a>`}`;
  }
  function testResult() {
    const r = run.r; return `<div class="wrap"><div class="stage"><div class="score ${r.pass ? '' : 'fail'}"><h1>${r.pass ? 'ผ่านเกณฑ์' : 'ยังไม่ผ่านเกณฑ์'}</h1><b>${Math.round(r.score / r.total * 100)}%</b><p>${r.score} จาก ${r.total} ข้อ</p><p class="meta">${esc(run.sent)}</p></div>
${Object.entries(r.parts).map(([k, [a, b]]) => `<div style="margin-bottom:12px"><div style="display:flex;justify-content:space-between"><span>${esc(k)}</span><span>${a}/${b}</span></div><div class="bar"><i style="width:${a / b * 100}%"></i></div></div>`).join('')}
<div class="acts" style="margin:24px 0;justify-content:center">${unitEnd(r)}</div>${run.log.length ? `<h3>ข้อที่ควรทบทวน</h3><ul class="review">${run.log.map(revLi).join('')}</ul>` : ''}</div></div>`;
  }

  /* ---------- คุยกับผู้ช่วย AI ---------- */
  function clog(bottom = true) {
    const el = $('#clog'); if (!el) return; const g = Bot.cfg();
    el.innerHTML = `<div class="msg bot">${Art.dove}<div class="bb2"><p>${esc(g.greet || 'ถามเรื่องภาษามลายูถิ่นได้เลย')}</p>${chat.log.length ? '' : `<div class="asks">${ASKS.map(q => `<button data-act="ask" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div><label class="field" style="margin:14px 0 0"><span>หรือซ้อมสนทนา</span><select id="cdlg"><option value="">เลือกสถานการณ์</option>${lessons().filter(l => l.dialogs.length && Lock.isOpen(l)).map(l => `<optgroup label="${esc(l.title)}">${l.dialogs.map(d => `<option value="${esc(d.id)}">${esc(d.title)}</option>`).join('')}</optgroup>`).join('')}</select></label>`}</div></div>` +
      chat.log.map((m, i) => m.role === 'user' ? `<div class="msg you"><div class="bb2"><p>${esc(m.show || m.text)}</p></div></div>` : `<div class="msg bot">${Art.dove}<div class="bb2">${m.text ? Bot.html(m.text) : m.err ? '' : '<p class="think">กำลังคิด…</p>'}${m.err ? `<p class="cerr">${esc(m.err)}</p>` : ''}${m.plain ? '<p class="meta">ค้นจากเอกสารอบรมโดยตรง ไม่ได้ใช้ AI</p>' : ''}${Store.mode === 'gas' && m.text && !(chat.busy && i === chat.log.length - 1) ? (m.reported ? '<p class="meta">ส่งรายงานให้ผู้ดูแลแล้ว</p>' : `<button type="button" class="report" data-act="creport" data-i="${i}">รายงานคำตอบนี้</button>`) : ''}</div></div>`).join('');
    const b = $('#csend'); b.innerHTML = chat.busy ? I.stop : I.send; b.setAttribute('aria-label', chat.busy ? 'หยุดตอบ' : 'ส่ง'); if (bottom) scrollTo(0, document.body.scrollHeight);
  }
  async function say(text, show) {
    text = text.trim(); if (!text || chat.busy) return; const c = chat, prev = c.log.filter(m => m.role === 'user').at(-1)?.text; c.log.push({ role: 'user', text, show }); const a = { role: 'assistant', text: '' }; c.log.push(a); c.busy = true; c.draft = ''; const my = ctl = new AbortController(); clog();
    const near = () => innerHeight + scrollY > document.body.scrollHeight - 160;
    try {
      let turns = c.log.slice(0, -1).filter((m, i, l) => m.text && !m.plain && !m.err && !(m.role === 'user' && l[i + 1] && (l[i + 1].err || l[i + 1].plain))).slice(-9).map(m => ({ role: m.role, content: m.text })); while (turns[0]?.role !== 'user') turns.shift();
      const r = await Store.ask({ turns, ctx: Bot.context(text, prev, c.dlg), signal: my.signal, onText: t => { if (chat !== c) return; a.text = t; clog(near()); } });
      if (r == null) { a.text = Bot.offline(text, show && c.dlg); a.plain = true; } else a.text = r;
    } catch (e) { if (e.part || my.signal.aborted || (show && c.dlg)) { a.err = e.message; if (e.part != null) a.text = e.part; } else { a.text = Bot.offline(text); a.plain = true; } } // AI ขัดข้องหรือโควตาเต็ม ยังแปลจากเอกสารให้ได้
    c.busy = false; if (chat === c && active) { clog(); const u = [...document.querySelectorAll('.msg.you')].at(-1); if (u && u.getBoundingClientRect().top < 76) u.scrollIntoView({ block: 'start' }); }
  }
  /* ---------- เส้นทางและการวาดหน้า ---------- */
  const RUNS = ['cards', 'match', 'order', 'fill', 'listen', 'choose', 'daily'];
  function route() { const h = location.hash.slice(1) || 'home'; if (h.startsWith('lesson-')) return ['lesson', h.slice(7)]; if (h.startsWith('dialog-')) return ['dialog', h.slice(7)]; if (h.startsWith('voice-')) return ['voice', h.slice(6)]; if (h === 'install-help') return ['installhelp']; if (h.startsWith('form-')) return ['form', h.slice(5)]; if (h.startsWith('activity-')) return ['activity', h.slice(9)]; if (h.startsWith('library-')) return ['library', h.slice(8)]; return typeof V[h] === 'function' && !['lesson', 'dialog', 'installhelp', 'form', 'activity'].includes(h) ? [h] : ['nf']; }
  const TITLES = { voice: 'สนทนาด้วยเสียง', lessons: 'บทเรียน', log: 'บันทึกฝึก', clinic: 'คลินิกภาษา', me: 'ฉัน', quick: 'ใช้ด่วนหน้างาน', practice: 'ฝึกและสอบ', test: 'ฝึกและสอบ', exam: 'ฝึกและสอบ', library: 'สื่อและเอกสาร', activities: 'กิจกรรม', activity: 'กิจกรรม', forms: 'แบบประเมิน', form: 'แบบประเมิน', report: 'รายงานของฉัน', dictionary: 'ค้นคำศัพท์', guide: 'คู่มือการเรียน', schedule: 'กำหนดการอบรม', mywords: 'คลังคำของฉัน', installhelp: 'วิธีติดตั้งแอป', cards: 'บัตรคำ', match: 'จับคู่คำ', order: 'เรียงประโยค', fill: 'เติมคำ', listen: 'ฟังแล้วเลือก', choose: 'เลือกคำแปล', daily: 'รอบสั้น', nf: 'ไม่พบหน้านี้' };
  // แถบบน: ปุ่มกลับ ชื่อหน้า และบรรทัดเล็ก
  function header(v, a) {
    const l = v === 'lesson' ? lessons().find(x => x.id === a) : v === 'dialog' ? lessons().find(x => x.dialogs.some(d => d.id === a)) : null, m = Member.get(), root = ['home', 'lessons', 'log', 'clinic', 'me'].includes(v);
    $('#ttl').textContent = v === 'home' ? site().title : v === 'chat' ? Bot.cfg().name : v === 'dialog' && l ? l.dialogs.find(d => d.id === a).title : l ? l.title : TITLES[v] || '';
    $('#sub').textContent = v === 'dialog' && l ? no(l) + ' ' + l.title : l ? (l.book ? 'รอบที่ ' + l.book + ' ' + (Lock.ROUNDS[l.book - 1]?.t || '') : 'บทเรียนเพิ่มเติม') : m ? [m.name, m.unit].filter(Boolean).join(' · ') : site().org;
    const b = $('#back'); b.hidden = root; b.href = v === 'dialog' && l ? '#lesson-' + l.id : v === 'voice' ? (a ? '#voice' : '#practice') : v === 'lesson' ? '#lessons' : v === 'form' ? '#forms' : v === 'activity' ? '#activities' : RUNS.includes(v) ? '#practice' : ['activities', 'library', 'forms', 'report', 'installhelp', 'guide', 'mywords', 'schedule'].includes(v) ? '#me' : '#home';
  }
  function draw(soft) {
    const [v, a] = route(), h = v + (a || ''), fresh = h !== last, f = document.activeElement?.closest?.('#view [data-act]')?.dataset; if (fresh && last && RUNS.includes(run?.kind) && run.kind !== v) run = null; if (fresh) $('#show').close();
    if (fresh) { if (last) Voice.leave(); Member.view(v, a); }
    const out = v === 'nf' ? nf() : V[v](a); Member.gate();
    if (soft && !fresh && out === html) return header(v, a); // ข้อมูลเหมือนเดิม ไม่ต้องวาดใหม่ หน้าจึงไม่กระพริบ
    const from = scrollY, back = fresh && trail.at(-2)?.h === h; html = out; $('#view').innerHTML = out;
    const nav = { voice: 'lessons', lesson: 'lessons', dialog: 'lessons', quick: 'lessons', dictionary: 'lessons', practice: 'lessons', test: 'lessons', exam: 'lessons', activities: 'me', activity: 'me', library: 'me', forms: 'me', form: 'me', report: 'me', installhelp: 'me', guide: 'me', mywords: 'me', schedule: 'me' }[v] || (RUNS.includes(v) ? 'lessons' : v); header(v, a); $$('.nav a').forEach(x => x.getAttribute('href') === '#' + nav ? x.setAttribute('aria-current', 'page') : x.removeAttribute('aria-current'));
    if (v === 'dictionary') dict(); if (v === 'chat' && Bot.cfg().on) clog(chat.log.length > 0); const bot = Bot.cfg(); $$('.botlink').forEach(x => { x.hidden = !bot.on || ['home', 'chat', 'form', 'voice'].includes(v) || RUNS.includes(v) || (['test', 'exam'].includes(v) && !!run); x.title = 'ถาม' + bot.name; x.setAttribute('aria-label', x.title); });
    if (fresh) { if (last) { if (back) trail.pop(); else { if (trail.length) trail.at(-1).y = from; trail = [...trail, { h, y: 0 }].slice(-30); } scrollTo({ top: back ? trail.at(-1).y : 0, behavior: 'instant' }); $('#view').focus({ preventScroll: true }); } else trail = [{ h, y: 0 }]; last = h; }
    else if (f) ($(`#view [data-act="${f.act}"]${f.i ? `[data-i="${f.i}"]` : ''}${f.id ? `[data-id="${f.id}"]` : ''}:not(:disabled)`) || $('#view [data-act="next"], #view [data-act="check"]:not(:disabled), #view .bank button, #view .opts button:not(:disabled)'))?.focus({ preventScroll: true });
  }
  const still = soft => { const y = scrollY; draw(soft); if (scrollY !== y) scrollTo({ top: y, behavior: 'instant' }); };
  // ค้นได้แม้ไม่พิมพ์จุดใต้อักษร ขีดเส้นใต้ หรืออัญประกาศ
  const flat = t => t.toLowerCase().replace(/[\u0331\u0303\u0e3a'’]/g, '');
  function dict() {
    V.dn ||= 60; const q = flat(V.dq || '').trim(); let r = words().filter(w => (!q || flat(w.th + ' ' + w.ml + ' ' + (w.note || '')).includes(q)) && (!V.dfav || P.fav.includes(w.id)));
    const ln = q ? lines().filter(x => flat(x.th + ' ' + x.ml).includes(q)).slice(0, 30) : [];
    const my = V.dfav ? [] : Guide.list().filter(e => q && flat([e.meta?.ml, e.meta?.th, e.meta?.ex].join(' ')).includes(q));
    $('#dres').innerHTML = r.length + ln.length + my.length ? `${my.length ? `<h2 style="margin:0 0 8px">คลังคำของฉัน</h2><ul class="words">${my.map(Guide.wordRow).join('')}</ul>` : ''}${r.length + ln.length ? `<p class="meta" style="margin-top:14px">พบ ${r.length} คำ${ln.length ? ' และ ' + ln.length + ' ประโยค' : ''}</p>` : ''}<ul class="words">${r.slice(0, V.dn).map(wordLi).join('')}</ul>${r.length > V.dn ? `<button class="btn line block more" data-act="dmore">แสดงเพิ่ม (เหลือ ${r.length - V.dn} คำ)</button>` : ''}${ln.length ? `<h2 style="margin:28px 0 8px">ในบทสนทนา</h2><ul class="words">${ln.map(x => `<li><div class="t"><div class="ml">${say2(x.ml)}${mark(x)}</div><div class="th">${esc(x.th)}</div><small>${esc(x.dialog)}</small></div></li>`).join('')}</ul>` : ''}` : `<p class="empty">${V.dfav && !q ? 'ยังไม่มีคำโปรด แตะรูปดาวข้างคำศัพท์เพื่อเก็บไว้ที่นี่' : 'ไม่พบคำนี้ ลองพิมพ์ให้สั้นลง'}</p>`;
  }
  const go = h => { if (location.hash === '#' + h) draw(); else location.hash = h; };

  const A = {
    logadd(d) { UI.sheet('บันทึกการฝึก', Train.logForm({ acct: d.id || 'self', unit: d.u || (scope !== 'open' ? scope : Lock.units(Lock.current().n)[0]?.id) }), f => {
      const e = Train.logData(f); if (f.cl && !e.meta.fix) throw new Error('เขียนจุดที่ต้องแก้ก่อนส่งเข้าคลินิก'); Train.add(e.type, e.ref, e.meta, e.at);
      if (f.cl) Train.add('clinic', uidNew(), { a: 'open', t: e.meta.fix, kind: 'speak', n: 10, how: '' }); saveP(); still(); toast(`บันทึกแล้ว +${e.meta.min} นาที`); }); },
    logf(d) { V.logf = d.id; still(); },
    logview(d) { const e = Train.mine().logs.find(x => x.meta?.k === d.id); if (!e) return toast('รายการนี้ผู้ดูแลเป็นผู้บันทึก'); const staff = e.meta.by === 'staff', a = Train.ACC[e.meta.acct] || Train.ACC.self;
      UI.sheet(`${e.meta.min} นาที`, `<p>${a.join(' ')} · ${esc(UI.day(e.at))}</p><p>${esc(Train.unitName(e.ref))}</p>${e.meta.topic ? `<p>เรื่องที่ฝึก: ${esc(e.meta.topic)}</p>` : ''}${e.meta.fix ? `<p>จุดที่ต้องแก้: ${esc(e.meta.fix)}</p>` : ''}${staff ? '<p class="meta">ผู้ดูแลเป็นผู้บันทึก</p>' : ''}`, staff ? null : async () => { await Train.del(d.id); still(); toast('ลบรายการแล้ว'); }, { ok: 'ลบรายการนี้' }); },
    cadd() { UI.sheet('เพิ่มจุดที่ต้องแก้', Train.clinicForm(), f => { const e = Train.clinicData(f); Train.add(e.type, e.ref, e.meta); still(); toast('เพิ่มเข้าคลินิกแล้ว'); }); },
    cpay(d) { Train.add('clinic', d.id, { a: 'pay', n: 1 }); saveP(); const c = Train.mine().clinic.all.find(x => x.id === d.id); still(); toast(c?.ok ? 'ครบทุกรอบแล้ว จุดนี้ผ่าน' : `เหลืออีก ${c?.left} รอบ`); },
    cclose(d) { Train.add('clinic', d.id, { a: 'close' }); still(); toast('ย้ายไปผ่านแล้ว'); }, crate(d) { V.rate = +d.i; still(); },
    mis(d, el) { const on = el.getAttribute('aria-pressed') === 'true'; Train.add('mission', d.id, on ? { off: 1 } : { on: 1 }); still(); toast(on ? 'ยกเลิกแล้ว' : 'ทำภารกิจแล้ว'); },
    round(d) { if (P.done[d.id]) delete P.done[d.id]; else P.done[d.id] = Date.now(); saveP(); still(); },
    wadd() { UI.sheet('จดคำใหม่', Guide.form(), f => { Train.add('word', uidNew(), Guide.data(f)); saveP(); still(); toast('จดคำแล้ว'); }); },
    wdel(d) { const e = Guide.list().find(x => x.meta?.k === d.id); if (e) UI.sheet('ลบคำนี้', `<p>${esc(e.meta.ml)} = ${esc(e.meta.th)}</p>`, async () => { await Train.del(d.id); still(); toast('ลบคำแล้ว'); }, { ok: 'ลบ' }); },
    examgo(d) { run = makeExam(d.id); if (run.q.length < 30) { run = null; return toast('เนื้อหาไม่พอสำหรับแบบวัด'); } draw(); scrollTo(0, 0); },
    creport(d) { const c = chat, m = c.log[d.i]; if (!m || m.reported) return; m.reported = true; clog(false); Store.api('report', { question: c.log[d.i - 1]?.text || '', answer: m.text }).catch(e => { m.reported = false; if (chat === c && active) clog(false); Core.toast(e.message); }); },
    // ถามด้วยเสียง แล้วอ่านคำมลายูคำแรกในคำตอบให้ฟัง
    async cmic() { if (chat.busy) return; const c = chat, b = () => $('#cmic'), on = p => { const e = b(); if (!e) return; e.classList.toggle('rec', p === 'rec'); e.disabled = p === 'think'; e.innerHTML = p === 'rec' ? I.stop : I.mic; $('#cq').placeholder = p === 'rec' ? 'กำลังฟัง…' : p === 'think' ? 'กำลังถอดเสียง…' : 'พิมพ์คำหรือประโยคภาษาไทย'; };
      let t; try { t = await Voice.ask(on); } catch (e) { return toast(e.message); } if (!t || chat !== c || route()[0] !== 'chat') return; await say(t); const m = c.log.at(-1), w = /\{\{(.+?)\}\}/.exec(m?.text || ''); if (w && chat === c && route()[0] === 'chat') Voice.say(w[1], words().find(x => x.ml === w[1])?.audio); },
    ask(d) { go('chat'); setTimeout(() => say(d.q)); }, cnew() { ctl?.abort(); chat = { log: [], dlg: null, draft: '', busy: false }; draw(); }, cplay(d) { ctl?.abort(); chat = { log: [], dlg: d.id, draft: '', busy: false }; const x = Bot.dialog(d.id); go('chat'); setTimeout(() => say(`ซ้อมสนทนาเรื่อง “${x.title}” ฉันเป็น${x.a} คุณเป็น${x.b} เริ่มเลย`, `ซ้อมสนทนา: ${x.title}`)); },
    showml(d) { const g = $('#show'); g.className = 'show t4'; g.innerHTML = `<div class="in"><div class="ml">${say2(d.ml)}</div><div class="th">${esc(d.th)}</div><div class="acts"><button class="btn white" data-act="hide-show" autofocus>ปิด</button></div></div>`; g.showModal(); },
    play: d => play(d.id), fav(d, el) { const on = P.fav.includes(d.id); P.fav = on ? P.fav.filter(x => x !== d.id) : [...P.fav, d.id]; saveP(); el.classList.toggle('on', !on); el.setAttribute('aria-pressed', !on); toast(on ? 'นำออกจากคำโปรดแล้ว' : 'เก็บเป็นคำโปรดแล้ว'); },
    pane(d) { pane[d.id] = d.i; still(); }, tab(d) { tab[d.id] = +d.i; still(); }, scope(d) { scope = d.id; run = null; still(); }, qset(d) { qset = d.id; still(); },
    show(d) { const w = words().find(x => x.id === d.id); if (!w) return; const g = $('#show'); g.className = 'show ' + d.t; g.innerHTML = `<div class="in"><div class="ml">${say2(w.ml)}</div><div class="th">${esc(w.th)}</div><div class="acts">${Core.audioOf(w) ? `<button class="btn gold" data-act="play" data-id="${esc(Core.audioOf(w))}">${I.play}${sndName(w)}</button>` : ''}<button class="btn white" data-act="hide-show" autofocus>ปิด</button></div></div>`; g.showModal(); }, 'hide-show'() { $('#show').close(); },
    mode(d) { run = null; if (d.id === 'talk') { const p = lessons().filter(l => inScope(l, scope)).flatMap(l => l.dialogs), n = p.find(x => !P.done[x.id]) || shuffle(p)[0]; if (!n) return toast('บทนี้ยังไม่มีบทสนทนา'); talk = { id: n.id, role: 'A', open: new Set(), rec: {} }; return go('dialog-' + n.id); } if (d.id === 'voice') { const p = lessons().filter(l => inScope(l, scope) && Lock.isOpen(l)).flatMap(l => l.dialogs); return go(scope !== 'open' && p.length ? 'voice-' + (p.find(x => !P.done[x.id]) || p[0]).id : 'voice'); } go(d.id); },
    role(d) { talk.role = d.id; talk.open = new Set(); still(); }, reveal(d) { talk.open.add(+d.i); still(); },
    done(d) { Member.log('practice', 'dialog:' + d.id); P.done[d.id] = Date.now(); saveP(); toast('บันทึกแล้วว่าฝึกบทนี้จบ'); const l = lessons().find(x => x.dialogs.some(y => y.id === d.id)); pane[l.id] = 'd'; go('lesson-' + l.id); },
    rec(d, el) { const i = +d.i; if (Core.recording) return stopRec(); const t = talk; record(b => { t.rec[i] && URL.revokeObjectURL(t.rec[i]); t.rec[i] = URL.createObjectURL(b); if (active && route()[0] === 'dialog') still(); }, () => { el.innerHTML = I.stop; el.setAttribute('aria-label', 'หยุดอัด'); toast('กำลังอัดเสียง แตะอีกครั้งเพื่อหยุด'); }); },
    playrec(d) { player.src = talk.rec[+d.i]; player.play(); },
    flip() { run.flip = !run.flip; draw(); }, card(d) { grade(run.q[run.i].id, !!d.ok); if (d.ok) run.good++; run.i++; run.flip = false; draw(); },
    pair(d) { if (run.bad) return; const s = run.sel; if (!s || s.side === d.side) { run.sel = { side: d.side, id: d.id }; return draw(); } if (s.id === d.id) { run.ok.push(d.id); grade(d.id, true); run.sel = null; draw(); } else { run.miss++; run.bad = [s.side + s.id, d.side + d.id]; run.sel = null; draw(); const r = run; setTimeout(() => { r.bad = null; if (run === r && active) draw(); }, 650); } },
    pick(d) { run.q[run.i].pick.push(+d.i); draw(); }, unpick(d) { run.q[run.i].pick.splice(+d.i, 1); draw(); },
    check() { const q = run.q[run.i]; const t = q.pick.map(i => q.toks[i]).join(' '); answer(t === q.key || !!q.alt?.includes(t)); }, opt(d) { const q = run.q[run.i]; answer(q.options[+d.i] === q.key, +d.i); }, next() { run.i++; draw(); scrollTo(0, 0); },
    quit() { const k = run?.kind; run = null; go(['test', 'exam'].includes(k) ? k : 'practice'); }, retest() { run = null; draw(); scrollTo(0, 0); },
    big() { const b = !document.documentElement.classList.contains('big'); document.documentElement.classList.toggle('big', b); LS.set('big', b); toast(b ? 'ขยายตัวอักษรแล้ว' : 'กลับเป็นขนาดปกติ'); },
    mplay(d, el) { Member.log('open', Media.items('media').find(x => x.id === d.id)?.title || d.id); Media.open(d.id, el); }, zoom(d) { Media.zoom(d.u, d.t); }, lbook(d) { V.lbook = +d.id; if (location.hash !== '#library') location.hash = '#library'; else still(); }, dmore() { V.dn += 120; dict(); },
    actgo(d) { const l = lessons().find(x => x.id === d.l); if (l && !Lock.isOpen(l)) return go('lesson-' + l.id); scope = l ? l.id : 'open'; A.mode(d); },
    unittest(d) { const m = Member.get(); if (m) P.me = { name: m.name, unit: m.unit }; run = newTest(d.id); go('test'); scrollTo(0, 0); },
  };
  let wired = false;
  function wire() {
    if (wired) return; wired = true; Object.assign(V, Member.pages, Voice.pages); Object.assign(A, Member.acts, Voice.acts); Voice.wire({ draw: () => active && route()[0] === 'voice' && still(), done: id => { P.done[id] = Date.now(); saveP(); } }); Member.onDraw(() => active && !$('#view form[data-dirty]') && still(true)); Train.onDraw(() => active && !['form', 'chat'].includes(route()[0]) && !RUNS.includes(run?.kind) && !['test', 'exam'].includes(run?.kind) && !$('#view form[data-dirty]') && !document.activeElement?.closest('#view form') && still(true)); Member.visit(); P = { ...blankP(), ...LS.get('progress', {}) };
    const on = (t, f) => document.addEventListener(t, e => active && f(e));
    on('click', e => { const el = e.target.closest('[data-act]'); if (el) return A[el.dataset.act]?.(el.dataset, el, e); e.target.closest('.hide-th .words li')?.classList.toggle('show'); });
    on('keydown', e => { if (e.target.id === 'cq' && e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); $('#cf').requestSubmit(); } });
    on('input', e => { const fm = e.target.closest('#mform, #selff'); if (fm) fm.dataset.dirty = 1; if (e.target.id === 'cq') chat.draft = e.target.value; if (e.target.id === 'dq') { V.dq = e.target.value; V.dn = 60; clearTimeout(dictT); dictT = setTimeout(() => $('#dres') && dict(), 120); } });
    on('change', e => { if (e.target.id === 'cdlg' && e.target.value) return A.cplay({ id: e.target.value }); if (e.target.id === 'hide') { hideTh = e.target.checked; $('#wl').classList.toggle('hide-th', hideTh); } if (e.target.id === 'dfav') { V.dfav = e.target.checked; dict(); } });
    on('submit', e => { e.preventDefault(); if (e.target.id === 'selff') { const v = new FormData(e.target), l = lessons().find(x => x.id === e.target.dataset.id); Train.add('self', l.id, { s: l.self.map((_, i) => +v.get('s' + i)) }); still(); toast('บันทึกผลตรวจแล้ว'); return; } if (e.target.id === 'cf') { if (chat.busy) return ctl?.abort(); const t = $('#cq').value; $('#cq').value = ''; return say(t); } if (e.target.id === 'trf') { const t = $('#trq').value.trim(); if (t) A.ask({ q: t }); return; } if (e.target.id === 'hf') { V.dq = $('#hq').value; V.dfav = false; return go('dictionary'); } if (e.target.id !== 'tf') return; P.me = { name: $('#tname').value.trim(), unit: $('#tunit').value }; if (!P.me.name) return toast('กรอกชื่อก่อนเริ่มสอบ'); const sc = $('#tscope').value; saveP(); run = newTest(sc); draw(); scrollTo(0, 0); });
    if (Store.mode === 'claude') return;
    const net = () => { $('#net').hidden = navigator.onLine; if (navigator.onLine) Store.flush(); }; addEventListener('online', net); addEventListener('offline', net); net();
    addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('#install').hidden = false; }); addEventListener('appinstalled', () => { $('#install').hidden = true; toast('ติดตั้งแอปแล้ว'); });
    $('#install').onclick = async () => { installEvt?.prompt(); await installEvt?.userChoice; installEvt = null; $('#install').hidden = true; };
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      const had = navigator.serviceWorker.controller; navigator.serviceWorker.register('sw.js').catch(() => {});
      navigator.serviceWorker.addEventListener('controllerchange', () => { upd = !!had; }); // มีรุ่นใหม่: โหลดใหม่ตอนกลับหน้าแรก ไม่ขัดจังหวะการเรียน
    }
    // ปุ่มผู้ช่วยหลบเองเมื่อเลื่อนลง จะได้ไม่บังเนื้อหา
    let y0 = 0; addEventListener('scroll', () => { const y = scrollY; if (Math.abs(y - y0) < 12) return; document.body.classList.toggle('down', y > y0 && y > 80); y0 = y; }, { passive: true }); history.scrollRestoration = 'manual';
  }
  return {
    show() { wire(); active = true; $('#site').hidden = false; document.documentElement.classList.toggle('big', LS.get('big', false)); $('#css-site').disabled = false; document.title = site().title; last = ''; draw(); }, hide() { active = false; $('#show').close(); $('#site').hidden = true; $('#css-site').disabled = true; },
    route() { if (upd && !run && route()[0] === 'home') return location.reload(); stopRec(); draw(); }, snap: () => ({ run, chat: chat.busy ? undefined : chat }), restore(d) { if (d?.run) run = d.run; if (d?.chat) chat = structuredClone(d.chat); },
    onContent() { const [v] = route(); if (!(v === 'chat' && chat.log.length) && !RUNS.includes(v) && !(['test', 'exam'].includes(v) && run) && !document.activeElement?.matches('input,textarea,select')) still(true); },
    async onReady() { const r = await Store.pullProgress(); if (r && r.at > P.at) { P = { ...blankP(), ...structuredClone(r) }; LS.set('progress', P); if (active && route()[0] === 'home') still(); } }, makeTest,
  };
})();
