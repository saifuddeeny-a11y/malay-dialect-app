// รายงานรายบุคคล ใช้ทั้งหน้า "ข้อมูลของฉัน" และหลังบ้าน
const Report = (() => {
  const KIND = { home: 'หน้าแรก', lessons: 'รายการบทเรียน', quick: 'ใช้ด่วน', practice: 'ฝึก', test: 'แบบทดสอบ', library: 'คลังสื่อ', chat: 'ผู้ช่วย AI', dictionary: 'ค้นคำศัพท์', activities: 'กิจกรรม', forms: 'แบบประเมิน', cards: 'บัตรคำ', order: 'เรียงประโยค', fill: 'เติมคำ', match: 'จับคู่คำ', choose: 'เลือกคำแปล', listen: 'ฟังแล้วเลือก', daily: 'รอบสั้น', installhelp: 'วิธีติดตั้ง' };
  function name(ref) {
    const [k, id] = String(ref).split(':');
    if (k === 'lesson') return 'บทเรียน ' + (Core.lessons().find(l => l.id === id)?.title || id);
    if (k === 'dialog') return 'บทสนทนา ' + (Core.lessons().flatMap(l => l.dialogs).find(d => d.id === id)?.title || id);
    if (k === 'form') return (Core.C('forms')?.items || []).find(f => f.id === id)?.title || 'แบบประเมิน';
    return KIND[k] || ref;
  }
  const activity = id => (Core.C('activities')?.items || []).find(a => a.id === id)?.title || 'กิจกรรมที่ถูกลบแล้ว';
  const text = e => e.type === 'login' ? 'เข้าใช้งาน' : e.type === 'view' ? 'เปิด' + name(e.ref) : e.type === 'practice' ? 'ฝึก ' + name(e.ref) + (e.meta?.total ? ` ได้ ${e.meta.score}/${e.meta.total}` : '') : e.type === 'test' ? `สอบ ${e.meta?.score}/${e.meta?.total} (${e.meta?.pct}%) ${e.meta?.pass ? 'ผ่าน' : 'ไม่ผ่าน'}` : e.type === 'join' ? 'ลงชื่อเข้าร่วม ' + activity(e.ref) : 'เปิดไฟล์ ' + e.ref;
  const nums = l => `<div class="nums rep">${l.map(([v, t]) => `<div><b>${esc(v)}</b><span>${t}</span></div>`).join('')}</div>`;
  const tally = (ev, f) => { const m = {}; ev.filter(f).forEach(e => m[e.ref] = (m[e.ref] || 0) + 1); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
  function html({ stats: s, events, responses }) {
    const tests = events.filter(e => e.type === 'test'), top = tally(events, e => e.type === 'view' && e.ref !== 'home').slice(0, 8), joins = [...new Set(events.filter(e => e.type === 'join').map(e => e.ref))], forms = Core.C('forms')?.items || [];
    return `${nums([[s.logins, 'ครั้งที่เข้าใช้'], [s.days, 'วันที่เข้าใช้'], [s.practices, 'รอบที่ฝึก'], [s.tests, 'ครั้งที่สอบ'], [s.best == null ? '–' : s.best + '%', 'คะแนนสูงสุด']])}
<p class="meta">ลงทะเบียน ${esc(fmtDate(s.created_at))} เข้าล่าสุด ${esc(fmtDate(s.last_seen))}</p>
<h2>ผลการสอบ</h2>${tests.length ? `<div class="scroll"><table><thead><tr><th>วันเวลา</th><th>คะแนน</th><th>ร้อยละ</th><th>ผล</th></tr></thead><tbody>${tests.map(e => `<tr><td>${esc(fmtDate(e.at))}</td><td>${esc(e.meta.score)}/${esc(e.meta.total)}</td><td>${esc(e.meta.pct)}</td><td>${e.meta.pass ? 'ผ่าน' : 'ไม่ผ่าน'}</td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">ยังไม่เคยสอบ</p>'}
<h2>เนื้อหาที่เปิดบ่อย</h2>${top.length ? `<ul class="plain">${top.map(([r, n]) => `<li><span>${esc(name(r))}</span><span>${n} ครั้ง</span></li>`).join('')}</ul>` : '<p class="empty">ยังไม่มีข้อมูล</p>'}
<h2>กิจกรรมและแบบประเมิน</h2>${joins.length || responses.length ? `<ul class="plain">${joins.map(j => `<li><span>${esc(activity(j))}</span><span>เข้าร่วม</span></li>`).join('')}${responses.map(r => { const f = forms.find(x => x.id === r.form_id), v = f ? f.questions.filter(q => q.type === 'rate').map(q => r.answers[q.id]).filter(Boolean) : []; return `<li><span>${esc(f?.title || r.form_id)}</span><span>${v.length ? 'เฉลี่ย ' + (v.reduce((a, b) => a + b, 0) / v.length).toFixed(2) : 'ส่งแล้ว'}</span></li>`; }).join('')}</ul>` : '<p class="empty">ยังไม่มีข้อมูล</p>'}
<h2>ประวัติการใช้งานล่าสุด</h2><ul class="plain log">${events.slice(0, 60).map(e => `<li><span>${esc(text(e))}</span><span>${esc(fmtDate(e.at))}</span></li>`).join('') || '<li>ยังไม่มีประวัติ</li>'}</ul>`;
  }
  return { html, name };
})();
