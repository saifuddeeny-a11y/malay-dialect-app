// สื่อและกิจกรรมที่ผู้ดูแลลงไว้ ใช้ร่วมกันทั้งหน้าผู้เรียนและหลังบ้าน
const Media = (() => {
  const KIND = { video: ['🎬', 'วิดีโอ'], poster: ['🖼️', 'โปสเตอร์'], dialog: ['💬', 'บทสนทนา'], audio: ['🎧', 'เสียง'], doc: ['📄', 'เอกสาร'], slide: ['📊', 'สไลด์'], ebook: ['📘', 'E-book'], link: ['🔗', 'ลิงก์'] };
  const ACT = { train: ['🎓', 'อบรม'], field: ['🥾', 'ลงพื้นที่'], task: ['🎯', 'ภารกิจ'], group: ['🤝', 'กิจกรรมกลุ่ม'], news: ['📣', 'ประกาศ'] };
  // สิ่งที่ผู้ดูแลให้ผู้เรียนเริ่มทำได้จากการ์ดกิจกรรม
  const GO = { lesson: 'เปิดบทเรียน', talk: 'บทบาทสมมติ', cards: 'บัตรคำ', match: 'จับคู่คำ', order: 'เรียงประโยค', fill: 'เติมคำ', choose: 'เลือกคำแปล', test: 'แบบทดสอบ', exam: 'แบบวัด 100 คะแนน' };
  const has = (o, k) => Object.hasOwn(o, k) ? o[k] : null;
  const kind = x => has(KIND, x.type) || KIND.link, act = a => has(ACT, a.kind) || ACT.train;
  const ytId = u => (/(?:v=|youtu\.be\/|embed\/|shorts\/|live\/)([\w-]{11})/.exec(u || '') || [])[1];
  const ext = u => (/\.(\w{2,5})(?:[?#]|$)/.exec(u || '') || [])[1]?.toLowerCase() || '';
  const isImg = u => ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext(u)), isVid = u => ['mp4', 'webm', 'mov'].includes(ext(u)), isAud = u => ['mp3', 'm4a'].includes(ext(u));
  const items = k => Core.C(k)?.items || [], unit = () => LS.get('member', null)?.unit || '';
  // ซ่อนไว้ หรือกำหนดให้เห็นเฉพาะบางหน่วยงาน
  const forMe = x => !x.hide && (!x.units?.length || x.units.includes(unit()));
  const order = (a, b) => !!b.pin - !!a.pin || (b.at || 0) - (a.at || 0);
  const list = () => items('media').filter(x => safeUrl(x.url) && forMe(x)).sort(order);
  // ชุดสื่อของหลักสูตร (วิดีโอ สไลด์ คู่มือ การ์ด) มากับแอปในหมวด kit ไฟล์อยู่ใน Google Drive แยกจากสื่อที่ผู้ดูแลลงเอง
  const kit = () => items('kit').filter(x => safeUrl(x.url) && forMe(x));
  const driveId = u => (/drive\.google\.com\/file\/d\/([\w-]{20,})/.exec(u || '') || [])[1];
  const kitRow = x => driveId(x.url) ? UI.li(kind(x)[0], esc(x.title), esc(x.note || (x.type === 'video' ? `วิดีโอเล่ม ${x.book}` : 'เปิดอ่านในแอป')), '<span class="go" aria-hidden="true">›</span>', `href="#library-${esc(x.id)}"`, 'a') : UI.li(kind(x)[0], esc(x.title), 'เปิดเว็บในหน้าใหม่', '<span class="go" aria-hidden="true">↗</span>', `href="${esc(x.url)}" target="_blank" rel="noopener"`, 'a');
  const kitList = a => `<div class="list">${a.map(kitRow).join('')}</div>`;
  // หน้าเปิดดูทีละชิ้น: เล่นในแอปผ่านตัวแสดงของ Google Drive ถ้าไม่ขึ้นให้เปิดใน Drive
  function player(x) {
    const l = Core.lessons().find(y => y.id === x.lesson), all = kit().filter(y => y.type === 'video' && y.book === x.book), i = all.findIndex(y => y.id === x.id), go = (y, t) => y ? `<a class="btn small line" href="#library-${esc(y.id)}">${t}</a>` : '';
    return `<div class="card kitv"><h1 class="ct">${esc(x.title)}</h1><iframe class="${x.type === 'video' ? '' : 'tall'}" src="https://drive.google.com/file/d/${esc(driveId(x.url))}/preview" title="${esc(x.title)}" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe><div class="acts center">${x.talk ? `<a class="btn small" href="#dialog-${esc(x.talk)}">💬 ฝึกบทสนทนาตอนนี้</a>` : ''}${l ? `<a class="btn small line" href="#lesson-${esc(l.id)}">📖 บทเรียน</a>` : ''}<a class="btn small line" href="${esc(x.url)}" target="_blank" rel="noopener">เปิดใน Google Drive</a></div>${i >= 0 ? `<div class="acts center">${go(all[i - 1], '‹ ตอนก่อน')}${go(all[i + 1], 'ตอนถัดไป ›')}</div>` : ''}<p class="meta">ถ้าไม่ขึ้นภาพ ให้กดเปิดใน Google Drive</p></div>`;
  }
  const fresh = x => x.at > Date.now() - 7 * 864e5;
  const PLAY = '<svg class="pl" viewBox="0 0 66 66" aria-hidden="true"><circle cx="33" cy="33" r="31" fill="rgba(10,30,24,.72)" stroke="#fff" stroke-width="3"/><path d="M27 21v24l19-12z" fill="#fff"/></svg>';
  const img = (u, cls = '') => `<img src="${esc(u)}" alt="" loading="lazy" decoding="async" class="${cls}">`;
  // ภาพตัวอย่าง: ไม่โหลดวิดีโอจนกว่าจะแตะเล่น หน้าจึงเลื่อนลื่น
  function thumb(x) {
    const y = ytId(x.url); if (y) return img(`https://i.ytimg.com/vi/${y}/hqdefault.jpg`) + PLAY;
    if (isImg(x.url)) return img(x.url); return `<span class="ph" aria-hidden="true">${kind(x)[0]}</span>${isVid(x.url) ? PLAY : ''}`;
  }
  const visual = x => !!ytId(x.url) || isVid(x.url) || isImg(x.url);
  const tags = x => `${fresh(x) ? '<span class="pill ok">ใหม่</span>' : ''}`;
  function card(x) {
    const k = kind(x), cap = `<div class="cap"><b>${esc(x.title)}</b><span class="meta">${k[0]} ${k[1]} ${tags(x)}</span>${x.note ? `<p class="meta pre">${esc(x.note)}</p>` : ''}</div>`;
    if (visual(x)) return `<li class="mc"><button type="button" class="pic" data-act="mplay" data-id="${esc(x.id)}" aria-label="${isImg(x.url) ? 'ดูภาพ' : 'เล่น'} ${esc(x.title)}">${thumb(x)}</button>${cap}</li>`;
    if (isAud(x.url)) return `<li class="mc">${cap}<audio controls preload="none" src="${esc(x.url)}"></audio></li>`;
    return `<li class="mc"><a class="row" href="${esc(x.url)}" target="_blank" rel="noopener" data-act="opened" data-id="${esc(x.title)}"><span class="ph" aria-hidden="true">${k[0]}</span>${cap}</a></li>`;
  }
  const grid = a => `<ul class="mgrid">${a.map(card).join('')}</ul>`;
  // แตะเล่น: เปลี่ยนภาพตัวอย่างเป็นตัวเล่น หรือเปิดโปสเตอร์เต็มจอ
  function open(id, el) {
    const x = items('media').find(y => y.id === id); if (!x || !safeUrl(x.url)) return; const y = ytId(x.url);
    if (isImg(x.url)) return zoom(x.url, x.title);
    const n = document.createElement(y ? 'iframe' : 'video');
    if (y) { n.src = `https://www.youtube-nocookie.com/embed/${y}?autoplay=1&playsinline=1`; n.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; n.allowFullscreen = true; }
    else { n.controls = true; n.autoplay = true; n.playsInline = true; n.src = x.url; n.onerror = () => Core.toast('เครื่องนี้เล่นไฟล์วิดีโอนี้ไม่ได้'); }
    n.title = x.title; el.replaceWith(n);
  }
  function zoom(u, t) { const g = $('#show'); g.className = 'show zoom'; g.innerHTML = `<div class="in"><img src="${esc(u)}" alt="${esc(t)}"><div class="acts"><a class="btn line" href="${esc(u)}" target="_blank" rel="noopener">เปิดไฟล์</a><button class="btn white" data-act="hide-show" autofocus>ปิด</button></div></div>`; g.showModal(); }

  /* ---------- กิจกรรม ---------- */
  const th = (d, o) => new Date(d + 'T12:00').toLocaleDateString('th-TH', o), D = { day: 'numeric', month: 'short', year: '2-digit' };
  const when = a => [a.start ? (a.end && a.end !== a.start ? `${th(a.start, D)} – ${th(a.end, D)}` : th(a.start, { weekday: 'short', ...D })) : a.end ? 'ถึง ' + th(a.end, D) : a.date || '', a.time].filter(Boolean).join(' เวลา ');
  function state(a) { const t = dayKey(), e = a.end || a.start; return e && e < t ? 'past' : a.start && a.start > t ? 'soon' : 'now'; }
  const STATE = { now: ['ok', 'เปิดอยู่'], soon: ['warn', 'เร็ว ๆ นี้'], past: ['', 'จบแล้ว'] };
  const pill = a => { const [c, t] = STATE[state(a)]; return `<span class="pill ${c}">${t}</span>`; };
  const rank = { now: 0, soon: 1, past: 2 };
  const acts = () => items('activities').filter(a => a.title && forMe(a)).sort((a, b) => rank[state(a)] - rank[state(b)] || !!b.pin - !!a.pin || (state(a) === 'past' ? -1 : 1) * String(a.start || a.end || '').localeCompare(String(b.start || b.end || '')) || (b.at || 0) - (a.at || 0));
  const pic = a => safeUrl(a.poster) ? img(a.poster) : `<span class="ph" aria-hidden="true">${act(a)[0]}</span>`;
  // แถบการ์ดเลื่อนข้างบนหน้าแรก: กิจกรรมก่อน แล้วตามด้วยสื่อที่ปักหมุดหรือเพิ่งลง
  function strip() {
    const a = acts().filter(x => state(x) !== 'past').slice(0, 6), m = list().filter(x => x.pin || fresh(x)).slice(0, 8); let h = '';
    if (a.length) h += `<div class="secrow"><h2 class="sec">กิจกรรม</h2><a href="#activities">ดูทั้งหมด</a></div><div class="strip">${a.map(x => `<a class="sc" href="#activity-${esc(x.id)}"><span class="pic">${pic(x)}</span><span class="cap"><b>${esc(x.title)}</b><span class="meta">${esc(when(x) || act(x)[1])}</span>${pill(x)}</span></a>`).join('')}</div>`;
    if (m.length) h += `<div class="secrow"><h2 class="sec">สื่อจากผู้ดูแล</h2><a href="#library-admin">ดูทั้งหมด</a></div><div class="strip">${m.map(x => `<a class="sc" href="#library-${esc(x.id)}"><span class="pic">${thumb(x)}</span><span class="cap"><b>${esc(x.title)}</b><span class="meta">${kind(x)[0]} ${kind(x)[1]}</span></span></a>`).join('')}</div>`;
    return h;
  }
  const forLesson = id => { const m = list().filter(x => x.lesson === id), a = acts().filter(x => x.lesson === id && state(x) !== 'past'), v = kit().filter(x => x.lesson === id || (id === 'b' + x.book + 've' && x.type === 'video')); return (v.length ? `<h2 class="sec">วิดีโอของบทนี้</h2>${kitList(v)}` : '') + (a.length ? `<h2 class="sec">กิจกรรมของหน่วยนี้</h2><div class="list">${a.map(row).join('')}</div>` : '') + (m.length ? `<h2 class="sec">สื่อของหน่วยนี้</h2>${grid(m)}` : ''); };
  const row = a => UI.li(safeUrl(a.poster) ? img(a.poster, 'lit') : act(a)[0], esc(a.title), esc([act(a)[1], when(a), a.place].filter(Boolean).join(' · ')), pill(a), `href="#activity-${esc(a.id)}"`, 'a');
  return { kit, driveId, kitList, player, KIND, ACT, GO, kind, act, ytId, ext, isImg, isVid, isAud, items, forMe, list, order, fresh, thumb, visual, card, grid, open, zoom, when, state, pill, acts, pic, strip, forLesson, row };
})();
