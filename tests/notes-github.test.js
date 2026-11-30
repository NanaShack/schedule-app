import test from 'node:test';
import assert from 'node:assert/strict';

const store = {};
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
const NG = await import('../js/notes-github.js');

function fakeGithub() {
  let n = 0;
  const g = { blobs: {}, trees: { t0: { 'CLAUDE.md': 'g0' } }, commits: { c0: 't0' }, head: 'c0', failPatch: 0, patches: 0, hooks: {} };
  g.blobs.g0 = 'guide';
  const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');
  g.serverEdit = (path, text) => { const sha = 'b' + (++n); g.blobs[sha] = text; const t = Object.assign({}, g.trees[g.commits[g.head]], { [path]: sha }); const id = 't' + (++n); g.trees[id] = t; const c = 'c' + (++n); g.commits[c] = id; g.head = c; };
  globalThis.fetch = async (url, o = {}) => {
    const p = decodeURIComponent(url.replace(/^.*\/repos\/[^/]+\/[^/]+\//, '')), m = o.method || 'GET', body = o.body ? JSON.parse(o.body) : null;
    const r = (b, s = 200) => ({ ok: s < 400, status: s, json: async () => b });
    let mm;
    if (m === 'GET' && p === 'git/ref/heads/main') return r({ object: { sha: g.head } });
    if (m === 'GET' && (mm = /^git\/commits\/(.+)$/.exec(p))) return r({ tree: { sha: g.commits[mm[1]] } });
    if (m === 'GET' && (mm = /^git\/trees\/([^?]+)\?recursive=1$/.exec(p))) return r({ tree: Object.keys(g.trees[mm[1]]).map((k) => ({ path: k, type: 'blob', sha: g.trees[mm[1]][k] })) });
    if (m === 'GET' && (mm = /^git\/blobs\/(.+)$/.exec(p))) return r({ content: b64(g.blobs[mm[1]]) });
    if (m === 'POST' && p === 'git/trees') {
      if (g.hooks.tree) g.hooks.tree();
      const t = Object.assign({}, g.trees[body.base_tree]);
      body.tree.forEach((e) => { if (e.sha === null) delete t[e.path]; else { const sha = 'b' + (++n); g.blobs[sha] = e.content; t[e.path] = sha; } });
      const id = 't' + (++n); g.trees[id] = t; return r({ sha: id });
    }
    if (m === 'POST' && p === 'git/commits') { if (g.hooks.commit) g.hooks.commit(); const c = 'c' + (++n); g.commits[c] = body.tree; return r({ sha: c }); }
    if (m === 'PATCH') { g.patches++; if (g.failPatch > 0) { g.failPatch--; return r({ message: 'not ff' }, 422); } g.head = body.sha; return r({}); }
    return r({ message: 'unexpected ' + m + ' ' + p }, 500);
  };
  return g;
}
function reset() { for (const k of Object.keys(store)) delete store[k]; NG.saveCfg({ token: 'x' }); }
const P = 'notes/n-a.md';

test('edit during an in-flight sync stays dirty', async () => {
  reset(); const g = fakeGithub();
  NG.putNote(P, '# あ\n- 1');
  g.hooks.tree = () => NG.putNote(P, '# あ\n- 1\n- 2');
  const res = await NG.sync();
  assert.equal(res.ok, true);
  const f = NG.getFile(P);
  assert.equal(f.text, '# あ\n- 1\n- 2');
  assert.ok(f.sha, 'sha of the pushed version is kept');
  assert.equal(NG.pendingCount(), 1);
});

test('deleting a never-synced note during its first push does not resurrect it, and the delete is pushed next time', async () => {
  reset(); const g = fakeGithub();
  NG.putNote(P, '# あ\n- 1');
  g.hooks.commit = () => NG.deleteNote(P);
  assert.equal((await NG.sync()).ok, true);
  assert.equal(NG.getNote(P), null);
  assert.equal(NG.listNotes().length, 0);
  assert.equal(NG.pendingCount(), 1);
  g.hooks = {};
  assert.equal((await NG.sync()).ok, true);
  assert.equal(NG.pendingCount(), 0);
  assert.equal(g.trees[g.commits[g.head]][P], undefined);
});

test('saving from an editor based on an old sha after a remote update makes a conflict copy', async () => {
  reset(); const g = fakeGithub();
  NG.putNote(P, '# あ\n- 1');
  await NG.sync();
  const base = NG.getFile(P).sha;
  g.serverEdit(P, '# あ\n- 1\n- remote');
  await NG.sync(); // 他の端末の編集を取り込む
  assert.equal(NG.getFile(P).text, '# あ\n- 1\n- remote');
  NG.putNote(P, '# あ\n- 1\n- stale edit', base);
  const res = await NG.sync();
  assert.equal(res.conflicts.length, 1);
  assert.equal(NG.getFile(P).text, '# あ\n- 1\n- remote');
  assert.match(NG.getFile(res.conflicts[0]).text, /stale edit/);
  assert.equal(g.trees[g.commits[g.head]][res.conflicts[0]] !== undefined, true);
});

test('PATCH 422 is retried once', async () => {
  reset(); const g = fakeGithub();
  NG.putNote(P, '# あ\n- 1');
  g.failPatch = 1;
  assert.equal((await NG.sync()).ok, true);
  assert.equal(g.patches, 2);
  g.failPatch = 2; NG.putNote(P, '# あ\n- 3'); g.patches = 0;
  const res = await NG.sync();
  assert.equal(res.ok, false);
  assert.equal(g.patches, 2);
});

test('editor save after a remote pull is flagged once; later saves make no extra conflict copy', async () => {
  reset(); const g = fakeGithub();
  NG.putNote(P, '# あ\n- 1');
  await NG.sync();
  const ed = { base: NG.getFile(P).sha, last: '# あ\n- 1' };
  g.serverEdit(P, '# あ\n- 1\n- remote');
  await NG.sync();
  assert.equal(NG.editorSave(P, '# あ\n- 1\n- mine', ed), true); // 取り込み後の最初の保存は diverged
  const res = await NG.sync();
  assert.equal(res.conflicts.length, 1);
  // 画面は閉じて開き直す: 新しい ed でキャッシュの最新から始める
  const ed2 = { base: NG.getFile(P).sha, last: NG.getFile(P).text };
  assert.equal(NG.editorSave(P, NG.getFile(P).text + '\n- more', ed2), false);
  assert.equal(NG.editorSave(P, NG.getFile(P).text + '!', ed2), false);
  const res2 = await NG.sync();
  assert.equal(res2.ok, true);
  assert.equal(res2.conflicts.length, 0);
  assert.equal(NG.listNotes().filter((n) => n.path !== P).length, 1);
});

test('editorSave of unchanged text after a remote pull is skipped (no bogus conflict)', async () => {
  reset(); const g = fakeGithub();
  NG.putNote(P, '# あ\n- 1');
  await NG.sync();
  const ed = { base: NG.getFile(P).sha, last: '# あ\n- 1' };
  g.serverEdit(P, '# あ\n- 1\n- remote');
  await NG.sync();
  assert.equal(NG.editorSave(P, '# あ\n- 1', ed), false); // 未変更の本文(onBlur)
  const res = await NG.sync();
  assert.equal(res.conflicts.length, 0);
  assert.equal(NG.listNotes().filter((n) => n.path !== P).length, 0);
});
