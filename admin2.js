// หลังบ้านส่วนสมาชิก: แดชบอร์ด ผู้เรียน กิจกรรม แบบประเมิน และการอัปโหลดไฟล์
const Admin2 = (x) => {
  const { inp, field, del, save, mark, redraw, draw, guard, set, at, confirm2 } = x, toast = Core.toast;
  let dash = null, list = null, who = null, person = null, q = '', unit = '', ans = null, ansForm = null, err = '';
  const gas = () => Store.mode === 'gas';
  const offline = '<p class="empty">ส่วนนี้ใช้ได้บนเว็บจริงที่เชื่อมฐานข้อมูลแล้ว</p>';
  const wait = () => err ? `<p class="warn">${esc(err)}</p><button class="btn small" data-act="mreload">ลองอีกครั้ง</button>` : '<p class="empty">กำลังโหลด…</p>';
  const uploading = new Set();
  const upBtn = (path, label, accept = '') => `<label class="btn small line" style="cursor:pointer">${I.file}<span>${label}</span><input type="file" data-up="${path}" ${accept ? `accept="${accept}"` : ''} hidden></label>`;
  async function load(f) { err = ''; try { await f(); } catch (e) { err = e.message; if (e.code === 'auth') return draw(); } redraw(); }
  const num = v => v == null ? '–' : v;
  const csv = (name, rows) => { const c = v => { v = String(v ?? ''); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }; return guard(() => Store.saveFile(name, '\ufeff' + rows.map(r => r.map(c).join(',')).join('\r\n'), 'text/csv')); };

  function dashboard() {
    if (!gas()) return '';
    if (!dash) return `<section class="box"><h2>การใช้งาน</h2>${wait()}</section>`;
    const max = Math.max(1, ...dash.daily.map(d => d.n)), day = d => new Date(d + 'T00:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
    return `<section class="box"><h2>การใช้งาน</h2><div class="nums rep">${[[dash.members, 'สมาชิก'], [dash.today, 'เข้าใช้วันนี้'], [dash.week, 'เข้าใช้ใน 7 วัน'], [dash.tests, 'ครั้งที่สอบ'], [dash.avg == null ? '–' : dash.avg + '%', 'คะแนนเฉลี่ย'], [dash.pass == null ? '–' : dash.pass + '%', 'อัตราผ่าน']].map(([v, t]) => `<div><b>${esc(v)}</b><span>${t}</span></div>`).join('')}</div>
<h3>ผู้เข้าใช้รายวัน 14 วันล่าสุด</h3><div class="ucols" role="img" aria-label="${esc(dash.daily.map(d => day(d.day) + ' ' + d.n + ' คน').join(', '))}">${dash.daily.map(d => `<div title="${esc(day(d.day))} ${d.n} คน"><b>${d.n || ''}</b><i style="height:${d.n / max * 100}%"></i><small>${esc(day(d.day).split(' ')[0])}</small></div>`).join('')}</div></section>
<section class="box"><h2>แยกตามหน่วยงาน</h2>${dash.units.length ? `<div class="scroll"><table><thead><tr><th>หน่วยงาน</th><th>สมาชิก</th><th>ใช้ใน 7 วัน</th><th>เคยสอบ</th><th>คะแนนสูงสุดเฉลี่ย</th></tr></thead><tbody>${dash.units.map(u => `<tr><td>${esc(u.unit)}</td><td>${u.members}</td><td>${u.active}</td><td>${u.tested}</td><td>${u.best == null ? '–' : u.best + '%'}</td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">ยังไม่มีสมาชิก</p>'}
${dash.views.length ? `<h3 style="margin-top:18px">เนื้อหาที่เปิดบ่อย</h3><ul class="plain">${dash.views.map(v => `<li><span>${esc(Report.name(v.ref))}</span><span>${v.n} ครั้ง</span></li>`).join('')}</ul>` : ''}</section>`;
  }
  const filtered = () => (list || []).filter(m => (!unit || m.unit === unit) && (!q || (m.name + ' ' + m.phone).toLowerCase().includes(q.toLowerCase())));
  const rows = () => filtered().slice(0, 300).map(m => `<tr><td><button class="linkbtn" data-act="mopen" data-id="${esc(m.id)}">${esc(m.name)}</button></td><td data-l="หน่วยงาน">${esc(m.unit)}</td><td data-l="เข้าใช้">${m.logins} ครั้ง</td><td data-l="ฝึก">${m.practices} รอบ</td><td data-l="สอบสูงสุด">${m.best == null ? '–' : m.best + '%'}</td><td data-l="ล่าสุด">${esc(fmtDate(m.last_seen))}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">ไม่พบสมาชิก</td></tr>';
  function members() {
    if (!gas()) return offline;
    if (who) {
      if (!person) return `<button class="btn small line noprint" data-act="mback">กลับไปรายชื่อ</button>${wait()}`;
      const s = person.stats;
      return `<div class="acts noprint"><button class="btn small line" data-act="mback">กลับไปรายชื่อ</button><button class="btn small" data-act="mprint">พิมพ์ / บันทึก PDF</button><button class="btn small line" data-act="mpin">ออก PIN ใหม่</button><button class="btn small line" data-act="mdel">ลบสมาชิกและประวัติ</button></div><div class="wrap" style="padding:0;margin:16px 0 0"><h2>${esc(s.name)}</h2><p class="meta">${esc([s.unit, s.kind, 'โทร ' + s.phone].filter(Boolean).join(', '))}</p>${Report.html(person)}</div>`;
    }
    if (!list) return wait();
    const us = [...new Set(list.map(m => m.unit))].sort();
    return `<div class="acts"><input id="mq" type="search" placeholder="ค้นชื่อหรือเบอร์โทร" aria-label="ค้นชื่อหรือเบอร์โทร" value="${esc(q)}" style="max-width:280px"><select id="munitf" aria-label="กรองตามหน่วยงาน" style="max-width:240px"><option value="">ทุกหน่วยงาน</option>${us.map(u => `<option ${u === unit ? 'selected' : ''}>${esc(u)}</option>`).join('')}</select><button class="btn small" data-act="mcsv">ดาวน์โหลดสรุป CSV</button><button class="btn small line" data-act="mreload">โหลดใหม่</button></div><p class="meta" style="margin-top:10px">สมาชิก ${list.length} คน แตะชื่อเพื่อดูรายงานรายบุคคล</p><div class="scroll"><table class="stack"><thead><tr><th>ชื่อ–สกุล</th><th>หน่วยงาน</th><th>เข้าใช้</th><th>ฝึก</th><th>สอบสูงสุด</th><th>ล่าสุด</th></tr></thead><tbody id="mrows">${rows()}</tbody></table></div>`;
  }

  /* ---------- แบบประเมิน ---------- */
  const forms = () => Core.C('forms')?.items || [];
  const TYPE = { rate: 'ให้คะแนน 1–5', choice: 'เลือกตอบ', text: 'เขียนตอบ' };
  function summary(f) {
    if (!ans) return wait();
    if (!ans.length) return '<p class="empty">ยังไม่มีคำตอบ</p>';
    // ค่าเฉลี่ยรายด้านและภาพรวม แปลผลตามเกณฑ์มาตราส่วน 5 ระดับ
    const secs = []; f.questions.forEach(y => { if (y.sec || !secs.length) secs.push({ t: y.sec || 'ภาพรวม', q: [] }); if (y.type === 'rate') secs.at(-1).q.push(y.id); });
    const per = ids => ans.map(r => ids.map(k => r.answers[k]).filter(Number.isFinite)).filter(a => a.length).map(a => Stats.mean(a)), lv = m => m >= 4.51 ? 'มากที่สุด' : m >= 3.51 ? 'มาก' : m >= 2.51 ? 'ปานกลาง' : m >= 1.51 ? 'น้อย' : 'น้อยที่สุด', row = (t, a, b) => a.length ? `<tr><td>${b ? `<b>${esc(t)}</b>` : esc(t)}</td><td>${Stats.mean(a).toFixed(2)}</td><td>${(Stats.sd(a) ?? 0).toFixed(2)}</td><td>${f.kind === 'ความพึงพอใจ' ? lv(Stats.mean(a)) : ''}</td></tr>` : '';
    const rated = secs.filter(y => y.q.length), sumT = f.questions.some(y => y.sec) && rated.length ? `<div class="tbl"><table class="tb"><thead><tr><th>ด้าน</th><th>ค่าเฉลี่ย</th><th>S.D.</th><th>ระดับ</th></tr></thead><tbody>${rated.map(y => row(y.t, per(y.q))).join('')}${row('ภาพรวม', per(rated.flatMap(y => y.q)), 1)}</tbody></table></div>` : '';
    return `<p>ผู้ตอบ ${ans.length} คน <button type="button" class="btn small line" data-act="fcsv">ดาวน์โหลดคำตอบ CSV</button></p>${sumT}${f.questions.map((qn, i) => { const v = ans.map(r => r.answers[qn.id]).filter(v => v !== undefined && v !== ''); let body;
      if (qn.type === 'rate') { const n = v.length, m = n ? v.reduce((a, b) => a + b, 0) / n : 0, sd = n > 1 ? Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1)) : 0; body = n ? `<p class="meta">ค่าเฉลี่ย ${m.toFixed(2)} ส่วนเบี่ยงเบนมาตรฐาน ${sd.toFixed(2)} (n = ${n})</p><div class="bar v"><i style="width:${m / 5 * 100}%"></i></div>` : '<p class="meta">ยังไม่มีคำตอบ</p>'; }
      else if (qn.type === 'choice') body = `<ul class="plain">${qn.options.map(o => `<li><span>${esc(o)}</span><span>${v.filter(y => y === o).length} คน</span></li>`).join('')}</ul>`;
      else body = `<ul class="plain log">${v.map(t => `<li><span>${esc(t)}</span></li>`).join('') || '<li>ไม่มี</li>'}</ul>`;
      return `<div style="margin:12px 0"><p><strong>${i + 1}. ${esc(qn.q)}</strong></p>${body}</div>`; }).join('')}`;
  }
  function formsTab(draft, open) {
    return `<p class="meta">เครื่องมือประเมินออนไลน์ เปิดรับคำตอบแล้วจึงแสดงให้สมาชิก แต่ละคนส่งได้หนึ่งชุด แก้คำตอบได้ ไฟล์ใบประเมินแบบ Word หรือ PDF ให้แนบในกิจกรรมหรือหน้าสื่อ</p>${draft.items.map((f, i) => `<details class="set" data-o="${esc(f.id)}" ${open.has(f.id) ? 'open' : ''}><summary>${esc(f.title || 'แบบประเมินใหม่')} <span class="meta">${f.open ? 'เปิดรับคำตอบ' : 'ปิดอยู่'}</span></summary><div style="padding:6px 0 14px"><label class="switch"><input type="checkbox" data-p="items.${i}.open" ${f.open ? 'checked' : ''}>เปิดรับคำตอบ</label><div class="grid2">${field('ชื่อแบบประเมิน', `items.${i}.title`, f.title, 'maxlength="150"')}${field('ประเภท เช่น ก่อนเรียน ความพึงพอใจ', `items.${i}.kind`, f.kind, 'maxlength="60"')}</div>${field('คำชี้แจง', `items.${i}.intro`, f.intro, 'maxlength="500"')}
${f.questions.map((qn, j) => `<div class="qrow"><div class="wr sc" style="grid-template-columns:150px minmax(0,1fr) auto"><select data-p="items.${i}.questions.${j}.type" data-redraw aria-label="ชนิดคำถาม">${Object.entries(TYPE).map(([k, t]) => `<option value="${k}" ${qn.type === k ? 'selected' : ''}>${t}</option>`).join('')}</select>${inp(`items.${i}.questions.${j}.q`, qn.q, `ข้อ ${j + 1}`)}<div class="tools">${del(`items.${i}.questions.${j}`, 'ลบข้อนี้')}</div></div>${qn.type === 'choice' ? `<textarea data-p="items.${i}.questions.${j}.options" data-lines aria-label="ตัวเลือก บรรทัดละหนึ่งข้อ" placeholder="ตัวเลือก บรรทัดละหนึ่งข้อ">${esc((qn.options || []).join('\n'))}</textarea>` : ''}</div>`).join('')}
<div class="acts" style="margin-top:12px"><button type="button" class="btn small line" data-act="aadd" data-p="items.${i}.questions">เพิ่มคำถาม</button><button type="button" class="btn small" data-act="fsum" data-id="${esc(f.id)}">ดูผลการประเมิน</button>${del('items.' + i, 'ลบแบบประเมินนี้')}</div>${ansForm === f.id ? summary(f) : ''}</div></details>`).join('')}<p style="margin:14px 0"><button class="btn small line" data-act="aadd" data-p="items">เพิ่มแบบประเมิน</button></p>${save()}`;
  }

  const open1 = id => { who = id; person = null; load(async () => { person = await Store.admin('member', { id }); }); redraw(); scrollTo(0, 0); };
  return {
    dashboard, members, forms: formsTab, upBtn, csv,
    // โหลดข้อมูลเมื่อเปิดแท็บ
    after(tab) {
      if (!gas() || err) return;
      if (tab === 'over' && !dash) load(async () => { dash = (await Store.admin('dashboard')).data; });
      if (tab === 'members' && !list && !who) load(async () => { list = (await Store.admin('members')).members; });
    },
    enter() { dash = list = person = ans = null; who = ansForm = null; err = ''; },
    newItem(tab, p, id, open) {
      if (p.endsWith('questions')) return { id, type: 'rate', q: '' };
      open.add(id); return { id, title: '', kind: '', intro: '', open: false, questions: [{ id: id + 'q', type: 'rate', q: '' }] };
    },
    clean(k, d) {
      if (k === 'forms') d.items.forEach(f => { f.questions = f.questions.filter(y => y.q.trim()); f.questions.forEach(y => { if (y.type === 'choice') { y.options = [...new Set((y.options || []).map(o => o.trim()).filter(Boolean))]; if (y.options.length < 2) throw new Error('คำถามแบบเลือกตอบต้องมีอย่างน้อย 2 ตัวเลือก'); } }); if (!f.title.trim() || !f.questions.length) throw new Error('แบบประเมินต้องมีชื่อและคำถามอย่างน้อย 1 ข้อ'); });
    },
    // อัปโหลดแล้วใส่ลงช่องที่เลือก
    async upload(el) {
      const f = el.files[0], p = el.dataset.up; if (!f || uploading.has(p)) return;
      const label = el.parentElement.querySelector('span'); uploading.add(p);
      try {
        const url = await Store.upload(f, n => { label.textContent = `กำลังอัปโหลด ${n}%`; });
        set(p, url);
        toast('อัปโหลดแล้ว กดบันทึกเพื่อให้สมาชิกเห็น'); redraw();
      } catch (e) { toast(e.message); label.textContent = 'ลองอัปโหลดอีกครั้ง'; el.value = ''; }
      uploading.delete(p);
    },
    change(el) { if (el.id === 'munitf') { unit = el.value; redraw(); return true; } return false; },
    input(el) { if (el.id !== 'mq') return false; q = el.value; $('#mrows').innerHTML = rows(); return true; },
    acts: {
      mreload() { err = ''; list = dash = person = null; if (who) return open1(who); redraw(); },
      mopen(d) { open1(d.id); }, mback() { who = person = null; err = ''; redraw(); }, mprint() { window.print(); },
      mpin(d, el) { confirm2(el, () => guard(async () => { const r = await Store.admin('resetPin', { id: who }); alert('PIN ใหม่ของสมาชิกคนนี้คือ ' + r.pin + '\nแจ้งเจ้าตัว แล้วปิดหน้าต่างนี้'); })); },
      mdel(d, el) { confirm2(el, () => guard(async () => { await Store.admin('deleteMember', { id: who }); who = person = list = dash = null; redraw(); toast('ลบสมาชิกแล้ว'); })); },
      mcsv() { csv('malay-members-' + dayKey() + '.csv', [['ชื่อ–สกุล', 'หน่วยงาน', 'ตำแหน่ง/ชั้นปี', 'เบอร์โทร', 'ลงทะเบียน', 'เข้าล่าสุด', 'ครั้งที่เข้า', 'วันที่เข้าใช้', 'รอบที่ฝึก', 'ครั้งที่สอบ', 'คะแนนสูงสุด (%)', 'กิจกรรมที่เข้าร่วม', 'แบบประเมินที่ส่ง'], ...filtered().map(m => [m.name, m.unit, m.kind, m.phone, fmtDate(m.created_at), fmtDate(m.last_seen), m.logins, m.days, m.practices, m.tests, num(m.best), m.joins, m.forms])]); },
      fsum(d) { ansForm = d.id; ans = null; err = ''; redraw(); load(async () => { ans = gas() ? (await Store.admin('responses', { form: d.id })).rows : []; }); },
      fcsv() { const f = x.draft().items.find(f => f.id === ansForm); csv('malay-form-' + dayKey() + '.csv', [['ชื่อ–สกุล', 'หน่วยงาน', 'เบอร์โทร', 'ส่งเมื่อ', ...f.questions.map(y => y.q)], ...ans.map(r => [r.user.name, r.user.unit, r.user.phone, fmtDate(r.at), ...f.questions.map(y => r.answers[y.id] ?? '')])]); },
    },
  };
};
