// เรียนเป็นรอบ: รอบที่ 1 2 3 = เล่ม/ระดับ 1 2 3 ต้องเรียนจบรอบก่อนหน้า และผู้ดูแลเปิดรอบให้ จึงเรียนรอบถัดไปได้
// การตั้งค่าอยู่ใน site.lock (หลังบ้าน เมนูรอบการเรียน) การเปิดให้รายคนเก็บเป็นรายการ mission "unlock:r<รอบ>" ที่ผู้ดูแลบันทึก
const Lock = (() => {
  const ROUNDS = [[1, 'สื่อสารพื้นฐาน สานสัมพันธ์ชุมชน'], [2, 'สื่อสารคล่อง เชื่อมโยงงานบริการ'], [3, 'สื่อสารเชิงลึก สร้างความไว้วางใจ']].map(([n, t]) => ({ n, t, name: 'รอบที่ ' + n }));
  // สถานะของแต่ละหน่วยงานในรอบ 1 2 3: done ผ่านแล้ว, open เปิดเรียน, lock ยังไม่เปิด (match ว่าง = หน่วยงานอื่นทั้งหมด)
  const GROUPS = [['ตชด.', 'ตชด', ['done', 'done', 'open']], ['ภ.จว.ยะลา', 'ภ.จว.ยะลา'], ['ภ.จว.นราธิวาส', 'ภ.จว.นราธิวาส'], ['ภ.จว.ปัตตานี', 'ภ.จว.ปัตตานี'], ['หน่วยงานอื่น', '']].map(([name, match, st]) => ({ name, match, st: st || ['open', 'lock', 'lock'] }));
  const cfg = () => { const s = Core.site().lock || {}; return { on: true, pct: 75, seq: false, ...s, groups: GROUPS.map(g => ({ ...g, st: s.st?.[g.name] || g.st })) }; };
  const units = n => Core.lessons().filter(l => l.book === n && new RegExp('^' + n + '\\.\\d+$').test(l.code || ''));
  // คลังคำท้ายเล่ม ใช้ได้ทุกรอบ ไม่ล็อก
  const isTool = l => /^b\dv$/.test(l.id);
  // หน่วยเล่ม 1 ชุดใหม่ใช้ผลสอบของหน่วยชุดเดิมได้ คนที่เคยสอบผ่านแล้วไม่ต้องสอบซ้ำ
  const OLD = { b1u1: 'u1', b1u2: 'u2', b1u3: 'u3', b1u4: 'u4', b1u5: 'u5' };
  const isUnit = l => !!l && units(l.book).some(x => x.id === l.id);
  const need = id => { const c = cfg(); return c.on && isUnit(Core.lessons().find(x => x.id === id)) ? c.pct : null; };
  // ผู้เรียนที่กำลังดูอยู่ หรือส่ง { tests, ev, unit } ของผู้เรียนคนอื่นมาจากหลังบ้าน
  const me = () => { const T = Train.mine(); return { tests: T.tests, ev: T.ev, unit: LS.get('member', null)?.unit || '' }; };
  const group = unit => { const g = cfg().groups; return g.find(x => x.match && String(unit).includes(x.match)) || g.at(-1); };
  const best = (id, w = me()) => w.tests.filter(t => t.ref === id || (OLD[id] && t.ref === OLD[id])).reduce((n, t) => Math.max(n, +t.meta?.pct || 0), -1);
  function given(n, w = me()) { let on = false; w.ev.forEach(e => { if (e.type === 'mission' && e.ref === 'unlock:r' + n && e.meta?.by === 'staff') on = !e.meta.off; }); return on; }
  const passed = (n, w = me()) => { const p = cfg().pct; return units(n).filter(l => best(l.id, w) >= p).length; };
  // { n, total, got, done, open, why, ready } ready = เรียนรอบก่อนหน้าจบแล้ว เหลือรอผู้ดูแลเปิด
  function round(n, w = me()) {
    const c = cfg(), st = group(w.unit).st, total = units(n).length, got = passed(n, w), did = k => st[k - 1] === 'done' || (units(k).length > 0 && passed(k, w) >= units(k).length), base = { n, total, got, done: did(n), byStaff: st[n - 1] === 'done' };
    if (!c.on || base.done || given(n, w)) return { ...base, open: true };
    if (n > 1 && !did(n - 1)) return { ...base, open: false, why: `เรียนรอบที่ ${n - 1} ให้จบก่อน ผ่านแล้ว ${passed(n - 1, w)} จาก ${units(n - 1).length} หน่วย` };
    return st[n - 1] === 'lock' ? { ...base, open: false, ready: true, why: n > 1 ? `คุณเรียนรอบที่ ${n - 1} จบแล้ว รอผู้ดูแลเปิดรอบที่ ${n}` : 'รอผู้ดูแลเปิดรอบที่ 1' } : { ...base, open: true };
  }
  const current = (w = me()) => { const r = ROUNDS.map(x => round(x.n, w)); return r.find(x => !x.done) || r.at(-1); };
  // { open, why, round, prev } prev = หน่วยก่อนหน้าที่ต้องสอบผ่านก่อน เมื่อผู้ดูแลเลือกให้เรียงหน่วย
  function state(l, w = me()) {
    const c = cfg(); if (!c.on || !ROUNDS.some(r => r.n === l.book) || isTool(l)) return { open: true };
    const r = round(l.book, w); if (!r.open) return { open: false, why: r.why, round: r };
    if (c.seq && !r.done) { const u = units(l.book), i = u.findIndex(x => x.id === l.id), prev = i > 0 && best(u[i - 1].id, w) < c.pct ? u[i - 1] : null; if (prev) return { open: false, prev, round: r, why: `สอบหน่วยที่ ${prev.code} ให้ได้ ${c.pct}% ก่อน` }; }
    return { open: true, round: r };
  }
  const isOpen = (l, w) => state(l, w).open;
  const next = l => { const u = units(l.book), i = u.findIndex(x => x.id === l.id); return i < 0 ? null : u.slice(i + 1).concat(u.slice(0, i)).find(x => best(x.id) < cfg().pct) || null; };
  const name = l => (/^\d/.test(l.code || '') ? 'หน่วยที่ ' + l.code + ' ' : '') + l.title;
  // รอบที่หน่วยงานกำลังอบรม ใช้จับคู่กำหนดการกับหน่วยเรียน
  const groupRound = unit => { const st = group(unit).st, i = st.lastIndexOf('open'); return i >= 0 ? i + 1 : Math.max(1, st.lastIndexOf('done') + 1); };
  return { ROUNDS, cfg, units, isTool, isUnit, need, best, given, group, passed, round, current, state, isOpen, next, name, groupRound };
})();
