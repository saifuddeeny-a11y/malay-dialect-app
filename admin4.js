// หลังบ้านส่วนสื่อและกิจกรรม: อัปโหลดแล้วบันทึกให้ทันที ผู้เรียนเห็นเมื่อเปิดแอปครั้งถัดไป
const Admin4 = ({ redraw, guard, confirm2, csv, openLesson }) => {
  const toast = Core.toast, clone = o => JSON.parse(JSON.stringify(o)), MB = 1048576, MAX = 50 * MB;
  const gas = () => Store.mode === 'gas';
  let f = '', who = null, rows = null, done = [], err = '', busy = false;
  const doc = k => { const d = clone(Core.C(k) || {}); d.items ||= []; return d; };
  // แก้จากข้อมูลล่าสุดเสมอ ถ้ามีผู้ดูแลอีกคนบันทึกไปก่อน จะโหลดของใหม่แล้วแก้ซ้ำให้หนึ่งครั้ง
  async function change(k, fn) {
    const go = async () => { const d = k.startsWith('lesson-') ? clone(Core.C(k)) : doc(k); fn(d); await Store.save(k, d); Core.setOver(k, d); };
    try { await go(); } catch (e) { if (e.code !== 'conflict') throw e; await Store.refresh(); await go(); }
  }
  const lessonName = id => { const l = Core.lessons().find(x => x.id === id); return l ? (l.code || l.order) + ' ' + l.title : ''; };
  const lessonSel = (v, empty) => `<select name="lesson">${empty ? `<option value="">${empty}</option>` : ''}${Core.lessons().map(l => `<option value="${esc(l.id)}" ${l.id === v ? 'selected' : ''}>${esc(lessonName(l.id))}</option>`).join('')}</select>`;
  const sel = (name, o, v) => `<select name="${name}">${Object.entries(o).map(([k, t]) => `<option value="${k}" ${k === (v || '') ? 'selected' : ''}>${esc(Array.isArray(t) ? t.join(' ') : t)}</option>`).join('')}</select>`;
  const sw = (name, t, on) => `<label class="switch"><input type="checkbox" name="${name}" ${on ? 'checked' : ''}>${t}</label>`;
  const units = v => `<details class="who" ${v?.length ? 'open' : ''}><summary>ใครเห็นได้บ้าง <span class="meta">${v?.length ? v.length + ' หน่วยงาน' : 'ทุกหน่วยงาน'}</span></summary><p class="meta">ไม่ติ๊กเลย = ทุกหน่วยงาน</p>${(Core.site().units || []).map(u => `<label class="switch"><input type="checkbox" name="units" value="${esc(u)}" ${v?.includes(u) ? 'checked' : ''}>${esc(u)}</label>`).join('')}</details>`;
  const picked = (form, n) => [...form.querySelectorAll(`[name="${n}"]:checked`)].map(x => x.value);
  const drop = (name, text, accept, many) => `<label class="drop">${I.file}<b>${text}</b><span class="meta" data-files>ไฟล์ละไม่เกิน 50 MB</span><input type="file" data-f="${name}" ${accept ? `accept="${accept}"` : ''} ${many ? 'multiple' : ''}></label>`;
  const filesOf = (form, n) => [...(form.querySelector(`[data-f="${n}"]`)?.files || [])];
  const link = v => { v = v.trim(); if (v && !/^https?:\/\//i.test(v)) v = 'https://' + v; v = v.replace(/^http:/i, 'https:'); if (v) { try { new URL(v); } catch { throw new Error('ลิงก์ไม่ถูกต้อง'); } } return v; };
  // แสดงชื่อไฟล์ที่เลือก และเตือนก่อนอัปโหลด
  const wire = form => form.addEventListener('change', e => {
    const i = e.target; if (!i.dataset.f) return; const a = [...i.files], big = a.find(x => x.size > MAX && !x.type.startsWith('image/')), out = i.parentElement.querySelector('[data-files]');
    out.textContent = big ? `${big.name} ใหญ่ ${Math.round(big.size / MB)} MB เกินกำหนด ให้อัปขึ้น YouTube แล้ววางลิงก์แทน` : a.length ? a.map(x => `${x.name} (${x.size < MB ? Math.max(1, Math.round(x.size / 1024)) + ' KB' : (x.size / MB).toFixed(1) + ' MB'})`).join(', ') + (a.some(x => /\.mov$/i.test(x.name)) ? ' · ไฟล์ .mov บางไฟล์เปิดบน Android ไม่ได้ ใช้ MP4 หรือ YouTube จะแน่นอนกว่า' : '') : 'ไฟล์ละไม่เกิน 50 MB';
    out.classList.toggle('over', !!big);
  });
  // ย่อรูปจากกล้องให้พอดีจอก่อนส่ง หน้าผู้เรียนจะได้ไม่หน่วง
  async function shrink(file) {
    if (!file.type.startsWith('image/') || file.type === 'image/gif') return file;
    const url = URL.createObjectURL(file);
    try {
      const im = new Image(); im.src = url; await im.decode(); const s = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight));
      if (s === 1 && file.size < 500 * 1024 && /png|jpe?g|webp/.test(file.type)) return file;
      const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
      const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .85)); return b ? new File([b], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : file;
    } catch { return file; } finally { URL.revokeObjectURL(url); }
  }
  async function send(form, list) {
    const e = form.querySelector('.cerr[role]'), out = [];
    try {
      for (const [i, raw] of list.entries()) {
        const file = await shrink(raw); if (file.size > MAX) throw new Error(`${raw.name} ใหญ่เกิน 50 MB ให้อัปขึ้น YouTube แล้ววางลิงก์แทน`);
        const say = n => { e.innerHTML = `<span class="up">กำลังอัปโหลด ${list.length > 1 ? `ไฟล์ที่ ${i + 1}/${list.length} ` : ''}${n}%<i style="width:${n}%"></i></span>`; }; say(0);
        out.push({ url: await Store.upload(file, say), name: raw.name.slice(0, 120), size: file.size });
      }
    } catch (x) { out.forEach(o => wipe(o.url)); throw x; }
    e.textContent = 'กำลังบันทึก…'; return out;
  }
  const wipe = url => { if (gas() && safeUrl(url)) Store.admin('deleteFile', { url }).catch(() => {}); };
  const once = fn => async (v, form) => { if (busy) throw new Error('รอให้รายการก่อนหน้าเสร็จก่อน'); busy = true; try { await fn(v, form); redraw(); } finally { busy = false; } };

  /* ---------- สื่อ ---------- */
  const ACCEPT = { video: 'video/mp4,video/quicktime,video/webm', poster: 'image/jpeg,image/png,image/webp,image/gif', audio: 'audio/mpeg,audio/mp4,.mp3,.m4a', dialog: '.pdf,.doc,.docx,.mp3,.m4a,.mp4,.mov,.jpg,.jpeg,.png', doc: '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,.jpg,.jpeg,.png' };
  const HEAD = { video: 'อัปโหลดวิดีโอ', poster: 'อัปโหลดโปสเตอร์หรือรูป', audio: 'อัปโหลดไฟล์เสียง', dialog: 'อัปโหลดไฟล์บทสนทนา', doc: 'อัปโหลดเอกสารหรือสไลด์', link: 'เพิ่มลิงก์' };
  const typeOf = (k, name) => k !== 'doc' ? k : /\.pptx?$/i.test(name) ? 'slide' : 'doc';
  function mediaForm(kind, x) {
    const up = !x && ACCEPT[kind];
    UI.sheet(x ? 'แก้ไขสื่อ' : HEAD[kind], `${up ? drop('file', 'แตะเพื่อเลือกไฟล์', ACCEPT[kind], true) : ''}${!x || !/\/app-files\//.test(x.url) ? UI.fld(up ? (kind === 'video' ? 'หรือวางลิงก์ YouTube (แนะนำสำหรับคลิปยาว)' : 'หรือวางลิงก์') : 'ลิงก์', `<input name="url" inputmode="url" autocapitalize="off" placeholder="https://" value="${esc(x?.url || '')}">`) : ''}
${UI.fld('ชื่อที่ผู้เรียนเห็น', `<input name="title" maxlength="150" value="${esc(x?.title || '')}" placeholder="${up ? 'เว้นว่างเพื่อใช้ชื่อไฟล์' : ''}">`)}${x || kind === 'link' ? UI.fld('ชนิด', sel('type', Media.KIND, x?.type || 'link')) : ''}${UI.fld('คำอธิบาย (ไม่บังคับ)', `<textarea name="note" maxlength="1000" rows="2">${esc(x?.note || '')}</textarea>`)}${UI.fld('แสดงในบทเรียน', lessonSel(x?.lesson, 'ไม่ผูกกับบทเรียน'))}${sw('show', 'แสดงให้ผู้เรียนเห็น', !x?.hide)}${sw('pin', 'ปักหมุดบนหน้าแรก', x?.pin)}${units(x?.units)}`,
      once(async (v, form) => {
        const files = filesOf(form, 'file'), url = v.url == null ? x?.url : link(v.url), base = { note: v.note.trim(), lesson: v.lesson, hide: !v.show, pin: !!v.pin, units: picked(form, 'units') };
        if (!files.length && !url) throw new Error(up ? 'เลือกไฟล์ หรือวางลิงก์ก่อน' : 'ใส่ลิงก์ก่อน');
        if (x) { if (!v.title.trim()) throw new Error('ใส่ชื่อก่อนบันทึก'); await change('media', d => { const o = d.items.find(y => y.id === x.id); if (!o) throw new Error('สื่อนี้ถูกลบไปแล้ว'); Object.assign(o, base, { title: v.title.trim(), url, type: v.type }); }); return toast('บันทึกแล้ว'); }
        if (!files.length && !v.title.trim()) throw new Error('ใส่ชื่อที่ผู้เรียนเห็น');
        const sent = files.length ? await send(form, files) : [], at = Date.now(), t = v.title.trim(), nameOf = n => n.replace(/\.\w+$/, '');
        const add = sent.length ? sent.map((s, i) => ({ id: uidNew(), type: typeOf(kind, s.name), title: t ? (sent.length > 1 ? `${t} ${i + 1}` : t) : nameOf(s.name), url: s.url, size: s.size, at: at + i, ...base })) : [{ id: uidNew(), type: v.type || kind, title: t, url, at, ...base }];
        try { await change('media', d => { d.items.unshift(...add); }); } catch (e) { sent.forEach(s => wipe(s.url)); throw e; }
        toast(base.hide ? 'บันทึกแล้ว ยังซ่อนอยู่' : `เพิ่ม ${add.length} รายการแล้ว ผู้เรียนเห็นได้ทันที`);
      }), { wire });
  }
  // บทสนทนาพิมพ์เอง: บรรทัดละประโยค สลับผู้พูดให้อัตโนมัติ
  function parse(t) {
    let who = 'B'; const out = [];
    t.split('\n').map(s => s.trim()).filter(Boolean).forEach((s, i) => { const m = /^([12])\s*[:.)]\s*(.*)$/.exec(s); if (m) s = m[2]; const p = s.split(/\s*(?:=|\t|\|)\s*/).map(y => y.trim()); if (p.length < 2 || !p[0] || !p[1]) throw new Error(`บรรทัดที่ ${i + 1} ต้องเป็น คำมลายูถิ่น = คำแปลไทย`); who = m ? (m[1] === '1' ? 'A' : 'B') : who === 'A' ? 'B' : 'A'; out.push({ id: uidNew(), r: who, ml: p[0], th: p.slice(1).join(' = ') }); });
    if (out.length < 2) throw new Error('ใส่อย่างน้อย 2 ประโยค'); return out;
  }
  function talkForm() {
    UI.sheet('เพิ่มบทสนทนา', `<button type="button" class="btn small line" data-act="mnew" data-id="dialog" style="margin-bottom:14px">${I.file}มีเป็นไฟล์อยู่แล้ว อัปโหลดไฟล์แทน</button>${UI.fld('อยู่ในบทเรียน', lessonSel())}${UI.fld('ชื่อบทสนทนา', '<input name="title" maxlength="120" required placeholder="เช่น ถามทางที่ตลาด">')}<div class="grid2 g2k">${UI.fld('ผู้พูดคนที่ 1', '<input name="a" maxlength="40" value="เจ้าหน้าที่" required>')}${UI.fld('ผู้พูดคนที่ 2', '<input name="b" maxlength="40" value="ชาวบ้าน" required>')}</div>${UI.fld('บทพูด บรรทัดละหนึ่งประโยค', '<textarea name="lines" rows="7" required placeholder="คำมลายูถิ่น = คำแปลไทย&#10;คำมลายูถิ่น = คำแปลไทย"></textarea>')}<p class="meta">สลับผู้พูดให้อัตโนมัติ ถ้าคนเดิมพูดต่อ ให้ขึ้นต้นบรรทัดด้วย 1: หรือ 2: ผู้เรียนใช้ฝึกบทบาทสมมติได้ทันที และอัดเสียงเพิ่มได้ในบทเรียน</p>`,
      once(async v => { const lines = parse(v.lines), d0 = { id: uidNew(), title: v.title.trim(), a: v.a.trim(), b: v.b.trim(), at: Date.now(), lines }; await change('lesson-' + v.lesson, d => { d.dialogs.push(d0); }); toast('เพิ่มบทสนทนาแล้ว'); }));
  }
  const talks = () => Core.lessons().flatMap(l => l.dialogs.filter(d => d.at).map(d => ({ d, l }))).sort((a, b) => b.d.at - a.d.at);
  const date = t => t ? new Date(t).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' }) : '';
  const item = (pic, title, sub, pills, acts) => `<li class="mrow"><span class="pic">${pic}</span><div class="tx"><b>${esc(title)}</b><p class="meta">${sub}</p><p>${pills}</p></div><div class="acts">${acts}</div></li>`;
  const seen = x => `${x.hide ? '<span class="pill warn">ซ่อนอยู่</span>' : '<span class="pill ok">ผู้เรียนเห็น</span>'}${x.pin ? ' <span class="pill">📌 หน้าแรก</span>' : ''}${x.units?.length ? ` <span class="pill">${x.units.length} หน่วยงาน</span>` : ''}`;
  const b = (act, id, t, x = '') => `<button type="button" class="btn small line" data-act="${act}" data-id="${esc(id)}" ${x}>${t}</button>`;
  const NEW = [['video', '🎬', 'วิดีโอ'], ['poster', '🖼️', 'โปสเตอร์ รูป'], ['talk', '💬', 'บทสนทนา'], ['doc', '📄', 'เอกสาร สไลด์'], ['audio', '🎧', 'ไฟล์เสียง'], ['link', '🔗', 'ลิงก์']];
  const buttons = () => `<div class="newg">${NEW.map(([k, e, t]) => `<button type="button" data-act="mnew" data-id="${k}"><span aria-hidden="true">${e}</span>${t}</button>`).join('')}</div>`;
  const tabs = cur => `<nav class="sub" aria-label="สื่อและกิจกรรม">${[['media', 'สื่อ'], ['activities', 'กิจกรรม']].map(([k, t]) => `<a href="#backoffice-${k}" ${k === cur ? 'aria-current="page"' : ''}>${t}</a>`).join('')}</nav>`;
  function media() {
    const all = [...Media.items('media')].sort(Media.order), tk = talks(), ks = Object.keys(Media.KIND).filter(k => all.some(x => x.type === k) || (k === 'dialog' && tk.length)), cur = ks.includes(f) ? f : '', a = all.filter(x => !cur || x.type === cur), used = all.reduce((n, x) => n + (x.size || 0), 0);
    return `${tabs('media')}<div class="card"><h2>อัปโหลดสื่อใหม่</h2><p class="meta">เลือกชนิด แล้วเลือกไฟล์จากเครื่องหรือวางลิงก์</p>${buttons()}</div>
<div class="between"><h2 class="sec">สื่อทั้งหมด ${all.length + tk.length} รายการ</h2>${used ? `<span class="meta">ใช้ที่เก็บไฟล์ ${(used / MB).toFixed(1)} MB</span>` : ''}</div><div class="chips" role="group" aria-label="ชนิดสื่อ">${[['', 'ทั้งหมด'], ...ks.map(k => [k, Media.KIND[k].join(' ')])].map(([k, t]) => `<button data-act="mfilter" data-id="${k}" aria-pressed="${cur === k}">${t}</button>`).join('')}</div>
<ul class="mrows">${!cur || cur === 'dialog' ? tk.map(({ d, l }) => item('<span class="ph">💬</span>', d.title, esc(`บทสนทนา ${d.lines.length} ประโยค · ${lessonName(l.id)} · ${date(d.at)}`), '<span class="pill ok">ผู้เรียนเห็น</span>', `${b('mtalk', l.id, 'แก้หรืออัดเสียง')}${b('mtalkdel', d.id, 'ลบ', `data-l="${esc(l.id)}"`)}`)).join('') : ''}${a.map(x => item(Media.thumb(x), x.title, esc([Media.kind(x)[1], lessonName(x.lesson), date(x.at)].filter(Boolean).join(' · ')), seen(x), `${b('medit', x.id, 'แก้ไข')}${b('mhide', x.id, x.hide ? 'แสดง' : 'ซ่อน')}${b('mdelm', x.id, 'ลบ')}`)).join('')}</ul>${all.length + tk.length ? '' : '<div class="card empty">ยังไม่มีสื่อ</div>'}${Media.kit().length ? `<h2 class="sec">ชุดสื่อของหลักสูตร</h2><div class="card"><p>มากับแอป ${Media.kit().length} รายการ: วิดีโอ 48 ตอน สไลด์ คู่มือ และการ์ดของทั้ง 3 เล่ม ไฟล์อยู่ใน Google Drive ผู้เรียนจะเปิดได้เมื่อไฟล์ยังแชร์แบบ “ทุกคนที่มีลิงก์”</p><p><a href="index.html#library" target="_blank" rel="noopener">ดูแบบที่ผู้เรียนเห็น</a></p></div>` : ''}`;
  }

  /* ---------- กิจกรรม ---------- */
  const forms = () => Core.C('forms')?.items || [];
  function activityForm(x) {
    UI.sheet(x ? 'แก้ไขกิจกรรม' : 'สร้างกิจกรรม', `${UI.fld('ชื่อกิจกรรม', `<input name="title" maxlength="150" required value="${esc(x?.title || '')}">`)}${UI.fld('ประเภท', sel('kind', Media.ACT, x?.kind || 'train'))}<div class="grid2 g2k">${UI.fld('เริ่ม', `<input type="date" name="start" value="${esc(x?.start || '')}">`)}${UI.fld('ถึง', `<input type="date" name="end" value="${esc(x?.end || '')}">`)}${UI.fld('เวลา', `<input name="time" maxlength="40" placeholder="09.00–12.00 น." value="${esc(x?.time || '')}">`)}${UI.fld('สถานที่', `<input name="place" maxlength="100" value="${esc(x?.place || '')}">`)}</div>${UI.fld('รายละเอียด', `<textarea name="detail" maxlength="3000" rows="4">${esc(x?.detail || '')}</textarea>`)}
${safeUrl(x?.poster) ? `<div class="have"><img src="${esc(x.poster)}" alt="โปสเตอร์ปัจจุบัน">${sw('nopic', 'เอาโปสเตอร์นี้ออก')}</div>` : ''}${drop('poster', x?.poster ? 'เปลี่ยนโปสเตอร์' : 'ใส่โปสเตอร์', ACCEPT.poster)}${(x?.files || []).map((y, i) => `<label class="switch"><input type="checkbox" name="keep" value="${i}" checked>${esc(y.name)}</label>`).join('')}${drop('files', 'แนบวิดีโอ เสียง หรือเอกสาร', '', true)}
<h3 style="margin:14px 0 8px">ให้ผู้เรียนทำอะไร</h3>${UI.fld('บทเรียนที่เกี่ยวข้อง', lessonSel(x?.lesson, 'ไม่ผูกกับบทเรียน'))}${UI.fld('ปุ่มเริ่มทำ', sel('go', { '': 'ไม่มีปุ่ม', ...Media.GO }, x?.go))}${UI.fld('แบบประเมิน', sel('form', { '': 'ไม่มี', ...Object.fromEntries(forms().map(y => [y.id, y.title + (y.open ? '' : ' (ปิดอยู่)')])) }, x?.form))}${UI.fld('ลิงก์ภายนอก (ถ้ามี)', `<input name="link" inputmode="url" autocapitalize="off" placeholder="https://" value="${esc(x?.link || '')}">`)}${sw('signup', 'ให้กดลงชื่อเข้าร่วม', x ? x.signup : true)}${sw('done', 'ให้กด “ทำเสร็จแล้ว”', x?.done)}${sw('show', 'แสดงให้ผู้เรียนเห็น', !x?.hide)}${sw('pin', 'แสดงเป็นอันดับแรก', x?.pin)}${units(x?.units)}`,
      once(async (v, form) => {
        const t = v.title.trim(); if (!t) throw new Error('ใส่ชื่อกิจกรรมก่อน'); if (v.start && v.end && v.end < v.start) throw new Error('วันสิ้นสุดต้องไม่ก่อนวันเริ่ม'); if (v.go === 'lesson' && !v.lesson) throw new Error('เลือกบทเรียนที่ต้องการให้เปิด');
        const url = link(v.link), pf = filesOf(form, 'poster'), ff = filesOf(form, 'files'), sent = pf.length + ff.length ? await send(form, [...pf, ...ff]) : [], poster = pf.length ? sent.shift().url : v.nopic ? '' : x?.poster || '', keep = picked(form, 'keep').map(i => x.files[+i]);
        const o = { title: t, kind: v.kind, start: v.start, end: v.end, time: v.time.trim(), place: v.place.trim(), detail: v.detail.trim(), poster, files: [...keep, ...sent], lesson: v.lesson, go: v.go, form: v.form, link: url, signup: !!v.signup, done: !!v.done, hide: !v.show, pin: !!v.pin, units: picked(form, 'units') };
        try { await change('activities', d => { if (!x) return d.items.unshift({ id: uidNew(), at: Date.now(), ...o }); const c = d.items.find(y => y.id === x.id); if (!c) throw new Error('กิจกรรมนี้ถูกลบไปแล้ว'); Object.assign(c, o); }); }
        catch (e) { if (pf.length) wipe(poster); sent.forEach(s => wipe(s.url)); throw e; }
        if (x) { if (x.poster && x.poster !== poster) wipe(x.poster); (x.files || []).filter(y => !keep.includes(y)).forEach(y => wipe(y.url)); }
        toast(o.hide ? 'บันทึกแล้ว ยังซ่อนอยู่' : 'บันทึกแล้ว ผู้เรียนเห็นได้ทันที');
      }), { wire });
  }
  function people(a) {
    if (err) return `<p class="warn">${esc(err)}</p>`; if (!rows) return '<p class="empty">กำลังโหลด…</p>';
    const ul = l => l.length ? `<ul class="plain">${l.map(r => `<li><span>${esc(r.user?.name || '(ลบแล้ว)')} <small>${esc(r.user?.unit || '')}</small></span><span>${esc(fmtDate(r.at))}</span></li>`).join('')}</ul>` : '<p class="meta">ยังไม่มี</p>';
    return `<li class="card"><div class="between"><h3>${esc(a.title)}</h3>${rows.length + done.length ? `<button type="button" class="btn small line" data-act="acsvj">ดาวน์โหลด CSV</button>` : ''}</div><h3>ลงชื่อ ${rows.length} คน</h3>${ul(rows)}${a.done ? `<h3 style="margin-top:12px">ทำเสร็จแล้ว ${done.length} คน</h3>${ul(done)}` : ''}</li>`;
  }
  function activities() {
    const a = [...Media.items('activities')].sort(Media.order);
    return `${tabs('activities')}<button type="button" class="btn block" data-act="anewact" style="margin-bottom:14px">＋ สร้างกิจกรรม</button>${a.length ? `<ul class="mrows">${a.map(x => item(Media.pic(x), x.title, esc([Media.act(x)[1], Media.when(x), x.place].filter(Boolean).join(' · ')), `${Media.pill(x)} ${seen(x)}`, `${b('aeditact', x.id, 'แก้ไข')}${b('ahide', x.id, x.hide ? 'แสดง' : 'ซ่อน')}${b('awho', x.id, who === x.id ? 'ปิดรายชื่อ' : 'รายชื่อ')}${b('adelact', x.id, 'ลบ')}`) + (who === x.id ? people(x) : '')).join('')}</ul>` : '<div class="card empty">ยังไม่มีกิจกรรม กด “สร้างกิจกรรม” แล้วกิจกรรมจะขึ้นหน้าแรกของผู้เรียน</div>'}`;
  }
  const get = (k, id) => Media.items(k).find(x => x.id === id);
  const flip = (k, id) => guard(async () => { let h; await change(k, d => { const x = d.items.find(y => y.id === id); if (x) h = x.hide = !x.hide; }); redraw(); toast(h ? 'ซ่อนจากผู้เรียนแล้ว' : 'ผู้เรียนเห็นแล้ว'); });
  const drop1 = (k, id, el) => confirm2(el, () => guard(async () => { const x = get(k, id); await change(k, d => { d.items = d.items.filter(y => y.id !== id); }); [x?.url, x?.poster, ...(x?.files || []).map(y => y.url)].forEach(u => u && wipe(u)); redraw(); toast('ลบแล้ว'); }));
  return {
    media, activities, buttons,
    enter() { who = rows = null; done = []; err = ''; },
    acts: {
      mnew(d) { d.id === 'talk' ? talkForm() : mediaForm(d.id); }, medit(d) { const x = get('media', d.id); if (x) mediaForm(x.type, x); }, mhide(d) { flip('media', d.id); }, mdelm(d, el) { drop1('media', d.id, el); }, mfilter(d) { f = d.id; redraw(); },
      mtalk(d) { openLesson(d.id); }, mtalkdel(d, el) { confirm2(el, () => guard(async () => { await change('lesson-' + d.l, x => { x.dialogs = x.dialogs.filter(y => y.id !== d.id); }); redraw(); toast('ลบแล้ว'); })); },
      anewact() { activityForm(); }, aeditact(d) { const x = get('activities', d.id); if (x) activityForm(x); }, ahide(d) { flip('activities', d.id); }, adelact(d, el) { drop1('activities', d.id, el); },
      async awho(d) { if (who === d.id) { who = null; return redraw(); } who = d.id; rows = null; done = []; err = ''; redraw(); try { const r = gas() ? await Store.admin('joins', { ref: d.id }) : { rows: [], done: [] }; if (who !== d.id) return; rows = r.rows; done = r.done || []; } catch (e) { err = e.message; } redraw(); },
      acsvj() { const at = new Map(done.map(r => [r.user?.id, r.at])), m = new Map([...rows, ...done].map(r => [r.user?.id, r.user])), sign = new Map(rows.map(r => [r.user?.id, r.at])); csv('malay-activity-' + dayKey() + '.csv', [['ชื่อ–สกุล', 'หน่วยงาน', 'เบอร์โทร', 'ลงชื่อเมื่อ', 'ทำเสร็จเมื่อ'], ...[...m].filter(([, u]) => u).map(([id, u]) => [u.name, u.unit, u.phone, sign.has(id) ? fmtDate(sign.get(id)) : '', at.has(id) ? fmtDate(at.get(id)) : ''])]); },
    },
  };
};
