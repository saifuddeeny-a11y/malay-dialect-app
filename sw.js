// ทำให้แอปเปิดได้แบบออฟไลน์  *** ทุกครั้งที่แก้ไฟล์ในโฟลเดอร์นี้ ให้เปลี่ยนเลข V ***
const V = 'v14', SHELL = 'mly-' + V, RUN = 'mly-run';
const FILES = ['./', 'index.html', 'base.css', 'site.css', 'art.js', 'site.js', 'chat.js', 'report.js', 'member.js', 'photos.js', 'privacy.html', 'core.js', 'store.js', 'config.js', 'content.json', 'manifest.webmanifest', 'icons/icon3d-192.png', 'icons/icon3d-512.png',
  'fonts/mitr-latin-500-normal.woff2', 'fonts/mitr-latin-600-normal.woff2', 'fonts/mitr-thai-500-normal.woff2', 'fonts/mitr-thai-600-normal.woff2', 'fonts/noto-sans-thai-looped-latin-400-normal.woff2', 'fonts/noto-sans-thai-looped-latin-600-normal.woff2', 'fonts/noto-sans-thai-looped-thai-400-normal.woff2', 'fonts/noto-sans-thai-looped-thai-600-normal.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('mly-') && n !== SHELL && n !== RUN).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET') return;
  if (u.origin === location.origin && !u.searchParams.has('action')) { // เครือข่ายก่อน ถ้าไม่ได้ใช้ของที่เก็บไว้
    const kept = () => caches.match(r, { ignoreSearch: true });
    const net = fetch(r).then(x => { if (x.ok) { const c = x.clone(); caches.open(SHELL).then(k => k.put(r, c)); } return x; });
    if (/\/(fonts|icons)\//.test(u.pathname)) { net.catch(() => {}); e.respondWith(kept().then(h => h || net)); return; } // ตัวอักษรและไอคอนใช้ของในเครื่องก่อน
    e.waitUntil(net.catch(() => {}));
    // เน็ตช้าเกิน 1.5 วินาที ใช้ของที่เก็บไว้ก่อน เพื่อไม่ให้หน้าค้าง
    const slow = new Promise(ok => setTimeout(ok, 1500)).then(kept).then(h => h || net);
    e.respondWith(Promise.race([net, slow]).catch(async () => (await kept()) || (r.mode === 'navigate' ? caches.match('index.html') : Response.error()))); return;
  }
  // ภาพถ่ายประกอบ เก็บไว้ดูได้แม้ออฟไลน์
  if (/^(upload|thumb)\.wikimedia\.org$/.test(u.hostname)) { e.respondWith(caches.open(RUN).then(async c => { const h = await c.match(r); if (h) return h; const x = await fetch(r); if (x.ok || x.type === 'opaque') c.put(r, x.clone()); return x; })); return; }
  // เสียงเจ้าของภาษาที่เคยฟังแล้ว ฟังซ้ำได้แม้ออฟไลน์
  if (u.searchParams.get('action') === 'audio') e.respondWith(caches.open(RUN).then(async c => { const h = await c.match(r); if (h) return h; const x = await fetch(r); if (x.ok && (await x.clone().json().catch(() => ({}))).ok) c.put(r, x.clone()); return x; }));
});
