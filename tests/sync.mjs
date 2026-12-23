/* PCとスマホの2台で開いたときの同期の確認(node tests/sync.mjs)。Firebase は tests/fake-firebase.js で代用 */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(import.meta.dirname, '..');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  let p = new URL(req.url, 'http://x').pathname; if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, p); if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const url = 'http://127.0.0.1:' + server.address().port + '/';
const fake = fs.readFileSync(path.join(root, 'tests/fake-firebase.js'), 'utf8');
const T = '2026-11-30', D = 'd-' + T, sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await chromium.launch(); let failed = 0;
const task = (id) => ({ id, kind: 'todo', title: id, cat: 'other', start: null, end: null, done: false, doneAt: null });
const day = (tasks) => ({ date: T, events: [], tasks, actuals: [], note: '', wake: null, bed: null, workOff: null, steps: null });
async function scene(name, docs, fn) {
  const S = { docs }, pages = [];
  async function device(cache, dead) {
    const ctx = await browser.newContext({ serviceWorkers: 'block' }); const page = await ctx.newPage(); pages.push(page);
    page.on('pageerror', e => { failed++; console.error('pageerror', name, e.message); });
    await page.clock.install({ time: new Date(2026, 10, 30, 21, 0, 0) });
    await page.route(u => u.hostname !== '127.0.0.1', r => r.abort());
    await page.exposeFunction('__srvRead', () => S.docs);
    await page.exposeFunction('__srvWrite', w => {
      const cur = w.fields ? { ...S.docs[w.id] } : {};
      for (const f of w.fields || Object.keys(w.data)) if (w.data[f] === '__delete__') delete cur[f]; else cur[f] = w.data[f];
      S.docs = { ...S.docs, [w.id]: cur }; setTimeout(() => pages.forEach(p => p.evaluate(() => window.__pull && window.__pull()).catch(() => {})), 0);
    });
    await page.addInitScript(({ cache, dead }) => { if (!localStorage.getItem('fk-cache')) localStorage.setItem('fk-cache', JSON.stringify(cache || {})); if (dead) localStorage.setItem('fk-startdead', '1'); }, { cache, dead });
    await page.addInitScript(fake);
    await page.goto(url); await page.waitForSelector('nav.nav'); await sleep(400);
    page.add = async t => { await page.fill(ADD, t); await page.press(ADD, 'Enter'); };
    page.vis = v => page.evaluate(v => { Object.defineProperty(document, 'visibilityState', { value: v, configurable: true }); Object.defineProperty(document, 'hidden', { value: v === 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, v);
    return page;
  }
  const titles = () => ((S.docs[D] || {}).tasks || []).map(t => t.title);
  const ok = (c, m) => { if (!c) failed++; console.log((c ? 'ok   ' : 'NG   ') + name + ' : ' + m); };
  await fn({ S, device, titles, ok });
  for (const p of pages) await p.context().close();
}
const ADD = '#home-todo';

await scene('スマホの控えが古いまま開く', { [D]: day([task('PCで足した')]) }, async ({ device, titles, ok }) => {
  const phone = await device({ [D]: day([]) }); await phone.clock.runFor(61000); await sleep(400);
  ok(titles().includes('PCで足した'), 'PCの変更が自動の書き込みで消えない ' + titles());
  ok((await phone.textContent('body')).includes('PCで足した'), 'スマホの画面に出る');
});
await scene('眠っていたスマホに戻る', { [D]: day([]) }, async ({ S, device, titles, ok }) => {
  const phone = await device(); await phone.vis('hidden'); await phone.evaluate(() => { window.__dead = true; });
  S.docs = { ...S.docs, [D]: { ...S.docs[D], tasks: [...S.docs[D].tasks, task('PCで足した')] } };
  await phone.vis('visible'); await sleep(600);
  ok((await phone.textContent('body')).includes('PCで足した'), 'つなぎ直して最新が出る');
  ok(titles().includes('PCで足した'), 'サーバーにも残っている');
});
await scene('続けて操作してすぐ閉じる', { [D]: day([]) }, async ({ device, titles, ok }) => {
  const pc = await device(); await sleep(300); await pc.evaluate(() => { window.__lag = 1500; });
  for (const t of ['一つ目', '二つ目', '三つ目']) await pc.add(t);
  await sleep(100); await pc.reload(); await sleep(1000);
  ok(['一つ目', '二つ目', '三つ目'].every(t => titles().includes(t)), '全部届く ' + titles());
});
await scene('同じ日の別の項目を2台で変える', { [D]: day([]) }, async ({ S, device, titles, ok }) => {
  const pc = await device(); await sleep(300); await pc.evaluate(() => { window.__dead = true; });
  S.docs = { ...S.docs, [D]: { ...S.docs[D], note: 'スマホの日記' } };
  await pc.add('PCで足した'); await sleep(100); await pc.vis('hidden'); await pc.reload(); await sleep(800);
  ok(titles().includes('PCで足した') && S.docs[D].note === 'スマホの日記', '両方残る ' + titles() + ' / ' + S.docs[D].note);
});
await browser.close(); server.close();
console.log(failed ? 'FAILED ' + failed : 'ALL OK'); process.exitCode = failed ? 1 : 0;
