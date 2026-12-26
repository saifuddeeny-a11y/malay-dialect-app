// กำหนดการอบรมรายหน่วยงาน (แก้วันได้ในหลังบ้าน หมวดกำหนดการ)
const Plan = (() => {
  const get = () => Core.C('schedule')?.plan;
  const at = d => new Date(d + 'T12:00'), show = (d, o = { day: 'numeric', month: 'short' }) => d ? at(d).toLocaleDateString('th-TH', o) : '–';
  const long = d => show(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  // หน่วยงานของผู้เรียนอยู่ในกลุ่มใด
  const mine = () => { const u = Member.get()?.unit || ''; return get()?.groups.find(g => g.match && u.includes(g.match)); };
  const unitOf = (i, g = mine()) => Core.lessons().find(l => l.code === Lock.groupRound(g?.match || '') + '.' + (i + 1));
  const days = d => Math.round((at(d) - at(dayKey())) / 864e5), away = d => { const n = days(d); return n === 0 ? 'วันนี้' : n === 1 ? 'พรุ่งนี้' : `อีก ${n} วัน`; };
  function next() {
    const p = get(); if (!p) return null; const g = mine();
    return (g ? [g] : p.groups).flatMap(x => x.dates.map((d, i) => ({ g: x, d, i }))).filter(x => x.d && days(x.d) >= 0).sort((a, b) => a.d < b.d ? -1 : 1)[0] || null;
  }
  const nextCard = () => { const n = next(); if (!n) return ''; const l = unitOf(n.i, n.g); return UI.li('📅', `อบรมครั้งต่อไป ${esc(long(n.d))}`, `${esc(n.g.name)} ครั้งที่ ${n.i + 1}${l ? ' · หน่วยที่ ' + esc(l.code + ' ' + l.title) : ''}`, `<span class="pill ok">${away(n.d)}</span>`, 'href="#schedule"', 'a'); };
  function table() {
    const p = get(); if (!p) return ''; const me = mine(), n = Math.max(...p.groups.map(g => g.dates.length)), nx = next();
    return `<div class="card"><h2>${esc(p.title)}</h2><p class="meta">${esc(p.sub)}</p><div class="tbl"><table class="tb plan"><thead><tr><th>หน่วยงาน</th>${Array.from({ length: n }, (_, i) => `<th>ครั้งที่ ${i + 1}</th>`).join('')}</tr></thead><tbody>${p.groups.map((g, k) => `<tr class="${g === me ? 'me' : ''}"><th scope="row"><i class="dot d${k % 4}"></i>${esc(g.name)}${g.note ? `<small>${esc(g.note)}</small>` : ''}${g === me ? '<small>หน่วยงานของคุณ</small>' : ''}</th>${Array.from({ length: n }, (_, i) => { const d = g.dates[i]; return `<td data-n="ครั้งที่ ${i + 1}" class="${d && days(d) < 0 ? 'past' : ''}${nx && nx.d === d ? ' nx' : ''}">${esc(show(d))}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>${p.off.length ? `<ul class="off">${p.off.map(o => `<li><b>${esc(show(o.date, { day: 'numeric', month: 'long', year: 'numeric' }))}</b> ${esc(o.why)}</li>`).join('')}</ul>` : ''}${p.note ? `<p class="meta">${esc(p.note)}</p>` : ''}</div>`;
  }
  const page = () => { const nx = nextCard(), g = mine(); return `${nx ? `<div class="list">${nx}</div>` : ''}${table()}<h2 class="sec">แต่ละครั้งเรียนอะไร</h2><div class="list">${[0, 1, 2, 3, 4].map(i => { const l = unitOf(i); return l ? UI.li(l.icon || '📖', `ครั้งที่ ${i + 1} ${esc(l.title)}`, g?.dates[i] ? esc(long(g.dates[i])) : esc(l.sub), '<span class="go" aria-hidden="true">›</span>', `href="#lesson-${esc(l.id)}"`, 'a') : ''; }).join('')}</div>`; };
  return { get, nextCard, table, page, show };
})();
