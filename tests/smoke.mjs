import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(import.meta.dirname, '..');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, p);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f));
});
const fail = (m) => { console.error('FAIL: ' + m); process.exitCode = 1; };
await new Promise(r => server.listen(0, '127.0.0.1', r));
const url = 'http://127.0.0.1:' + server.address().port + '/';
const errors = [];
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && (m.location().url || '').startsWith(url)) errors.push('console: ' + m.text()); });
  await page.route('**/gstatic.com/**', r => r.abort());
  await page.route('**/fonts.googleapis.com/**', r => r.abort());
  await page.route('**/fonts.gstatic.com/**', r => r.abort());
  await page.addInitScript(() => localStorage.setItem('schedule-book-local', '1'));
  await page.goto(url);
  await page.waitForSelector('nav.nav button');
  const names = (await page.$$eval('nav.nav button', bs => bs.map(b => b.textContent.trim())));
  const want = ['ホーム', 'マンスリー', '時間割', 'ToDo', 'ヘルス'];
  if (JSON.stringify(names) !== JSON.stringify(want)) fail('tabs ' + JSON.stringify(names));
  const d = new Date(); const today = (d.getMonth() + 1) + '月' + d.getDate() + '日';
  if (!(await page.textContent('body')).includes(today)) fail('home lacks ' + today);
  for (const n of want) {
    await page.click('nav.nav button:has-text("' + n + '")');
    await page.waitForTimeout(150);
    if (!(await page.$('nav.nav'))) fail('nav gone after ' + n);
  }
  await page.waitForTimeout(300);
  for (const e of errors) fail(e);
  if (!process.exitCode) console.log('OK');
} finally { await browser.close(); server.close(); }
