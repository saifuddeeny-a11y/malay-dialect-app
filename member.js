// สมาชิกผู้เรียน: ลงทะเบียนก่อนใช้งาน บันทึกประวัติ กิจกรรม แบบประเมิน และรายงานของฉัน
const SubTabs = (cur, list) => `<nav class="sub" aria-label="เมนูย่อย">${list.map(([h, n]) => `<a href="#${h}"${h === cur ? ' aria-current="page"' : ''}>${n}</a>`).join('')}</nav>`;
const ACT_TABS = [['activities', 'กิจกรรม'], ['library', 'สื่อและเอกสาร'], ['forms', 'แบบประเมิน']];
const Member = (() => {
  const on = () => Store.mode === 'gas';
  const get = () => LS.get('member', null);
  let mine = null, merr = '', tabReg = true, redraw = () => {}, timer, busy = false;
  const items = k => Core.C(k)?.items || [];

  /* ---------- ส่งประวัติ (เก็บคิวไว้เมื่อออฟไลน์) ---------- */
  function log(type, ref = '', meta, at = Date.now()) {
    if (!on() || !get()) return;
    const q = LS.get('events', []); q.push({ type, ref, meta, at }); LS.set('events', q.slice(-200));
    clearTimeout(timer); timer = setTimeout(flush, 2500);
  }
  async function flush() {
    const m = get(), q = LS.get('events', []).slice(0, 50); if (!m || !q.length || busy) return; busy = true;
    const sent = new Set(q.map(e => JSON.stringify(e)));
    try { await Store.api('log', { member: m.token, events: q }); LS.set('events', LS.get('events', []).filter(e => !sent.has(JSON.stringify(e)))); }
    catch (e) { if (e.code === 'member') drop(); }
    busy = false;
  }
  const view = (v, a) => { mine = null; merr = ''; if (!['nf', 'me', 'report'].includes(v)) log('view', a ? v + ':' + a : v); };
  // เข้าใช้แต่ละครั้ง (ห่างกันเกิน 30 นาที) นับเป็นหนึ่งการเข้า
  function visit() { if (get() && Date.now() - LS.get('visit', 0) > 18e5) log('login'); LS.set('visit', Date.now()); }

  /* ---------- เข้าและออกจากระบบ ---------- */
  function keep(m) {
    LS.set('member', m); LS.set('visit', Date.now()); LS.set('events', []);
    const old = LS.get('progress:' + m.id, null); if (old) LS.set('progress', old); else if (LS.get('owner', m.id) !== m.id) LS.set('progress', {});
    LS.set('owner', m.id); location.hash = '#home'; location.reload();
  }
  function drop() { const m = get(); if (m) LS.set('progress:' + m.id, LS.get('progress', {})); LS.set('member', null); gate(); }

  const partners = (cls = '') => {
    const s = Core.site(), one = (url, name) => url && safeUrl(url) ? `<img src="${esc(url)}" alt="${esc(name)}">` : `<b>${esc(name)}</b>`;
    return `<div class="partners ${cls}"><span>ร่วมพัฒนาโดย</span>${one(s.logo1, 'มรย.')}${one(s.logo2, 'ตชด.')}</div>`;
  };
  // คำแนะนำติดตั้งบน iPhone/iPad ปรับตามเบราว์เซอร์ที่เปิดอยู่
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = () => navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  const inApp = /\bLine\/|FBAN|FBAV|FB_IAB|Instagram|Messenger|TikTok|musical_ly/i.test(navigator.userAgent);
  let helpOpen = false;
  function installBox() {
    if (!ios || standalone()) return '';
    const copy = '<button type="button" class="btn small line" data-act="copylink">คัดลอกลิงก์เว็บ</button>';
    if (inApp) return `<div class="ioshelp warnbox"><p><strong>ตอนนี้เปิดอยู่ในแอปอื่น (เช่น LINE หรือ Facebook) จึงติดตั้งไม่ได้</strong></p><p>คัดลอกลิงก์ แล้วเปิดแอป Safari วางลิงก์ในช่องที่อยู่</p>${copy}</div>`;
    return `<details class="ioshelp" ${helpOpen ? 'open' : ''}><summary data-act="ioshelp">ติดตั้งเป็นแอปบน iPhone / iPad</summary><ol><li>เปิดเว็บนี้ด้วย <b>Safari</b></li><li>แตะปุ่ม <b>⋯</b> ข้างช่องที่อยู่เว็บ แล้วเลือก <b>แชร์ (Share)</b><br><small>iPhone รุ่นระบบเก่า มีปุ่มแชร์ <b>สี่เหลี่ยมลูกศรชี้ขึ้น</b> อยู่แถบล่างเลย</small></li><li><b>เลื่อนรายการลง</b> แล้วแตะ <b>เพิ่มไปยังหน้าจอโฮม (Add to Home Screen)</b><br><small>ถ้าไม่เห็น ให้แตะ <b>ดูเพิ่มเติม</b> หรือเลื่อนไปล่างสุดแตะ <b>แก้ไขการทำงาน (Edit Actions)</b> แล้วเพิ่มรายการนี้</small></li><li>ถ้ามีสวิตช์ <b>เปิดเป็นเว็บแอป</b> ให้เปิดไว้ แล้วแตะ <b>เพิ่ม (Add)</b></li><li>ปิด Safari แล้วเปิดจากไอคอน <b>Melayu Thin</b> บนหน้าจอ</li></ol>${copy}</details>`;
  }
  const required = () => on() && !get() && Core.site().requireLogin !== false;
  function gate() {
    const el = $('#gate'); if (!el) return; const show = required(); el.hidden = !show; document.body.classList.toggle('gated', show);
    if (!show) { el.innerHTML = ''; return; }
    if (el.contains(document.activeElement) && document.activeElement.matches('input,select')) return;
    const units = Core.site().units || [];
    el.innerHTML = `<div class="card-g">${Core.site().title === 'Melayu Thin' ? '' : '<img class="mark" src="icons/mt-192.png" alt="" width="84" height="84">'}<h1>${Core.brand()}</h1><p class="meta" style="margin:0 0 14px">${esc(Core.site().org)} · สำหรับ ตชด. และตำรวจภูธรจังหวัดยะลา นราธิวาส ปัตตานี</p>${installBox()}
<div class="seg" role="group" aria-label="ลงทะเบียนหรือเข้าสู่ระบบ"><button type="button" data-act="mtab" data-i="1" aria-pressed="${tabReg}">ลงทะเบียนใหม่</button><button type="button" data-act="mtab" data-i="" aria-pressed="${!tabReg}">เข้าสู่ระบบ</button></div>
<form id="${tabReg ? 'mreg' : 'mlog'}">${tabReg ? `<label class="field"><span>ชื่อ–สกุล (พร้อมยศหรือคำนำหน้า)</span><input id="mname" required maxlength="80" autocomplete="name"></label>
<label class="field"><span>หน่วยงาน</span><select id="munit" required><option value="">เลือกหน่วยงาน</option>${units.map(u => `<option>${esc(u)}</option>`).join('')}</select></label>
<label class="field"><span>ตำแหน่ง หรือชั้นปี (ไม่บังคับ)</span><input id="mkind" maxlength="80"></label>` : ''}
<label class="field"><span>เบอร์โทรศัพท์</span><input id="mphone" required inputmode="tel" maxlength="15" autocomplete="tel-national"></label>
<label class="field"><span>${tabReg ? 'ตั้งรหัส PIN ตัวเลข 6 หลัก' : 'รหัส PIN 6 หลัก'}</span><input id="mpin" type="password" required inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="${tabReg ? 'new-password' : 'current-password'}"></label>
${tabReg ? '<label class="switch consent"><input type="checkbox" id="mok" required><span>ยินยอมให้เก็บชื่อ หน่วยงาน เบอร์โทร ประวัติการเรียน บันทึกฝึก คะแนน และคำตอบแบบประเมิน เพื่อติดตามผลและพัฒนาหลักสูตร ผู้ดูแลหลักสูตรเป็นผู้เข้าถึง และขอให้ลบข้อมูลได้</span></label>' : '<p class="meta">ลืม PIN ให้แจ้งผู้ดูแลหลักสูตรเพื่อออกรหัสใหม่</p>'}
<p class="cerr" id="merr" role="alert"></p><button class="btn">${tabReg ? 'ลงทะเบียนและเริ่มเรียน' : 'เข้าสู่ระบบ'}</button></form>${partners()}<p class="gcred"><a href="privacy.html">นโยบายความเป็นส่วนตัว</a> · <a href="admin.html">สำหรับเจ้าหน้าที่</a></p></div>`;
  }

  /* ---------- กิจกรรม แบบประเมิน รายงานของฉัน ---------- */
  const fileLink = f => safeUrl(f.url) ? `<a class="file" href="${esc(f.url)}" target="_blank" rel="noopener" data-act="opened" data-id="${esc(f.name)}">${I.file}<span>${esc(f.name)}</span></a>` : '';
  function loadMine() {
    const m = get(); if (!m || mine || merr) return;
    mine = 'wait'; flush().then(() => Store.api('me', { member: m.token })).then(r => { mine = r; redraw(); }).catch(e => { mine = null; if (e.code === 'member') return drop(); merr = e.message; redraw(); });
  }
  const answered = id => mine?.responses?.find(r => r.form_id === id);
  const joined = id => mine?.events?.some(e => e.type === 'join' && e.ref === id) || LS.get('joined', []).includes((get()?.id || '') + id);
  const needLogin = t => `<div class="wrap empty"><h1>${t}</h1><p>ใช้ได้เมื่อเข้าสู่ระบบสมาชิกบนเว็บไซต์จริง</p></div>`;
  const pages = {
    activities() {
      const a = Media.acts(), on = a.filter(x => Media.state(x) !== 'past'), old = a.filter(x => Media.state(x) === 'past');
      return `<div class="wrap band">${SubTabs('activities', ACT_TABS)}${on.length ? `<div class="agrid">${on.map(x => `<a class="ac" href="#activity-${esc(x.id)}"><span class="pic">${Media.pic(x)}</span><span class="cap"><span class="between"><span class="meta">${Media.act(x).join(' ')}</span>${Media.pill(x)}</span><b>${esc(x.title)}</b>${Media.when(x) ? `<span class="meta">🗓️ ${esc(Media.when(x))}</span>` : ''}${x.place ? `<span class="meta">📍 ${esc(x.place)}</span>` : ''}</span></a>`).join('')}</div>` : '<div class="card empty">ยังไม่มีกิจกรรมที่เปิดอยู่</div>'}${old.length ? `<h2 class="sec">กิจกรรมที่จบแล้ว</h2><div class="list">${old.map(Media.row).join('')}</div>` : ''}</div>`;
    },
    // หน้ากิจกรรมหนึ่งรายการ ปุ่มทุกปุ่มมาจากที่ผู้ดูแลกำหนด
    activity(id) {
      const x = Media.acts().find(y => y.id === id); if (!x) return '<div class="card empty"><p>กิจกรรมนี้ปิดหรือถูกลบแล้ว</p><p><a href="#activities">ดูกิจกรรมอื่น</a></p></div>';
      if (x.signup) loadMine(); const l = Core.lessons().find(y => y.id === x.lesson), T = Train.mine(), end = Media.state(x) === 'past', did = T.mis.has('act:' + x.id), files = (x.files || []).filter(f => safeUrl(f.url));
      const go = !Media.GO[x.go] ? '' : x.go === 'lesson' ? (l ? `<a class="btn" href="#lesson-${esc(l.id)}">เปิดบทเรียน</a>` : '') : ['test', 'exam'].includes(x.go) ? `<a class="btn" href="#${x.go}">เริ่ม${Media.GO[x.go]}</a>` : `<button class="btn" data-act="actgo" data-id="${esc(x.go)}" data-l="${esc(l?.id || 'all')}">เริ่ม${Media.GO[x.go]}</button>`;
      return `<div class="narrow"><article class="card act1">${safeUrl(x.poster) ? `<button type="button" class="poster" data-act="zoom" data-u="${esc(x.poster)}" data-t="${esc(x.title)}" aria-label="ดูโปสเตอร์เต็มจอ"><img src="${esc(x.poster)}" alt="โปสเตอร์ ${esc(x.title)}" decoding="async"></button>` : ''}<div class="between"><span class="meta">${Media.act(x).join(' ')}</span>${Media.pill(x)}</div><h1>${esc(x.title)}</h1>${Media.when(x) ? `<p>🗓️ ${esc(Media.when(x))}</p>` : ''}${x.place ? `<p>📍 ${esc(x.place)}</p>` : ''}${l ? `<p>📖 <a href="#lesson-${esc(l.id)}">${esc(l.title)}</a></p>` : ''}${x.detail ? `<p class="pre">${esc(x.detail)}</p>` : ''}
${files.map(f => Media.isVid(f.url) ? `<video controls playsinline preload="none" src="${esc(f.url)}" title="${esc(f.name)}"></video>` : Media.isAud(f.url) ? `<p class="meta">${esc(f.name)}</p><audio controls preload="none" src="${esc(f.url)}"></audio>` : fileLink(f)).join('')}
<div class="acts">${go}${items('forms').some(f => f.id === x.form && f.open) ? `<a class="btn gold" href="#form-${esc(x.form)}">ทำแบบประเมิน</a>` : ''}${safeUrl(x.link) ? `<a class="btn line" href="${esc(x.link)}" target="_blank" rel="noopener">เปิดลิงก์</a>` : ''}</div>
${get() && (x.signup || x.done) ? `<div class="acts sign">${x.signup ? (joined(x.id) ? '<span class="tag-ok">✓ ลงชื่อแล้ว</span>' : end ? '' : `<button class="btn line" data-act="join" data-id="${esc(x.id)}">ลงชื่อเข้าร่วม</button>`) : ''}${x.done ? (did ? `<span class="tag-ok">✓ ทำเสร็จแล้ว</span><button class="btn small line" data-act="adone" data-id="${esc(x.id)}" data-off="1">ยกเลิก</button>` : `<button class="btn line" data-act="adone" data-id="${esc(x.id)}">ทำเสร็จแล้ว</button>`) : ''}</div>` : ''}</article></div>`;
    },
    forms() {
      loadMine(); const f = items('forms').filter(x => x.open);
      return `<div class="wrap band">${SubTabs('forms', ACT_TABS)}${f.length ? `<ul class="acti">${f.map(x => `<li><h3>${esc(x.title)}</h3><p class="meta">${esc(x.kind || '')} ${x.questions.length} ข้อ</p><div class="acts"><a class="btn small" href="#form-${esc(x.id)}">${answered(x.id) ? 'แก้คำตอบ' : 'เริ่มทำ'}</a>${answered(x.id) ? '<span class="tag-ok">ส่งแล้ว</span>' : ''}</div></li>`).join('')}</ul>` : '<p class="empty">ยังไม่มีแบบประเมินที่เปิดอยู่</p>'}</div>`;
    },
    form(id) {
      const f = items('forms').find(x => x.id === id && x.open); if (!f) return '<div class="wrap empty"><h1>แบบประเมินนี้ปิดอยู่</h1><p><a href="#forms">ดูแบบประเมินอื่น</a></p></div>';
      if (!get()) return needLogin(esc(f.title));
      loadMine(); const prev = answered(id)?.answers || {};
      return `<div class="wrap band narrow"><h2>${esc(f.title)}</h2>${f.intro ? `<p class="meta">${esc(f.intro)}</p>` : ''}<form id="mform" data-id="${esc(id)}">${f.questions.map((q, i) => `${q.sec ? `<h3 class="fsec">${esc(q.sec)}</h3>` : ''}<fieldset><legend>${i + 1}. ${esc(q.q)}</legend>${q.type === 'rate' ? `<div class="lk">${(f.scale || ['มากที่สุด', 'มาก', 'ปานกลาง', 'น้อย', 'น้อยที่สุด']).map((t, i) => [5 - i, esc(t)]).map(([n, t]) => `<label><input type="radio" name="${esc(q.id)}" value="${n}" required ${prev[q.id] === n ? 'checked' : ''}><span><b>${n}</b>${t}</span></label>`).join('')}</div>` : q.type === 'choice' ? q.options.map(o => `<label class="switch"><input type="radio" name="${esc(q.id)}" value="${esc(o)}" required ${prev[q.id] === o ? 'checked' : ''}>${esc(o)}</label>`).join('') : `<textarea name="${esc(q.id)}" maxlength="1000" aria-label="${esc(q.q)}">${esc(prev[q.id] || '')}</textarea>`}</fieldset>`).join('')}<button class="btn">ส่งแบบประเมิน</button></form></div>`;
    },
    // เมนูของฉัน รายการเดียวกับหน้า “ฉัน” ของ SRA
    me() {
      const m = get(), T = Train.mine(), row = (ic, t, s, u) => UI.li(ic, t, s, '<span class="go" aria-hidden="true">›</span>', `href="${u}"`, 'a'), f = items('forms').filter(x => x.open), left = f.filter(x => !T.forms.includes(x.id)).length;
      return `${m ? `<div class="card mecard"><span class="av" aria-hidden="true">${esc((m.name || '?').replace(/^(นาย|นางสาว|นาง|ด\.ต\.|ส\.ต\.[ตทอ]\.|จ\.ส\.ต\.|ร\.ต\.[ตทอ]\.|พ\.ต\.[ตทอ]\.)\s*/, '').slice(0, 1))}</span><div><h2>${esc(m.name)}</h2><p class="meta">${esc([m.unit, m.kind].filter(Boolean).join(' · '))}</p></div></div>` : ''}
${UI.tiles([['นาทีฝึก', T.min.toLocaleString(), 'นาที'], ['ผ่านหน่วย', T.stamps, '/' + T.units.length], ['ภารกิจ', T.missions, '/' + T.missionsAll], ['คลินิก', T.clinic.open.length, 'จุดที่กำลังแก้']])}
<div class="list">${m ? row('📊', 'รายงานของฉัน', 'ผลสอบ ประวัติการใช้งาน พิมพ์เป็น PDF ได้', '#report') : ''}${row('📝', 'แบบประเมิน', left ? `ยังไม่ตอบ ${left} ชุด` : f.length ? 'ตอบครบแล้ว' : 'ยังไม่มีชุดที่เปิด', '#forms')}${row('🏁', 'แบบวัด 100 คะแนน', 'ก่อนเรียน หลังเรียน และซ้อม', '#exam')}${row('🗓️', 'กำหนดการอบรม', 'วันอบรมของแต่ละหน่วยงาน', '#schedule')}${row('📅', 'กิจกรรม', 'ลงชื่อเข้าร่วม และดาวน์โหลดไฟล์', '#activities')}${row('🎬', 'สื่อและเอกสาร', 'หนังสือ วิดีโอ และเอกสาร', '#library')}${row('🔎', 'ค้นคำศัพท์', 'ค้นได้ทั้งคำไทยและคำมลายูถิ่น', '#dictionary')}${row('✏️', 'คลังคำของฉัน', 'จดคำที่ได้ยินจากพื้นที่', '#mywords')}${row('📘', 'คู่มือการเรียน', 'วิธีเรียน เป้าหมาย สัญลักษณ์ และเอกสารอ้างอิง', '#guide')}</div>
<div class="list">${UI.li('🔠', 'ขนาดตัวอักษร', document.documentElement.classList.contains('big') ? 'ตัวใหญ่' : 'ปกติ', '<span class="pill">เปลี่ยน</span>', 'data-act="bigme"', 'button')}${row('📲', 'ติดตั้งแอป', 'วางไอคอนไว้หน้าจอมือถือ', '#install-help')}${row('🔒', 'นโยบายความเป็นส่วนตัว', '', 'privacy.html')}${row('🧑‍💼', 'สำหรับเจ้าหน้าที่', 'เข้าระบบหลังบ้าน', 'admin.html')}</div>
${m ? '<button class="btn line block" data-act="mout">ออกจากระบบ</button>' : ''}${partners()}`;
    },
    report() {
      const m = get(); if (!m) return needLogin('รายงานของฉัน');
      loadMine();
      const r = mine && mine !== 'wait' ? mine : null;
      return `<div class="wrap"><div class="acts noprint" style="margin-bottom:12px"><button class="btn small" data-act="print">🖨️ พิมพ์ / บันทึก PDF</button></div><h2>${esc(m.name)}</h2><p class="meta">${esc([m.unit, m.kind].filter(Boolean).join(', '))}</p>${r ? Report.html(r) : merr ? `<p class="cerr">${esc(merr)}</p><button class="btn small" data-act="mretry">ลองอีกครั้ง</button>` : '<p class="empty">กำลังโหลดรายงาน…</p>'}</div>`;
    },
  };

  const acts = {
    ioshelp() { helpOpen = !helpOpen; },
    copylink() { const u = location.origin + '/'; (navigator.clipboard?.writeText(u) || Promise.reject()).then(() => Core.toast('คัดลอกลิงก์แล้ว'), () => prompt('คัดลอกลิงก์นี้', u)); },
    mtab(d) { tabReg = !!d.i; document.activeElement?.blur(); gate(); },
    mout() { if (confirm('ออกจากระบบสมาชิกบนเครื่องนี้หรือไม่')) { const m = get(); flush().finally(() => { Store.api('memberLogout', { member: m.token }).catch(() => {}); drop(); location.hash = '#home'; }); } },
    bigme() { document.activeElement?.blur(); const b = !document.documentElement.classList.contains('big'); document.documentElement.classList.toggle('big', b); LS.set('big', b); redraw(); },
    mretry() { mine = null; merr = ''; redraw(); },
    print() { window.print(); },
    adone(d) { Train.add('mission', 'act:' + d.id, d.off ? { off: 1 } : { on: 1 }); Core.toast(d.off ? 'ยกเลิกแล้ว' : 'บันทึกว่าทำเสร็จแล้ว'); redraw(); },
    join(d) { log('join', d.id); LS.set('joined', [...LS.get('joined', []), get().id + d.id]); Core.toast('ลงชื่อเข้าร่วมแล้ว'); flush(); redraw(); },
    opened(d) { log('open', d.id); },
  };
  document.addEventListener('submit', async e => {
    const f = e.target; if (!['mreg', 'mlog', 'mform'].includes(f.id)) return; e.preventDefault();
    const b = f.querySelector('button.btn'); b.disabled = true;
    try {
      if (f.id === 'mform') {
        const a = {}; new FormData(f).forEach((v, k) => a[k] = v); await Store.api('respond', { member: get().token, form: f.dataset.id, answers: a });
        Core.toast('ส่งแบบประเมินแล้ว ขอบคุณครับ'); mine = null; Train.pull(true); location.hash = '#forms';
      } else {
        const v = i => $('#' + i)?.value || '';
        const r = await Store.api(f.id === 'mreg' ? 'register' : 'memberLogin', { phone: v('mphone'), pin: v('mpin'), name: v('mname'), unit: v('munit'), kind: v('mkind'), consent: $('#mok')?.checked });
        keep(r.member);
      }
    } catch (x) { if (x.code === 'member') drop(); else if ($('#merr') && f.id !== 'mform') $('#merr').textContent = x.message; else Core.toast(x.message); }
    b.disabled = false;
  });
  addEventListener('online', flush);
  addEventListener('pagehide', flush);
  return { installBox, get, log, flush, view, visit, gate, partners, pages, acts, fileLink, onDraw: f => redraw = f };
})();
