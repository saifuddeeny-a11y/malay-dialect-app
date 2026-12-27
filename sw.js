// ทำให้แอปเปิดได้แบบออฟไลน์  *** ทุกครั้งที่แก้ไฟล์ในโฟลเดอร์นี้ ให้เปลี่ยนเลข V ***
const V = 'v26', SHELL = 'mly-' + V, RUN = 'mly-run';
const FILES = ['./', 'index.html', 'base.css', 'site.css', 'art.js', 'site.js', 'chat.js', 'report.js', 'media.js', 'member.js', 'train.js', 'lock.js', 'voice.js', 'guide.js', 'plan.js', 'privacy.html', 'core.js', 'syn.js', 'store.js', 'config.js', 'content.json', 'manifest.webmanifest', 'icons/mt-192.png', 'icons/mt-bar.webp', 'icons/mt-name.webp',
  'fonts/prompt-thai-500-normal.woff2', 'fonts/prompt-thai-600-normal.woff2', 'fonts/prompt-thai-700-normal.woff2', 'fonts/prompt-latin-500-normal.woff2', 'fonts/prompt-latin-600-normal.woff2', 'fonts/prompt-latin-700-normal.woff2', 'fonts/sarabun-thai-400-normal.woff2', 'fonts/sarabun-thai-600-normal.woff2', 'fonts/sarabun-latin-400-normal.woff2', 'fonts/sarabun-latin-600-normal.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('mly-') && n !== SHELL && n !== RUN).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET') return;
  // เสียงสังเคราะห์ โหลดเมื่อกดฟัง แล้วเก็บไว้ฟังซ้ำแบบออฟไลน์ (ชื่อไฟล์มาจากข้อความ เนื้อหาจึงไม่เปลี่ยน)
  if (u.origin === location.origin && /\/tts\/\w+\.mp3$/.test(u.pathname)) { e.respondWith(caches.open(RUN).then(async c => { const h = await c.match(r); if (h) return h; const x = await fetch(r); if (x.status === 200) c.put(r, x.clone()); return x; })); return; }
  if (u.origin === location.origin && !u.searchParams.has('action')) {
    // ไฟล์ของแอปใช้ของในเครื่องทันที เปิดได้ไวแม้เน็ตช้า รุ่นใหม่มาพร้อมกันทั้งชุดเมื่อเลข V เปลี่ยน
    // หลังบ้านใช้ของใหม่จากเครือข่ายเสมอ
    const p = u.pathname.split('/').pop(), page = r.mode === 'navigate' && ['', 'index.html'].includes(p), mine = page || !/admin\.html/.test(r.referrer) && FILES.some(f => f !== './' && u.pathname.endsWith('/' + f));
    const net = async () => { try { return await fetch(r); } catch { return (await caches.match(r, { ignoreSearch: true })) || (r.mode === 'navigate' ? caches.match('index.html') : Response.error()); } };
    e.respondWith(mine ? caches.open(SHELL).then(c => c.match(page ? 'index.html' : r, { ignoreSearch: true })).then(h => h || net()) : net()); return;
  }
  // เสียงเจ้าของภาษาที่เคยฟังแล้ว ฟังซ้ำได้แม้ออฟไลน์
  if (u.searchParams.get('action') === 'audio') e.respondWith(caches.open(RUN).then(async c => { const h = await c.match(r); if (h) return h; const x = await fetch(r); if (x.ok && (await x.clone().json().catch(() => ({}))).ok) c.put(r, x.clone()); return x; }));
});
