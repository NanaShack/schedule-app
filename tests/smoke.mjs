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
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date(2026, 10, 30, 9, 0, 0));
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && (m.location().url || '').startsWith(url)) errors.push('console: ' + m.text()); });
  await page.route('**/gstatic.com/**', r => r.abort());
  await page.route('**/fonts.googleapis.com/**', r => r.abort());
  await page.route('**/fonts.gstatic.com/**', r => r.abort());
  await page.addInitScript(() => localStorage.setItem('schedule-book-local', '1'));
  await page.goto(url);
  await page.waitForSelector('nav.nav button');
  const names = (await page.$$eval('nav.nav button', bs => bs.map(b => b.textContent.trim())));
  const want = ['ホーム', 'マンスリー', '時間割', 'ToDo', '考えごと', 'ヘルス'];
  if (JSON.stringify(names) !== JSON.stringify(want)) fail('tabs ' + JSON.stringify(names));
  const d = new Date(2026, 10, 30); const today = (d.getMonth() + 1) + '月' + d.getDate() + '日';
  if (!(await page.textContent('body')).includes(today)) fail('home lacks ' + today);
  // 今日まだ: 体重・歩数。押すとその場で入力でき、入れると消える(ToDo の仮の項目にもチェックがつく)
  {
    const line = await page.textContent('body');
    if (!line.includes('今日まだ')) fail('home lacks 今日まだ');
    const unrec = () => page.$$eval('button.rectile.none .label', bs => bs.map(b => b.textContent.trim()));
    if (JSON.stringify(await unrec()) !== JSON.stringify(['歩数', '体重', '睡眠'])) fail('home records not marked 未記録 ' + JSON.stringify(await unrec()));
    await page.click('nav.nav button:has-text("ToDo")');
    await page.waitForSelector('text=歩数を入れる');
    await page.waitForSelector('text=体重をはかる');
    await page.click('nav.nav button:has-text("ホーム")');
    await page.click('button.rectile:has-text("歩数")');
    await page.fill('#num-in', '4321');
    await page.click('button.btn:has-text("保存")');
    await page.waitForTimeout(150);
    if ((await unrec()).includes('歩数')) fail('歩数 still 未記録');
    await page.click('button.rectile:has-text("体重")');
    await page.fill('#num-in', '61.2');
    await page.click('button.btn:has-text("保存")');
    await page.waitForTimeout(150);
    if (!(await page.textContent('body')).includes('今日まだ:睡眠')) fail('今日まだ should list only 睡眠 after weight and steps entered');
    const isDone = (title) => page.$eval('.item:has-text("' + title + '")', el => el.classList.contains('done')).catch(() => null);
    if (await isDone('体重をはかる') !== true) fail('体重をはかる not checked after entry');
    if (await isDone('歩数を入れる') !== true) fail('歩数を入れる not checked after entry');
    // ヘルスにも体重が出る(過去の日も直せる場所)
    // ヘルスのまとめ:体重・歩数・睡眠時間の推移が並び、入れた値が平均に出る
    await page.click('button:has-text("体重・歩数・睡眠時間の推移")');
    for (const t of ['体重の推移', '歩数の推移', '睡眠時間の推移']) await page.waitForSelector('text=' + t);
    const body = await page.textContent('body');
    if (!body.includes('61.2kg')) fail('summary lacks weight average 61.2kg');
    if (!body.includes('4,321歩')) fail('summary lacks steps average 4,321歩');
    for (const m of ['月', '年', '週']) await page.click('.seg[aria-label="期間"] button:text-is("' + m + '")');
    await page.click('button[aria-label="前へ"]');
    await page.click('nav.nav button:has-text("ホーム")');
  }
  for (const n of want) {
    await page.click('nav.nav button:has-text("' + n + '")');
    await page.waitForTimeout(150);
    if (!(await page.$('nav.nav'))) fail('nav gone after ' + n);
  }
  // 家事のチェックが実績に残る
  await page.click('nav.nav button:has-text("ToDo")');
  await page.click('button[aria-label="家事・ToDoを追加"]');
  await page.click('.chips button.chip >> nth=0');
  await page.click('button:has-text("次へ(1件)")');
  await page.click('button:has-text("1件を登録")');
  await page.click('button[aria-pressed="false"][aria-label$="を完了にする"] >> nth=0');
  await page.waitForSelector('button[aria-pressed="true"][aria-label$="を未完了に戻す"]');
  await page.click('.seg button:has-text("実績")');
  await page.waitForSelector('text=→ 実際');
  await page.click('.seg button:has-text("予定")');
  await page.click('button[aria-pressed="true"][aria-label$="を未完了に戻す"]');
  await page.click('.seg button:has-text("実績")');
  if ((await page.textContent('body')).includes('→ 実際')) fail('uncheck left actual');
  // 時間の入った家事もホームの「やること」に出て、そこでチェックできる
  await page.click('nav.nav button:has-text("ホーム")');
  {
    const row = 'section.today .item:has-text("洗濯")';
    await page.waitForSelector(row);
    if (!(await page.textContent(row)).includes('家事・')) fail('home やること row lacks 家事・time');
    await page.click(row + ' button.box');
    await page.waitForSelector(row + '.done');
    await page.click(row + ' button.box');
    await page.waitForSelector(row + ':not(.done)');
  }
  // 通勤と毎日の型(2026-11-30 は月曜)
  await page.click('button[aria-label="設定"]');
  await page.waitForSelector('text=毎日の型');
  await page.click('button:has-text("項目を追加")');
  await page.fill('#rt-title', '起きる・支度');
  await page.fill('#rt-start', '07:00');
  await page.fill('#rt-min', '50');
  await page.click('button:text-is("保存")');
  await page.waitForSelector('text=起きる・支度');
  await page.click('button[aria-label="戻る"]');
  await page.click('nav.nav button:has-text("時間割")');
  await page.waitForSelector('button.blk');
  const blks = await page.$$eval('button.blk', bs => bs.map(b => b.getAttribute('aria-label') || ''));
  if (!blks.some(t => t.startsWith('起きる・支度'))) fail('routine missing ' + JSON.stringify(blks));
  if (!blks.some(t => t.startsWith('通勤(行き・車)'))) fail('commute missing ' + JSON.stringify(blks));
  // 型の追加はキャンセルで残らない
  await page.click('button[aria-label="設定"]');
  await page.click('button:has-text("項目を追加")');
  await page.click('button:has-text("キャンセル")');
  if ((await page.textContent('body')).includes('新しい項目')) fail('cancelled routine was saved');
  // ホーム: 通勤の切り替えと日付またぎ(別コンテキスト、23:59 開始)
  {
    const ctx2 = await browser.newContext();
    const p2 = await ctx2.newPage();
    await p2.clock.install({ time: new Date('2026-11-30T23:59:00') });
    p2.on('pageerror', e => errors.push('pageerror2: ' + e.message));
    await p2.route('**/gstatic.com/**', r => r.abort());
    await p2.route('**/fonts.googleapis.com/**', r => r.abort());
    await p2.route('**/fonts.gstatic.com/**', r => r.abort());
    await p2.addInitScript(() => localStorage.setItem('schedule-book-local', '1'));
    await p2.goto(url);
    await p2.waitForSelector('nav.nav button');
    if (!(await p2.textContent('body')).includes('11月30日')) fail('home lacks 11月30日');
    await p2.click('.seg[aria-label="今日の通勤"] button:has-text("電車・徒歩")');
    await p2.waitForSelector('text=通勤(帰り・徒歩)');
    await p2.click('.seg[aria-label="今日の通勤"] button:has-text("車")');
    await p2.waitForSelector('text=通勤(帰り・車)');
    // 起床・就寝の記録が毎日のToDoに出て、「寝る」を押すと就寝にチェックがつく
    {
      const autoDone = (title) => p2.$eval('.item:has-text("' + title + '")', el => el.classList.contains('done')).catch(() => null);
      if (await autoDone('起床を記録する') !== false) fail('起床を記録する should be shown and unchecked');
      if (await autoDone('就寝を記録する') !== false) fail('就寝を記録する should be shown and unchecked');
      await p2.click('button.card:has-text("寝る")');
      await p2.waitForFunction(() => { const el = [...document.querySelectorAll('.item')].find(x => x.textContent.includes('就寝を記録する')); return el && el.classList.contains('done'); });
    }
    await p2.clock.runFor(120000);
    await p2.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await p2.waitForFunction(() => document.body.textContent.includes('12月1日'));
    await ctx2.close();
  }
  // 22時以降の記録忘れのお知らせ(別コンテキスト)
  {
    const ctxL = await browser.newContext();
    const pl = await ctxL.newPage();
    await pl.clock.install({ time: new Date(2026, 10, 30, 21, 58, 0) });
    pl.on('pageerror', e => errors.push('pageerrorL: ' + e.message));
    await pl.route('**/gstatic.com/**', r => r.abort());
    await pl.route('**/fonts.googleapis.com/**', r => r.abort());
    await pl.route('**/fonts.gstatic.com/**', r => r.abort());
    await pl.addInitScript(() => localStorage.setItem('schedule-book-local', '1'));
    await pl.goto(url);
    await pl.waitForSelector('nav.nav button');
    if (await pl.$('.latebar')) fail('latebar shown before 22:00');
    await pl.clock.runFor(3 * 60 * 1000); // 22:01 になると1分以内に出る
    await pl.waitForSelector('.latebar');
    const items = async () => pl.$$eval('.latebar button', bs => bs.map(b => b.textContent.trim()));
    if (JSON.stringify(await items()) !== JSON.stringify(['起床', '体重', '歩数'])) fail('latebar items ' + JSON.stringify(await items()));
    await pl.click('nav.nav button:has-text("ToDo")');
    await pl.waitForSelector('.latebar'); // どのタブでも出る
    await pl.click('.latebar button:text-is("歩数")');
    await pl.fill('#num-in', '5000');
    await pl.click('button.btn:has-text("保存")');
    await pl.waitForFunction(() => ![...document.querySelectorAll('.latebar button')].some(b => b.textContent.trim() === '歩数'));
    await pl.click('.latebar button:text-is("体重")');
    await pl.fill('#num-in', '60.8');
    await pl.click('button.btn:has-text("保存")');
    await pl.waitForFunction(() => { const b = [...document.querySelectorAll('.latebar button')].map(x => x.textContent.trim()); return b.length === 1 && b[0] === '起床'; });
    await pl.click('.latebar button:text-is("起床")'); // 睡眠の記録が開く
    await pl.waitForSelector('.sheet, [role=dialog]');
    await ctxL.close();
  }
  // 考えごと: 書きなぐり → その日のノート(タイトルは日付)に箇条書きで足される(別コンテキスト)
  {
    const ctxJ = await browser.newContext();
    const pj = await ctxJ.newPage();
    await pj.clock.setFixedTime(new Date(2026, 10, 30, 12, 0, 0));
    pj.on('pageerror', e => errors.push('pageerrorJ: ' + e.message));
    await pj.route('**/gstatic.com/**', r => r.abort());
    await pj.route('**/fonts.googleapis.com/**', r => r.abort());
    await pj.route('**/fonts.gstatic.com/**', r => r.abort());
    await pj.addInitScript(() => localStorage.setItem('schedule-book-local', '1'));
    await pj.goto(url);
    await pj.click('nav.nav button:has-text("考えごと")');
    await pj.fill('#nt-jot', '寒い');
    await pj.click('button:text-is("書く")');
    await pj.fill('#nt-jot', '散歩したい\n灯油を買う');
    await pj.click('button:text-is("書く")');
    if ((await pj.inputValue('#nt-jot')) !== '') fail('jot box not cleared');
    // 書いた覚え書きは、ページを開いたらすぐ見える(開き直しても)
    for (const w of ['寒い', '散歩したい', '灯油を買う']) await pj.waitForSelector('text=' + w);
    await pj.click('nav.nav button:has-text("ホーム")');
    await pj.click('nav.nav button:has-text("考えごと")');
    await pj.waitForSelector('text=今日 11月30日（月）');
    for (const w of ['寒い', '散歩したい', '灯油を買う']) await pj.waitForSelector('text=' + w);
    if ((await pj.$$('.item .title:text-is("11月30日（月）")')).length) fail('day note duplicated in the ノート list');
    await pj.click('button[aria-label="11月30日（月）の覚え書きを開く"]');
    await pj.waitForSelector('h1:has-text("11月30日（月）")');
    const cache = await pj.evaluate(() => JSON.parse(localStorage.getItem('thinking-notes.v1') || '{}'));
    const f = cache.files && cache.files['notes/d-2026-11-30.md'];
    if (!f || f.text !== '# 11月30日（月）\n- 寒い\n- 散歩したい\n- 灯油を買う') fail('day note text ' + JSON.stringify(f && f.text));
    await ctxJ.close();
  }
  // 買い物リスト:急ぎの印をつけたものが残っているときだけホームに「買い物があります」(別コンテキスト、月曜=仕事の日)
  {
    const ctxS = await browser.newContext();
    const ps = await ctxS.newPage();
    await ps.clock.setFixedTime(new Date(2026, 10, 30, 8, 0, 0));
    ps.on('pageerror', e => errors.push('pageerrorS: ' + e.message));
    await ps.route('**/gstatic.com/**', r => r.abort());
    await ps.route('**/fonts.googleapis.com/**', r => r.abort());
    await ps.route('**/fonts.gstatic.com/**', r => r.abort());
    await ps.addInitScript(() => localStorage.setItem('schedule-book-local', '1'));
    await ps.goto(url);
    await ps.click('nav.nav button:has-text("ToDo")');
    await ps.click('.seg button:has-text("買い物")');
    await ps.fill('#shop-name', '洗剤');
    await ps.click('button:text-is("追加")');
    await ps.click('nav.nav button:has-text("ホーム")');
    await ps.waitForSelector('text=今日の予定');
    if ((await ps.textContent('body')).includes('買い物があります')) fail('non-urgent item triggered the hint');
    await ps.click('nav.nav button:has-text("ToDo")');
    await ps.click('.seg button:has-text("買い物")');
    await ps.fill('#shop-name', '牛乳');
    await ps.check('#shop-urgent');
    await ps.click('button:text-is("追加")');
    const firstItem = await ps.textContent('.item >> nth=0');
    if (!firstItem.includes('牛乳')) fail('urgent item should be listed first, got ' + firstItem);
    await ps.click('nav.nav button:has-text("ホーム")');
    await ps.waitForSelector('text=帰りに買い物があります(牛乳)');
    await ps.click('button:has-text("帰りに買い物があります")'); // 押すと買い物リストへ
    await ps.waitForSelector('#shop-name');
    await ps.click('button[aria-label="牛乳の急ぎを外す"]');
    await ps.click('nav.nav button:has-text("ホーム")');
    await ps.waitForSelector('text=今日の予定');
    if ((await ps.textContent('body')).includes('買い物があります')) fail('hint remained after unmarking urgent');
    await ctxS.close();
  }
  // 夜中に前の日の家事をチェック:ホームに「昨日の分」が出て、実績は前の日の 23:59 までで入る(別コンテキスト)
  {
    const ctxN = await browser.newContext();
    const pn = await ctxN.newPage();
    await pn.clock.install({ time: new Date(2026, 10, 30, 22, 0, 0) });
    pn.on('pageerror', e => errors.push('pageerrorN: ' + e.message));
    await pn.route('**/gstatic.com/**', r => r.abort());
    await pn.route('**/fonts.googleapis.com/**', r => r.abort());
    await pn.route('**/fonts.gstatic.com/**', r => r.abort());
    await pn.addInitScript(() => localStorage.setItem('schedule-book-local', '1'));
    await pn.goto(url);
    await pn.click('nav.nav button:has-text("ToDo")');
    await pn.click('button[aria-label="家事・ToDoを追加"]');
    await pn.click('.chips button.chip >> nth=0'); // 洗濯(45分)
    await pn.click('button:has-text("次へ(1件)")');
    await pn.click('button:has-text("1件を登録")');
    await pn.click('nav.nav button:has-text("ホーム")');
    await pn.clock.runFor(2.5 * 60 * 60 * 1000); // 0:30
    await pn.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await pn.waitForSelector('text=昨日の分');
    await pn.click('button[aria-label="洗濯を完了にする"]');
    await pn.waitForSelector('button[aria-label="洗濯を未完了に戻す"]');
    const acts = await pn.evaluate(() => JSON.parse(localStorage.getItem('schedule-book-v1')).days['2026-11-30'].actuals);
    const wash = acts.filter(a => a.title === '洗濯')[0];
    const washTask = await pn.evaluate(() => JSON.parse(localStorage.getItem('schedule-book-v1')).days['2026-11-30'].tasks.filter(t => t.title === '洗濯')[0]);
    /* 時間を決めた家事は、夜中にチェックしても予定の時刻のまま実績に入る(あとで直せる) */
    if (!wash || wash.start !== washTask.start || wash.end !== washTask.end || wash.planStart !== washTask.start) fail('late-night actual ' + JSON.stringify(acts) + JSON.stringify(washTask));
    // 仕事・通勤は前の日の分として自動で実績に入っている
    if (JSON.stringify(acts.filter(a => a.auto).map(a => a.link).sort()) !== JSON.stringify(['c:back', 'c:go', 'work'])) fail('auto actuals ' + JSON.stringify(acts));
    await ctxN.close();
  }
  // 仕事・通勤は終わったら自動で実績に入る。消したら入れ直さない(別コンテキスト、月曜 12:00)
  {
    const ctxA = await browser.newContext();
    const pa = await ctxA.newPage();
    await pa.clock.install({ time: new Date(2026, 10, 30, 12, 0, 0) });
    pa.on('pageerror', e => errors.push('pageerrorA: ' + e.message));
    await pa.route('**/gstatic.com/**', r => r.abort());
    await pa.route('**/fonts.googleapis.com/**', r => r.abort());
    await pa.route('**/fonts.gstatic.com/**', r => r.abort());
    await pa.addInitScript(() => localStorage.setItem('schedule-book-local', '1'));
    await pa.goto(url);
    await pa.waitForSelector('nav.nav button');
    const autos = async () => pa.evaluate(() => { const d = (JSON.parse(localStorage.getItem('schedule-book-v1') || '{}').days || {})['2026-11-30']; return d ? d.actuals.filter(a => a.auto).map(a => a.link).sort() : []; });
    await pa.waitForFunction(() => { const d = (JSON.parse(localStorage.getItem('schedule-book-v1') || '{}').days || {})['2026-11-30']; return d && d.actuals.some(a => a.link === 'c:go'); });
    if (JSON.stringify(await autos()) !== JSON.stringify(['c:go'])) fail('at 12:00 only 通勤(行き) should be auto-recorded: ' + JSON.stringify(await autos()));
    // 時間割の実績で消すと、1分たっても入れ直さない
    await pa.click('nav.nav button:has-text("時間割")');
    await pa.click('.seg button:has-text("実績")');
    await pa.click('[aria-label^="通勤(行き・車)"]');
    await pa.click('button:has-text("この実績を削除")');
    await pa.click('button:has-text("本当に削除する")');
    await pa.clock.runFor(2 * 60 * 1000);
    if ((await autos()).length) fail('deleted auto actual came back: ' + JSON.stringify(await autos()));
    // 夕方になると仕事と帰りの通勤が入る
    await pa.clock.runFor(7 * 60 * 60 * 1000); // 19:02
    await pa.waitForFunction(() => { const d = JSON.parse(localStorage.getItem('schedule-book-v1')).days['2026-11-30']; return d.actuals.some(a => a.link === 'c:back'); });
    if (JSON.stringify(await autos()) !== JSON.stringify(['c:back', 'work'])) fail('evening auto actuals ' + JSON.stringify(await autos()));
    await ctxA.close();
  }
  // 毎日のやること(夕飯):毎日やることに出て、チェックで実績に入る。その日だけ消すと入れ直さない(別コンテキスト)
  {
    const ctxD = await browser.newContext();
    const pd = await ctxD.newPage();
    await pd.clock.install({ time: new Date(2026, 10, 30, 19, 40, 0) });
    pd.on('pageerror', e => errors.push('pageerrorD: ' + e.message));
    await pd.route('**/gstatic.com/**', r => r.abort());
    await pd.route('**/fonts.googleapis.com/**', r => r.abort());
    await pd.route('**/fonts.gstatic.com/**', r => r.abort());
    await pd.addInitScript(() => localStorage.setItem('schedule-book-local', '1'));
    await pd.goto(url);
    const row = 'section.today .item:has-text("夕飯")';
    await pd.waitForSelector(row);
    if (!(await pd.textContent(row)).includes('毎日・30分')) fail('夕飯 row lacks 毎日・30分');
    await pd.click('button[aria-label="夕飯を完了にする"]');
    await pd.waitForSelector('button[aria-label="夕飯を未完了に戻す"]');
    const day = await pd.evaluate(() => JSON.parse(localStorage.getItem('schedule-book-v1')).days['2026-11-30']);
    const din = day.actuals.filter(a => a.title === '夕飯')[0];
    if (!din || din.start !== '19:10' || din.end !== '19:40') fail('夕飯 actual ' + JSON.stringify(day.actuals));
    if (day.tasks.filter(t => t.daily === 'dinner').length !== 1) fail('夕飯 should be added once');
    // この日だけ外す
    await pd.click('button[aria-label="夕飯を未完了に戻す"]');
    await pd.click(row + ' button.plainbtn');
    await pd.click('button.btn.danger:text-is("削除")');
    await pd.click('button:has-text("本当に削除する")');
    await pd.clock.runFor(2 * 60 * 1000);
    if (await pd.$(row)) fail('removed 夕飯 came back the same day');
    await ctxD.close();
  }
  // 予定をまとめて追加:貼る → 確認画面 → 追加。今ある予定は残り、仕事なしの日になり、2回貼っても二重にならない(別コンテキスト)
  {
    const ctxB = await browser.newContext();
    const pb = await ctxB.newPage();
    await pb.clock.setFixedTime(new Date(2026, 11, 4, 12, 0, 0));
    pb.on('pageerror', e => errors.push('pageerrorB: ' + e.message));
    await pb.route('**/gstatic.com/**', r => r.abort());
    await pb.route('**/fonts.googleapis.com/**', r => r.abort());
    await pb.route('**/fonts.gstatic.com/**', r => r.abort());
    await pb.addInitScript(() => {
      localStorage.setItem('schedule-book-local', '1');
      localStorage.setItem('schedule-book-v1', JSON.stringify({ days: { '2026-12-11': { date: '2026-12-11', events: [{ id: 'keep', title: '既存の予定', cat: 'other', allDay: false, start: '22:00', end: '22:30' }], tasks: [], actuals: [], note: '日記はそのまま' } } }));
    });
    const bulk = JSON.stringify({ app: 'schedule-book-events', workOff: ['2026-12-11'], events: [
      { date: '2026-12-11', start: '06:30', end: '09:45', cat: 'idol', title: '出発', memo: '凍結注意', monthly: false },
      { date: '2026-12-11', start: '18:00', end: '21:00', cat: 'idol', title: '卒業公演', memo: '場所:横浜アリーナ' },
      { date: '2026-12-12', start: '07:00', end: '10:00', cat: 'idol', title: '帰路', memo: '' }
    ] });
    await pb.goto(url);
    const addOnce = async () => {
      await pb.click('button[aria-label="設定"]');
      await pb.click('button:has-text("予定をまとめて追加")');
      await pb.fill('#bulk-text', bulk);
      await pb.click('button:text-is("確認する")');
      await pb.waitForSelector('text=12月11日（金）・仕事なしにする');
      await pb.waitForSelector('text=凍結注意');
      await pb.click('button:text-is("3件を追加")');
      await pb.waitForSelector('text=3件の予定を追加しました');
      await pb.click('button[aria-label="戻る"]');
    };
    await addOnce();
    await addOnce();
    const days = await pb.evaluate(() => JSON.parse(localStorage.getItem('schedule-book-v1')).days);
    const d11 = days['2026-12-11'], d12 = days['2026-12-12'];
    if (JSON.stringify(d11.events.map(e => e.title)) !== JSON.stringify(['既存の予定', '出発', '卒業公演'])) fail('bulk day 11 events ' + JSON.stringify(d11.events.map(e => e.title)));
    if (d11.workOff !== true) fail('bulk should set work off');
    if (d11.note !== '日記はそのまま') fail('bulk changed the diary');
    if (!d12 || d12.events.length !== 1 || d12.events[0].memo !== '') fail('bulk day 12 ' + JSON.stringify(d12));
    // 「時間割だけ」の予定はマンスリーのカレンダーに出ない(時間割には出る)
    await pb.click('nav.nav button:has-text("マンスリー")');
    await pb.click('button.cell[aria-label^="12月11日"]');
    const cellText = await pb.textContent('button.cell[aria-label^="12月11日"]');
    if (cellText.includes('出発') || !cellText.includes('卒業公演')) fail('month cell 12/11: ' + cellText);
    await pb.click('button:has-text("時間割を見る")');
    await pb.waitForSelector('text=出発');
    // 確認画面で切り替え:すべて時間割だけ → 公演だけマンスリーにも出す
    await pb.click('button[aria-label="設定"]');
    await pb.click('button:has-text("予定をまとめて追加")');
    await pb.fill('#bulk-text', bulk.replace(', monthly: false', ''));
    await pb.click('button:text-is("確認する")');
    await pb.click('button:text-is("すべて時間割だけにする")');
    await pb.click('button[aria-label="卒業公演をマンスリーにも出す"]');
    await pb.click('button:text-is("3件を追加")');
    const ev11 = await pb.evaluate(() => JSON.parse(localStorage.getItem('schedule-book-v1')).days['2026-12-11'].events.map(e => [e.title, !!e.hideInMonth]));
    if (JSON.stringify(ev11) !== JSON.stringify([['既存の予定', false], ['出発', true], ['卒業公演', false]])) fail('toggle result ' + JSON.stringify(ev11));
    await ctxB.close();
  }
  // 通勤の分析:未修正の印 → 実績編集で直す(タグ・メモ)→ 通勤の分析画面(別コンテキスト、2026-12-07 月 19:00)
  {
    const ctxC = await browser.newContext();
    const pc = await ctxC.newPage();
    await pc.clock.install({ time: new Date(2026, 11, 7, 19, 0, 0) });
    pc.on('pageerror', e => errors.push('pageerrorC: ' + e.message));
    await pc.route('**/gstatic.com/**', r => r.abort());
    await pc.route('**/fonts.googleapis.com/**', r => r.abort());
    await pc.route('**/fonts.gstatic.com/**', r => r.abort());
    await pc.addInitScript(() => {
      if (localStorage.getItem('seededC')) return;
      localStorage.setItem('seededC', '1');
      localStorage.setItem('schedule-book-local', '1');
      const days = {};
      const go = [['2026-11-24', '07:45', '08:22', []], ['2026-11-25', '07:50', '08:31', ['delay']], ['2026-11-26', '07:40', '08:15', []], ['2026-11-27', '07:48', '08:25', []], ['2026-11-30', '07:52', '08:27', []], ['2026-12-01', '07:46', '08:40', ['detour']]];
      go.forEach(([d, a, b, tags]) => { days[d] = { date: d, events: [], tasks: [], actuals: [{ id: 'g' + d, link: 'c:go', title: '通勤(行き・車)', cat: 'commute', start: a, end: b, auto: true, edited: true, commuteTags: tags }] }; });
      // 今日:自動で入ったまま(予定どおり)の行きと、通勤以外の実績
      days['2026-12-07'] = { date: '2026-12-07', events: [], tasks: [], actuals: [
        { id: 'auto-c:go', link: 'c:go', title: '通勤(行き・車)', cat: 'commute', start: '07:50', end: '08:30', auto: true },
        { id: 'gym', link: null, title: 'ジム', cat: 'other', start: '20:00', end: '20:30' }
      ], autoOff: ['c:back', 'work'] };
      const settings = { work: { days: [1, 2, 3, 4, 5], start: '08:30', end: '17:30', skipHoliday: true }, commute: { car: { go: 40, back: 40 }, train: { go: 60, back: 60 }, default: 'car' } };
      localStorage.setItem('schedule-book-v1', JSON.stringify({ settings, days }));
    });
    await pc.goto(url);
    await pc.click('nav.nav button:has-text("時間割")');
    await pc.click('.seg button:has-text("実績")');
    await pc.waitForSelector('text=直していない通勤が1件あります');
    await pc.waitForSelector('[aria-label^="通勤(行き・車)"] .unfix');
    // 通勤以外の実績にはメモ欄が出ない
    await pc.click('[aria-label^="ジム"]');
    if (await pc.$('#ac-note')) fail('memo field shown for a non-commute actual');
    await pc.click('button:text-is("キャンセル")');
    // 通勤を直す:タグとメモ
    await pc.click('[aria-label^="通勤(行き・車)"]');
    await pc.fill('#ac-start', '07:44');
    await pc.click('.chips button:has-text("渋滞・遅延")');
    await pc.fill('#ac-note', 'コンビニに寄った');
    await pc.click('button:text-is("保存")');
    const a = await pc.evaluate(() => JSON.parse(localStorage.getItem('schedule-book-v1')).days['2026-12-07'].actuals.filter(x => x.id === 'auto-c:go')[0]);
    if (!(a.edited === true && a.start === '07:44' && JSON.stringify(a.commuteTags) === '["delay"]' && a.note === 'コンビニに寄った')) fail('commute edit ' + JSON.stringify(a));
    const gym = await pc.evaluate(() => JSON.parse(localStorage.getItem('schedule-book-v1')).days['2026-12-07'].actuals.filter(x => x.id === 'gym')[0]);
    if ('commuteTags' in gym || 'note' in gym || 'edited' in gym) fail('non-commute actual changed ' + JSON.stringify(gym));
    if (await pc.$('.unfix')) fail('unfix mark remained after editing');
    // 通勤の分析
    await pc.click('.seg button:has-text("通勤")');
    await pc.waitForSelector('text=行き・車');
    const body = await pc.textContent('body');
    if (!body.includes('6件')) fail('analysis count (detour excluded by default) ' + body.match(/\d+件/g));
    if (!body.includes('までに出れば、90%の日は8:30に間に合う')) fail('analysis lacks departBy line');
    if ((await pc.$$('svg[aria-label$="散布図"] circle')).length !== 6) fail('scatter points');
    await pc.click('text=寄り道も含める');
    await pc.waitForFunction(() => document.querySelectorAll('svg[aria-label$="散布図"] circle').length === 7);
    await pc.click('text=渋滞・遅延を除く');
    await pc.waitForFunction(() => document.querySelectorAll('svg[aria-label$="散布図"] circle').length === 5);
    await pc.waitForSelector('text=データが少なめ', { state: 'detached' }).catch(() => {});
    await ctxC.close();
  }
  // その日だけの睡眠の予定:マンスリー → その日の時間割 → 起床・就寝の線を押して変える(別コンテキスト)
  {
    const ctxP = await browser.newContext();
    const pp = await ctxP.newPage();
    await pp.clock.setFixedTime(new Date(2026, 11, 7, 12, 0, 0));
    pp.on('pageerror', e => errors.push('pageerrorP: ' + e.message));
    await pp.route('**/gstatic.com/**', r => r.abort());
    await pp.route('**/fonts.googleapis.com/**', r => r.abort());
    await pp.route('**/fonts.gstatic.com/**', r => r.abort());
    await pp.addInitScript(() => localStorage.setItem('schedule-book-local', '1'));
    await pp.goto(url);
    await pp.click('nav.nav button:has-text("マンスリー")');
    await pp.click('button.cell[aria-label^="12月11日"]');
    await pp.click('button:has-text("時間割を見る")');
    await pp.click('.seg button:text-is("予定")');
    await pp.click('button.marktap:has-text("起床")');
    await pp.fill('#sp-wake', '05:45');
    await pp.fill('#sp-bed', '00:30');
    await pp.click('button:text-is("保存")');
    await pp.waitForSelector('button.marktap:has-text("起床（この日）05:45")');
    await pp.waitForSelector('button.marktap:has-text("就寝（この日）00:30")');
    const sp = await pp.evaluate(() => JSON.parse(localStorage.getItem('schedule-book-v1')).days['2026-12-11'].sleepPlan);
    if (JSON.stringify(sp) !== JSON.stringify({ wake: '05:45', bed: '00:30' })) fail('sleepPlan ' + JSON.stringify(sp));
    // ほかの日は変わらない
    await pp.click('button[aria-label="次の日"]').catch(() => {});
    await pp.click('button.marktap:has-text("就寝")');
    await pp.click('button:text-is("キャンセル")');
    if (await pp.$('button.marktap:has-text("この日")')) fail('next day should keep the usual goal');
    // 元に戻す
    await pp.click('button[aria-label="前の日"]').catch(() => {});
    await pp.click('button.marktap:has-text("起床")');
    await pp.click('button:text-is("いつもの目標に戻す")');
    await pp.waitForSelector('button.marktap:has-text("起床（目標）")');
    const sp2 = await pp.evaluate(() => JSON.parse(localStorage.getItem('schedule-book-v1')).days['2026-12-11'].sleepPlan);
    if (sp2) fail('sleepPlan should be removed');
    await ctxP.close();
  }
  // 大型鯖:鯖オープン(期間)と鯖参加。カレンダーのマスには参加だけ★、時間割には両方(別コンテキスト)
  {
    const ctxG = await browser.newContext();
    const pg = await ctxG.newPage();
    await pg.clock.setFixedTime(new Date(2026, 11, 10, 12, 0, 0));
    pg.on('pageerror', e => errors.push('pageerrorG: ' + e.message));
    await pg.route('**/gstatic.com/**', r => r.abort());
    await pg.route('**/fonts.googleapis.com/**', r => r.abort());
    await pg.route('**/fonts.gstatic.com/**', r => r.abort());
    await pg.addInitScript(() => localStorage.setItem('schedule-book-local', '1'));
    await pg.goto(url);
    await pg.click('nav.nav button:has-text("マンスリー")');
    await pg.click('button:text-is("イベント")');
    await pg.click('button:has-text("＋ イベントを追加")');
    await pg.fill('#ky-name', 'ストグラ');
    await pg.click('.seg[aria-label="状態"] button:text-is("出場決定")');
    await pg.click('button:has-text("＋ 日時を追加")');
    await pg.selectOption('#ky-t0', 'server');
    await pg.fill('#ky-d0', '2026-12-14'); await pg.fill('#ky-de0', '2026-12-20');
    await pg.fill('#ky-s0', '20:00'); await pg.fill('#ky-e0', '02:00');
    await pg.click('button:has-text("＋ 日時を追加")');
    await pg.selectOption('#ky-t1', 'serverjoin');
    await pg.fill('#ky-d1', '2026-12-16'); await pg.fill('#ky-s1', '21:00');
    await pg.click('.sheet button:text-is("保存"), [role=dialog] button:text-is("保存")');
    await pg.waitForSelector('text=鯖オープン');
    await pg.click('button:text-is("予定")');
    const c16 = await pg.textContent('button.cell[aria-label^="12月16日"]'), c15 = await pg.textContent('button.cell[aria-label^="12月15日"]');
    if (c16.includes('ストグラ') || c15.includes('ストグラ')) fail('server items should not be in month cells 16:' + c16 + ' 15:' + c15);
    await pg.click('button.cell[aria-label^="12月16日"]');
    if ((await pg.textContent('body')).includes('ストグラ(鯖')) fail('server items should not be in the month day list');
    await pg.click('button:has-text("時間割を見る")');
    await pg.waitForSelector('[aria-label^="ストグラ(鯖参加)"]');
    await pg.waitForSelector('text=ストグラ(鯖オープン)');
    await ctxG.close();
  }
  // やりたいことと空き時間の誘い(別コンテキスト、7:00 固定)
  {
    const ctx3 = await browser.newContext();
    const p3 = await ctx3.newPage();
    await p3.clock.setFixedTime(new Date(2026, 10, 30, 7, 0, 0));
    p3.on('pageerror', e => errors.push('pageerror3: ' + e.message));
    await p3.route('**/gstatic.com/**', r => r.abort());
    await p3.route('**/fonts.googleapis.com/**', r => r.abort());
    await p3.route('**/fonts.gstatic.com/**', r => r.abort());
    await p3.addInitScript(() => localStorage.setItem('schedule-book-local', '1'));
    await p3.goto(url);
    // まとまった空き時間がある日は、時間割とは別に「今日のおすすめ」を1つだけ出す
    await p3.waitForSelector('text=今日のおすすめ');
    if ((await p3.$$('button[aria-label$="をやる"]')).length !== 1) fail('should show exactly one suggestion');
    if ((await p3.$$('.card:has(.h2:text-is("今日の予定")) button[aria-label$="をやる"]')).length) fail('suggestion inside the flow');
    await p3.waitForSelector('text=空き'); // 流れには空き時間だけが出る
    const card = '.card:has(.h2:text-is("今日のおすすめ"))';
    const before = await p3.textContent(card);
    await p3.click('button:text-is("ほかの")');
    if ((await p3.textContent(card)) === before) fail('ほかの did not change the suggestion');
    const first = await p3.textContent(card);
    await p3.click('button[aria-label$="をやる"]');
    await p3.waitForSelector('text=やることに入れました');
    // まだ1時間以上空いているので、別のおすすめをもう1つ出す(のこり時間つき)
    await p3.waitForFunction((f) => { const c = [...document.querySelectorAll('.card')].find(x => x.textContent.includes('今日のおすすめ')); return c && c.textContent !== f && c.textContent.includes('のこり'); }, first);
    await p3.click('button[aria-label$="をやる"]');
    // 候補(散歩・ストレッチ)を使い切ったら出さない
    await p3.waitForFunction(() => !document.body.textContent.includes('今日のおすすめ'));
    const todoText = await p3.textContent('section.today');
    if (!(todoText.includes('散歩') && todoText.includes('ストレッチ'))) fail('both suggestions should be in やること ' + todoText);
    await p3.click('nav.nav button:has-text("ToDo")');
    await p3.waitForSelector('text=やりたいこと（何度でも）');
    await p3.click('.between:has-text("やりたいこと（何度でも）") button:has-text("追加")');
    await p3.fill('#ws-name', '簿記');
    await p3.click('button.btn:has-text("保存")');
    await p3.waitForSelector('button[aria-label="簿記を編集"]');
    await ctx3.close();
  }
  // 本の提案(別コンテキスト、7:00 固定。local モード限定のテスト用 __TEST_BOOKS__)
  {
    const ctx4 = await browser.newContext();
    const p4 = await ctx4.newPage();
    await p4.clock.setFixedTime(new Date(2026, 10, 30, 7, 0, 0));
    p4.on('pageerror', e => errors.push('pageerror4: ' + e.message));
    await p4.route('**/gstatic.com/**', r => r.abort());
    await p4.route('**/fonts.googleapis.com/**', r => r.abort());
    await p4.route('**/fonts.gstatic.com/**', r => r.abort());
    await p4.addInitScript(() => {
      localStorage.setItem('schedule-book-local', '1');
      window.__TEST_BOOKS__ = [{ id: 'BOOK-0001', title: 'テスト本', status: '未読', kind: '小説' }, { id: 'BOOK-0002', title: 'テスト雑誌', status: '未読', kind: '雑誌' }];
    });
    await p4.goto(url);
    await p4.waitForSelector('text=今日のおすすめ');
    let seen = false;
    for (let i = 0; i < 8 && !seen; i++) {
      if ((await p4.textContent('body')).includes('『テスト本』を読み始めませんか')) { seen = true; break; }
      await p4.click('button:text-is("ほかの") >> nth=0');
    }
    if (!seen) fail('book suggestion never appeared');
    if ((await p4.textContent('body')).includes('テスト雑誌')) fail('magazine was suggested');
    await ctx4.close();
  }
  // 小柳イベント帳: マンスリーの「イベント」で作ると、その日の時間割に出る
  {
    await page.click('nav.nav button:has-text("マンスリー")');
    await page.click('button:text-is("イベント")');
    await page.click('button:has-text("＋ イベントを追加")');
    await page.fill('#ky-name', 'にじさんじ○○杯');
    await page.click('button:has-text("＋ 日時を追加")');
    await page.fill('#ky-s0', '19:00');
    await page.click('.sheet button:text-is("保存"), [role=dialog] button:text-is("保存")');
    await page.waitForSelector('text=出場しそう');
    await page.click('nav.nav button:has-text("時間割")');
    await page.waitForSelector('[aria-label^="にじさんじ○○杯(大会)"]');
    await page.click('nav.nav button:has-text("ホーム")');
    await page.waitForSelector('text=にじさんじ○○杯(大会)');
    // 出場決定のライブ(本番)はカレンダーのマスに★つきで出る。出場しそうの大会はマスには出ない
    await page.click('nav.nav button:has-text("マンスリー")');
    await page.click('button:text-is("イベント")');
    await page.click('button:has-text("＋ イベントを追加")');
    await page.fill('#ky-name', '○○ライブ');
    await page.click('.seg[aria-label="状態"] button:text-is("出場決定")');
    await page.click('button:has-text("＋ 日時を追加")');
    await page.selectOption('#ky-t0', 'live');
    await page.fill('#ky-d0', '2026-11-30');
    await page.fill('#ky-s0', '18:00');
    // スクリムは時間の欄が出ない(時間なしの予定)
    await page.click('button:has-text("＋ 日時を追加")');
    await page.selectOption('#ky-t1', 'scrim');
    if (await page.$('#ky-s1')) fail('scrim slot shows time inputs');
    if ((await page.$$eval('#ky-t0 option', os => os.map(o => o.textContent))).includes('リハーサル')) fail('リハーサル still offered');
    await page.fill('#ky-d1', '2026-11-28');
    await page.fill('#ky-de1', '2026-11-29'); // 日付に幅を持たせる
    // 告知には内容を書ける(例:LOLチーム発表)
    await page.click('button:has-text("＋ 日時を追加")');
    await page.selectOption('#ky-t2', 'announce');
    await page.fill('#ky-d2', '2026-11-30');
    await page.fill('#ky-n2', 'LOLチーム発表');
    await page.click('.sheet button:text-is("保存"), [role=dialog] button:text-is("保存")');
    await page.waitForSelector('text=LOLチーム発表');
    await page.waitForSelector('text=11/28(土)〜11/29(日)');
    await page.click('button:text-is("予定")');
    const cell = 'button.cell[aria-label^="11月30日"]';
    await page.waitForSelector(cell + ' .ev:has-text("★○○ライブ(ライブ)")');
    if ((await page.textContent(cell)).includes('にじさんじ○○杯')) fail('maybe tournament shown in calendar cell');
    await page.waitForSelector('text=○○ライブ(告知・LOLチーム発表)'); // その日の一覧に内容つきで出る
  }
  // 考えごと: 貼り付けて取り込む → やることへ → GitHub 同期(api.github.com は偽の応答)
  {
    const posted = { trees: [], commits: [], patches: 0 };
    await page.route('https://api.github.com/**', async (route) => {
      const req = route.request(), u = new URL(req.url()), p = u.pathname.replace('/repos/NanaShack/thinking-notes-data/', '');
      const json = (o, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(o) });
      if (req.method() === 'GET' && p === 'git/ref/heads/main') return json({ object: { sha: 'c1' } });
      if (req.method() === 'GET' && p === 'git/commits/c1') return json({ tree: { sha: 't1' } });
      if (req.method() === 'GET' && p === 'git/trees/t1') return json({ tree: [] });
      if (req.method() === 'POST' && p === 'git/trees') { const b = req.postDataJSON(); posted.trees.push(b); return json({ sha: 't2' }); }
      if (req.method() === 'POST' && p === 'git/commits') { posted.commits.push(req.postDataJSON()); return json({ sha: 'c2' }); }
      if (req.method() === 'PATCH' && p === 'git/refs/heads/main') { posted.patches++; return json({}); }
      if (req.method() === 'GET' && p === 'git/trees/t2') return json({ tree: (posted.trees[0].tree || []).map((e, i) => ({ path: e.path, type: 'blob', sha: 'sha' + i })) });
      return json({ message: 'unexpected ' + req.method() + ' ' + p }, 500);
    });
    await page.click('nav.nav button:has-text("考えごと")');
    await page.click('button:has-text("貼り付けて取り込む")');
    await page.fill('#nt-paste', '・寒い\n\t・[ ] 暖房を比べる');
    await page.click('.sheet button:text-is("取り込む")');
    await page.waitForSelector('text=暖房を比べる');
    await page.click('button:text-is("やることへ")');
    await page.click('nav.nav button:has-text("ToDo")');
    await page.click(".seg button:text-is(\"予定\")");
    await page.waitForSelector('.item:has-text("暖房を比べる")');
    await page.click('.item:has-text("暖房を比べる") button:text-is("ノートを開く")');
    await page.waitForSelector('text=暖房を比べる');
    // 編集: Enter で同じ深さの「- 」を続ける
    await page.click('button:text-is("編集")');
    await page.click('textarea[aria-label="ノートの本文"]');
    await page.keyboard.press('Control+End');
    await page.keyboard.press('Enter');
    const val = await page.inputValue('textarea[aria-label="ノートの本文"]');
    if (!/\n  - \[ \] $/.test(val)) fail('Enter did not continue the bullet: ' + JSON.stringify(val));
    await page.keyboard.type('追記');
    await page.keyboard.press('Tab');
    if (!(await page.inputValue('textarea[aria-label="ノートの本文"]')).endsWith('\n    - [ ] 追記')) fail('Tab did not indent');
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    if (!(await page.inputValue('textarea[aria-label="ノートの本文"]')).endsWith('\n  - [ ] 追記\n')) fail('empty bullet + Enter did not remove bullet');
    await page.click('button:text-is("完了")');
    await page.waitForSelector('text=追記');
    // 設定 → 同期
    await page.click('button[aria-label^="同期の状態"]');
    await page.fill('#nt-token', 'github_pat_dummy');
    await page.click('button:text-is("保存して同期")');
    await page.waitForFunction(() => document.body.textContent.includes('同期しました'), null, { timeout: 8000 });
    const paths = (posted.trees[0] ? posted.trees[0].tree : []).map(e => e.path);
    if (!paths.some(x => x.startsWith('notes/') && x.endsWith('.md'))) fail('tree POST lacks notes/: ' + JSON.stringify(paths));
    if (!paths.includes('CLAUDE.md')) fail('tree POST lacks CLAUDE.md: ' + JSON.stringify(paths));
    if (!posted.commits[0] || !/考えごとノート: 1件を更新/.test(posted.commits[0].message)) fail('commit message ' + JSON.stringify(posted.commits));
    if (posted.patches !== 1) fail('ref patch count ' + posted.patches);
    const tokenLeak = await page.evaluate(() => Object.keys(localStorage).filter(k => k !== 'thinking-notes.cfg' && (localStorage.getItem(k) || '').includes('github_pat_dummy')));
    if (tokenLeak.length) fail('token leaked into ' + tokenLeak);
    await page.click('nav.nav button:has-text("考えごと")');
    await page.waitForSelector('text=同期済み');
  }
  // ---- ホームの今日やること・さっと追加・予定と実績・休日ホーム・家事の時刻・繰り返し買うもの・メモ・マンスリー(別コンテキスト、2026-12-21 月 20:30) ----
  {
    const ctxH = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const ph = await ctxH.newPage();
    await ph.clock.install({ time: new Date(2026, 11, 21, 20, 30, 0) });
    ph.on('pageerror', e => errors.push('pageerrorH: ' + e.message));
    await ph.route('**/gstatic.com/**', r => r.abort());
    await ph.route('**/fonts.googleapis.com/**', r => r.abort());
    await ph.route('**/fonts.gstatic.com/**', r => r.abort());
    await ph.addInitScript(() => {
      localStorage.setItem('schedule-book-local', '1');
      if (localStorage.getItem('seededH')) return;
      localStorage.setItem('seededH', '1');
      localStorage.setItem('schedule-book-v1', JSON.stringify({ days: { '2026-12-21': { date: '2026-12-21', events: [], tasks: [
        { id: 'w1', kind: 'chore', title: '洗濯', cat: 'house', min: 45, start: '19:00', end: '19:45', done: false, doneAt: null }
      ], actuals: [], note: '' } }, inbox: [{ id: 'i1', title: '書類の提出', cat: 'errand', due: '2026-12-21', done: false, createdAt: 1 }] }));
    });
    const store = () => ph.evaluate(() => JSON.parse(localStorage.getItem('schedule-book-v1')));
    await ph.goto(url);
    await ph.waitForSelector('section.today');
    // 一番上は「今日のToDo ○/○ 完了」。期限が今日の「いつかやる」も入る
    const firstCard = await ph.$eval('.app > section', el => el.getAttribute('aria-label'));
    if (firstCard !== '今日のToDo') fail('first section on weekday home is ' + firstCard);
    if (!(await ph.textContent('section.today')).includes('書類の提出')) fail('due-today inbox item not on home');
    // さっと追加:Enterだけで登録(時刻なし)
    await ph.fill('#home-todo', '銀行に電話');
    await ph.press('#home-todo', 'Enter');
    await ph.waitForSelector('section.today .item:has-text("銀行に電話")');
    if ((await ph.inputValue('#home-todo')) !== '') fail('quick add did not clear');
    let d = (await store()).days['2026-12-21'];
    const bank = d.tasks.filter(t => t.title === '銀行に電話')[0];
    if (!bank || bank.start !== null || bank.kind !== 'todo') fail('quick add task ' + JSON.stringify(bank));
    // 時刻つきの家事をチェック → 予定の時刻のまま実績へ → その場で「時刻を直す」→ 修正済み・予定との差
    await ph.click('button[aria-label="洗濯を完了にする"]');
    await ph.waitForSelector('.toast:has-text("実績 19:00–19:45")');
    await ph.click('.toast button:text-is("時刻を直す")');
    await ph.waitForSelector('text=予定のまま(まだ直していません)');
    await ph.fill('#ac-end', '20:00');
    await ph.waitForSelector('text=時間 +15分');
    await ph.click('button.btn:text-is("保存")');
    await ph.waitForSelector('section.today .abadge:has-text("修正済み・予定より+15分")');
    d = (await store()).days['2026-12-21'];
    const wa = d.actuals.filter(a => a.link === 't:w1')[0];
    if (!wa || wa.start !== '19:00' || wa.end !== '20:00' || !wa.edited || wa.planEnd !== '19:45') fail('fixed actual ' + JSON.stringify(wa));
    // 時刻なしのToDo:チェックした時刻が終了。チェックを外すと実績からも消える
    await ph.click('button[aria-label="銀行に電話を完了にする"]');
    d = (await store()).days['2026-12-21'];
    const ba = d.actuals.filter(a => a.title === '銀行に電話')[0];
    if (!ba || ba.end !== '20:30') fail('untimed actual ' + JSON.stringify(ba));
    await ph.click('button[aria-label="銀行に電話を未完了に戻す"]');
    d = (await store()).days['2026-12-21'];
    if (d.actuals.some(a => a.title === '銀行に電話')) fail('uncheck kept the actual');
    // 完了は下に、完了数とバー
    const titles = await ph.$$eval('section.today .item .title', els => els.map(e => e.textContent));
    if (titles[titles.length - 1] !== '洗濯') fail('done item not at the bottom ' + JSON.stringify(titles));
    if (!(await ph.textContent('section.today')).match(/1\/\d+完了/)) fail('progress text missing');
    // 家事の複数登録:確認画面で1件ずつ開始と所要時間を変える
    await ph.click('button:text-is("＋ 家事リストから選ぶ")');
    await ph.click('.chips button.chip:has-text("掃除機")');
    await ph.click('.chips button.chip:has-text("皿洗い")');
    await ph.click('button:text-is("次へ(2件)")');
    await ph.fill('#cs-1', '21:30');
    await ph.fill('#cm-1', '25');
    await ph.dispatchEvent('#cm-1', 'change');
    await ph.click('button:text-is("2件を登録")');
    d = (await store()).days['2026-12-21'];
    const dish = d.tasks.filter(t => t.title === '皿洗い')[0], vac = d.tasks.filter(t => t.title === '掃除機')[0];
    if (!dish || dish.start !== '21:30' || dish.end !== '21:55' || dish.min !== 25) fail('per-item chore time ' + JSON.stringify(dish));
    if (!vac || !vac.start || vac.start === '21:30') fail('first chore keeps its own time ' + JSON.stringify(vac));
    // メモ:書く → 固定すると上に出る → 完了で見えなくなる
    await ph.fill('#memo-new', '傘を返す');
    await ph.press('#memo-new', 'Enter');
    await ph.click('button[aria-label="上に固定する"]');
    await ph.waitForSelector('.pinned:has-text("傘を返す")');
    await ph.click('button[aria-label="「傘を返す」を完了にする"]');
    if (await ph.$('.pinned')) fail('done memo still pinned on home');
    if (!(await store()).memos.items[0].done) fail('memo not saved as done');
    // 休日に切り替え:やること → 買うもの → 時間割は折りたたみ。時刻なしで「午前」に入れられる
    await ph.click('.seg[aria-label="今日のホーム"] button:text-is("休日")');
    await ph.waitForSelector('section.today .h2:text-is("やること")');
    d = (await store()).days['2026-12-21'];
    if (d.dayType !== 'holiday' || d.workOff !== true) fail('holiday switch ' + JSON.stringify([d.dayType, d.workOff]));
    if (!(await ph.$('details.card.fold'))) fail('timetable is not folded on holiday');
    await ph.click('.seg[aria-label="追加する枠"] button:text-is("午前")');
    await ph.fill('#home-todo', '年賀状');
    await ph.press('#home-todo', 'Enter');
    await ph.waitForSelector('.slotgroup:has(.slotname:text-is("午前")) .item:has-text("年賀状")');
    await ph.fill('#home-shop', 'ペンライト');
    await ph.press('#home-shop', 'Enter');
    await ph.waitForSelector('.card:has(.h2:has-text("買うもの")) .item:has-text("ペンライト")');
    await ph.click('.seg[aria-label="今日のホーム"] button:text-is("平日")');
    d = (await store()).days['2026-12-21'];
    if (d.dayType !== null || d.workOff !== null) fail('back to weekday ' + JSON.stringify([d.dayType, d.workOff]));
    // 繰り返し買うもの:登録 → タップで買うものへ → チェックで消えて登録は残る。カテゴリの絞り込みは覚えておく
    await ph.click('nav.nav button:has-text("ToDo")');
    await ph.click('.seg button:has-text("買い物")');
    await ph.click('button:text-is("編集")');
    await ph.fill('#stp-new', '牛乳');
    await ph.click('button:text-is("登録")');
    await ph.fill('#stp-new', '洗剤');
    await ph.selectOption('#stp-newcat', 'daily');
    await ph.click('button:text-is("登録")');
    await ph.click('button:text-is("編集を終わる")');
    await ph.click('button.chip:has-text("牛乳")');
    await ph.click('.shopcats button:has-text("食料品")');
    const listed = await ph.$$eval('.item.shopbig .title', els => els.map(e => e.textContent));
    if (JSON.stringify(listed) !== JSON.stringify(['牛乳'])) fail('food filter ' + JSON.stringify(listed));
    await ph.click('button[aria-label="牛乳を買った"]');
    const sh = await store();
    if (sh.shopping.items.some(x => x.name === '牛乳')) fail('bought staple stays in list');
    if (!sh.staples.items.some(x => x.name === '牛乳')) fail('staple removed from registry');
    await ph.click('nav.nav button:has-text("ホーム")');
    await ph.click('nav.nav button:has-text("ToDo")');
    if ((await ph.getAttribute('.shopcats button:has-text("食料品")', 'aria-pressed')) !== 'true') fail('shop category not remembered');
    // マンスリー:日付を押すとその日のToDoが出て、そこから追加できる
    await ph.click('nav.nav button:has-text("マンスリー")');
    await ph.click('button.cell[aria-label^="12月24日"]');
    await ph.fill('#month-todo', 'ケーキを受け取る');
    await ph.press('#month-todo', 'Enter');
    await ph.waitForSelector('.item:has-text("ケーキを受け取る")');
    if (!(await store()).days['2026-12-24'].tasks.some(t => t.title === 'ケーキを受け取る')) fail('monthly quick add not saved on 12/24');
    if (!(await ph.$('button.cell[aria-label="12月24日（木）・まだのToDo 1件"]'))) fail('month cell lacks ToDo count');
    // iPhone 幅で横にはみ出さない
    for (const tab of ['ホーム', 'マンスリー', 'ToDo']) {
      await ph.click('nav.nav button:has-text("' + tab + '")');
      const w = await ph.evaluate(() => document.documentElement.scrollWidth);
      if (w > 390) fail(tab + ' overflows at 390px: ' + w);
    }
    await ctxH.close();
  }
  // 昨日チェックし忘れたもの:翌日の朝もホームに出て、昨日の分としてチェック・今日に回す・閉じるができる(2026-12-21 月 9:00)
  {
    const ctxY = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const py = await ctxY.newPage();
    await py.clock.install({ time: new Date(2026, 11, 21, 9, 0, 0) });
    py.on('pageerror', e => errors.push('pageerrorY: ' + e.message));
    await py.route('**/gstatic.com/**', r => r.abort());
    await py.route('**/fonts.googleapis.com/**', r => r.abort());
    await py.route('**/fonts.gstatic.com/**', r => r.abort());
    await py.addInitScript(() => {
      localStorage.setItem('schedule-book-local', '1');
      if (localStorage.getItem('seededY')) return;
      localStorage.setItem('seededY', '1');
      localStorage.setItem('schedule-book-v1', JSON.stringify({ days: { '2026-12-20': { date: '2026-12-20', events: [], tasks: [
        { id: 'y1', kind: 'chore', title: '皿洗い', cat: 'house', min: 15, start: '21:00', end: '21:15', done: false, doneAt: null },
        { id: 'y2', kind: 'todo', title: '返信する', cat: 'other', start: null, end: null, done: false, doneAt: null },
        { id: 'y3', kind: 'todo', title: '済んだこと', cat: 'other', start: null, end: null, done: true, doneAt: new Date(2026, 11, 20, 12, 0).getTime() }
      ], actuals: [] } } }));
    });
    const store = () => py.evaluate(() => JSON.parse(localStorage.getItem('schedule-book-v1')));
    await py.goto(url);
    await py.waitForSelector('.yleft');
    const ytxt = await py.textContent('.yleft');
    if (!ytxt.includes('皿洗い') || !ytxt.includes('返信する') || ytxt.includes('済んだこと')) fail('yesterday leftovers ' + ytxt);
    await py.click('.yleft button[aria-label="皿洗いを完了にする"]');
    let y = (await store()).days['2026-12-20'];
    const dish = y.tasks.filter(t => t.id === 'y1')[0];
    if (!dish.done || !y.actuals.some(a => a.link === 't:y1' && a.start === '21:00' && a.end === '21:15')) fail('yesterday check ' + JSON.stringify(y));
    await py.waitForSelector('.yleft button[aria-label="皿洗いを未完了に戻す"]'); // チェックしたものも残って、戻せる
    await py.click('.yleft button[aria-label="返信するを今日に回す"]');
    let all = await store();
    if (all.days['2026-12-20'].tasks.some(t => t.title === '返信する')) fail('moved task stays yesterday');
    if (!all.days['2026-12-21'].tasks.some(t => t.title === '返信する' && !t.done)) fail('moved task not today');
    await py.click('.yleft button:text-is("閉じる")');
    if (await py.$('.yleft')) fail('leftovers not closed');
    await ctxY.close();
  }
  // 次の日のホームに、前の日の仕事のあと〜就寝の使い方。記録なしを押すと、その時間を入れた実績の入力が開く(2026-12-22 火 8:00)
  {
    const ctxE = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const pe = await ctxE.newPage();
    await pe.clock.install({ time: new Date(2026, 11, 22, 8, 0, 0) });
    pe.on('pageerror', e => errors.push('pageerrorE: ' + e.message));
    await pe.route('**/gstatic.com/**', r => r.abort());
    await pe.route('**/fonts.googleapis.com/**', r => r.abort());
    await pe.route('**/fonts.gstatic.com/**', r => r.abort());
    await pe.addInitScript(() => {
      localStorage.setItem('schedule-book-local', '1');
      if (localStorage.getItem('seededE')) return;
      localStorage.setItem('seededE', '1');
      localStorage.setItem('schedule-book-v1', JSON.stringify({ days: {
        '2026-12-21': { date: '2026-12-21', events: [], tasks: [], actuals: [
          { id: 'b', link: 'c:back', title: '通勤(帰り・車)', cat: 'commute', start: '18:00', end: '18:50', edited: true },
          { id: 'x', link: null, title: '夕飯', cat: 'life', start: '19:00', end: '19:40' }] },
        '2026-12-22': { date: '2026-12-22', events: [], tasks: [], actuals: [], sleeps: [{ id: 's', bed: new Date(2026, 11, 21, 23, 30).getTime(), wake: new Date(2026, 11, 22, 7, 0).getTime() }] }
      } }));
    });
    await pe.goto(url);
    const card = 'section[aria-label="昨日の夜の使い方(仕事のあと〜就寝)"]';
    await pe.waitForSelector(card);
    const txt = await pe.textContent(card);
    if (!txt.includes('18:50 → 23:30') || !txt.includes('生活 40分') || !txt.includes('記録なし 4時間')) fail('evening card ' + txt);
    await pe.click(card + ' summary');
    await pe.click(card + ' button[aria-label="19:40〜23:30に何をしたか入れる"]');
    if ((await pe.inputValue('#ac-start')) !== '19:40' || (await pe.inputValue('#ac-end')) !== '23:30') fail('gap not prefilled');
    await pe.fill('#ac-title', '勉強');
    await pe.fill('#ac-end', '21:00');
    await pe.click('button.btn:text-is("保存")');
    await pe.waitForFunction((c) => document.querySelector(c).textContent.includes('その他 1時間20分'), card);
    const a = await pe.evaluate(() => JSON.parse(localStorage.getItem('schedule-book-v1')).days['2026-12-21'].actuals.filter(x => x.title === '勉強')[0]);
    if (!a || a.start !== '19:40' || a.end !== '21:00' || a.planStart) fail('gap actual ' + JSON.stringify(a));
    await ctxE.close();
  }
  // 今日見るもの:日付のすぐ下に出て、押すとその予定の日付で開き、時刻が来ると変わって消える(2026-12-21 月 20:58)
  {
    const ctxW = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const pw = await ctxW.newPage();
    await pw.clock.install({ time: new Date(2026, 11, 21, 20, 58, 0) });
    pw.on('pageerror', e => errors.push('pageerrorW: ' + e.message));
    await pw.route('**/gstatic.com/**', r => r.abort());
    await pw.route('**/fonts.googleapis.com/**', r => r.abort());
    await pw.route('**/fonts.gstatic.com/**', r => r.abort());
    await pw.addInitScript(() => {
      localStorage.setItem('schedule-book-local', '1');
      if (localStorage.getItem('seededW')) return;
      localStorage.setItem('seededW', '1');
      const ev = (id, title, start, end, memo) => ({ id, title, cat: 'stream', allDay: false, start, end, memo, tags: [] });
      localStorage.setItem('schedule-book-v1', JSON.stringify({ days: {
        '2026-12-21': { date: '2026-12-21', tasks: [], actuals: [], events: [
          ev('w1', '歌番組', '19:00', '23:00', 'テレ朝 21時台 ○○'), ev('w2', '短い番組', '20:30', '21:00', '日テレ'),
          ev('w3', 'とても長い名前の年末特別番組スペシャル'.repeat(3), '22:00', '23:30', 'とても長いチャンネル名のテレビ局'.repeat(3))] },
        '2026-12-22': { date: '2026-12-22', tasks: [], actuals: [], events: [ev('w4', '深夜番組', '00:30', '01:00', '')] }
      }, koyanagi: [{ id: 'k1', name: '年末杯', status: 'maybe', slots: [{ id: 's1', type: 'main', date: '2026-12-21', start: '23:40', end: '23:50' }] }] }));
    });
    await pw.goto(url);
    const box = 'section[aria-label="今日見るもの"]';
    await pw.waitForSelector(box);
    const list = () => pw.$$eval(box + ' .watchrow', els => els.map(e => e.textContent.replace(/\s+/g, ' ').trim()));
    let w = await list();
    if (w.length !== 5) fail('watch rows ' + JSON.stringify(w));
    if (!w[0].includes('歌番組') || !w[0].includes('19:00から(テレ朝)') || !w[0].includes('21時台に ○○ 出演') || w[0].includes('放送中')) fail('watch singer row ' + w[0]);
    if (!w[1].includes('放送中・21:00まで(日テレ)')) fail('watch live row ' + w[1]);
    if (!w[3].includes('年末杯(本番)(出場しそう)')) fail('watch koyanagi row ' + w[3]);
    if (!w[4].includes('今夜 0:30から')) fail('watch late-night row ' + w[4]);
    const layout = async (label) => {
      const m = await pw.evaluate((b) => {
        const c = document.querySelector(b), r = c.getBoundingClientRect(), p = c.querySelectorAll('.watchrow')[2].querySelector('.place');
        return { page: document.documentElement.scrollWidth, over: [...c.querySelectorAll('*')].some(x => x.getBoundingClientRect().right > r.right + 0.5), top: r.top, bottom: r.bottom, first: document.querySelector('.app').children[1] === c, today: document.querySelector('section.today').getBoundingClientRect().top, placeH: p.getBoundingClientRect().height, cut: p.scrollWidth > p.clientWidth };
      }, box);
      if (m.page > 390 || m.over) fail(label + ' watch overflows ' + JSON.stringify(m));
      if (!m.first || m.top < 0 || m.bottom > 844 || m.bottom > m.today) fail(label + ' watch not at the top ' + JSON.stringify(m));
      if (m.placeH > 24 || !m.cut) fail(label + ' long channel is not one line with ellipsis ' + JSON.stringify(m));
    };
    await layout('weekday');
    await pw.click('.seg[aria-label="今日のホーム"] button:text-is("休日")');
    await pw.waitForSelector('section.today .h2:text-is("やること")');
    await layout('holiday');
    await pw.click('.seg[aria-label="今日のホーム"] button:text-is("平日")');
    // 翌日の予定は翌日の日付で開く
    await pw.click(box + ' .watchrow:has-text("深夜番組")');
    if ((await pw.inputValue('#ev-date')) !== '2026-12-22' || (await pw.inputValue('#ev-title')) !== '深夜番組') fail('late-night row opened a wrong event');
    await pw.click('button.btn:text-is("保存")');
    const days = await pw.evaluate(() => JSON.parse(localStorage.getItem('schedule-book-v1')).days);
    if (days['2026-12-22'].events.length !== 1 || days['2026-12-21'].events.length !== 3) fail('saving a late-night event moved it');
    // 小柳イベント帳の予定は、イベント帳が開く
    await pw.click(box + ' .watchrow:has-text("年末杯")');
    await pw.waitForSelector('[role=dialog] h2:text-is("イベントを編集")');
    await pw.click('[role=dialog] button:text-is("キャンセル")');
    // 21:00 を過ぎると、開いたままでも変わる
    await pw.clock.runFor(3 * 60 * 1000);
    w = await list();
    if (w.length !== 4 || !w[0].includes('放送中・21時台に ○○ 出演')) fail('watch rows after 21:00 ' + JSON.stringify(w));
    // 日付が変わったあとは、前の日の予定が終わって消え、1件もなければ欄ごと出ない
    await pw.clock.runFor(4 * 60 * 60 * 1000); // 翌 1:01
    if (await pw.$(box)) fail('empty watch card is shown');
    await ctxW.close();
  }
  await page.waitForTimeout(300);
  for (const e of errors) fail(e);
  if (!process.exitCode) console.log('OK');
} finally { await browser.close(); server.close(); }
