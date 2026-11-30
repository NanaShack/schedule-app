/* 考えごとノートの保存と GitHub 同期(通信を含むので js/lib には置かない)。
 * トークンはこの端末の localStorage(thinking-notes.cfg)にだけ置く。Firestore・設定・書き出しファイルには入れない。 */
import { reconcile } from './lib/notesync.js';
import { parseNote } from './lib/outline.js';

var CFG_KEY = 'thinking-notes.cfg', CACHE_KEY = 'thinking-notes.v1';
export var DEFAULT_CFG = { owner: 'NanaShack', repo: 'thinking-notes-data', branch: 'main', token: '' };

/* リポジトリに CLAUDE.md が無いときに作る内容(ここが唯一の元) */
export var DATA_GUIDE = [
  '# 考えごとノートのデータ',
  '',
  'このリポジトリは、スケジュール帳アプリの「考えごと」タブのノートを置く場所です。',
  '',
  '1. ノートは `notes/n-<英数字>.md` に置きます(1ノート=1ファイル)。新しいノートは同じ形の名前で作ってください。アプリの書きなぐりメモは1日1枚の `notes/d-YYYY-MM-DD.md`(タイトルは日付)で、思いついたことが箇条書きで足されていきます。',
  '2. 1行目は必ず `# タイトル` にします。',
  '3. 考えは箇条書き(`- `)で書き、入れ子はスペース2つで下げます。',
  '4. 次にやることは `- [ ] ` で始まる行にします(終わったものは `- [x] `)。アプリの「やることへ」で ToDo に送れます。',
  '5. 既存のノートは、書き換えるより書き足すことを優先してください。迷っている枝も消さずに残します。',
  '6. 編集したら `main` に push してください。アプリが次の同期で取り込みます。',
  ''
].join('\n');

function lsGet(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 保存できない環境 */ } }

export function loadCfg() { return Object.assign({}, DEFAULT_CFG, lsGet(CFG_KEY) || {}); }
export function saveCfg(cfg) { lsSet(CFG_KEY, Object.assign({}, DEFAULT_CFG, cfg)); notify(); }
export function clearCfg() { try { localStorage.removeItem(CFG_KEY); } catch (e) { /* なし */ } st.error = ''; notify(); }
export function isConfigured() { return !!loadCfg().token; }

export function loadCache() {
  var c = lsGet(CACHE_KEY);
  return c && c.files && typeof c.files === 'object' ? c : { files: {} };
}
export function saveCache(c) { lsSet(CACHE_KEY, c); }

/* ---------- 画面向けの操作 ---------- */
var listeners = [];
export function subscribe(fn) { listeners.push(fn); return function () { listeners = listeners.filter(function (f) { return f !== fn; }); }; }
function notify() { listeners.slice().forEach(function (f) { try { f(); } catch (e) { /* なし */ } }); }

var st = { running: false, again: false, error: '', last: 0, ok: false, conflictSeq: 0 };
export function conflictSeq() { return st.conflictSeq; }
export function pendingCount() {
  var f = loadCache().files, n = 0;
  for (var p in f) if (f[p].dirty || f[p].deleted) n++;
  return n;
}
export function status() {
  if (!isConfigured()) return 'unconfigured';
  if (st.running) return 'syncing';
  if (st.error) return 'error';
  if (pendingCount()) return 'dirty';
  return 'synced';
}
export function statusError() { return st.error; }

export function listNotes() {
  var f = loadCache().files, out = [];
  for (var p in f) if (!f[p].deleted && /^notes\/[^/]+\.md$/.test(p)) out.push({ path: p, text: f[p].text || '', title: parseNote(f[p].text).title || '無題', at: f[p].at || 0 });
  out.sort(function (a, b) { return b.at - a.at; });
  return out;
}
export function getNote(path) { var f = loadCache().files[path]; return f && !f.deleted ? f.text : null; }
export function getFile(path) { var f = loadCache().files[path]; return f && !f.deleted ? { text: f.text, sha: f.sha == null ? null : f.sha } : null; }
/* baseSha を渡すと「その sha の内容をもとに編集した」という意味になる。
 * 手元の sha が先に進んでいた(同期で他の端末の編集を取り込んだ)ときは baseSha のまま保存し、次の同期で競合コピーにする */
export function putNote(path, text, baseSha) {
  var c = loadCache(), f = c.files[path];
  if (f && f.text === text && !f.deleted) return;
  var sha = f ? f.sha : null;
  if (baseSha !== undefined && f && !f.deleted && f.sha !== baseSha) sha = baseSha;
  c.files[path] = { text: text, sha: sha, dirty: true, deleted: false, at: Date.now(), v: ((f && f.v) || 0) + 1 };
  saveCache(c); notify(); scheduleSync();
}
/* 編集画面の保存。ed = { base, last }(開いたときの sha と、最後に保存した本文)。
 * 他の端末の編集を取り込んでいたら(sha が進み、本文も自分の保存と違う)、古い base のまま保存して diverged:true を返す。
 * 呼び出し側は同期して競合コピーを作らせ、編集画面を閉じる(base を進めて上書きすることはしない) */
export function editorSave(path, text, ed) {
  var f = getFile(path), diverged = false;
  if (text === ed.last) return false; // 触っていない編集画面を閉じただけ。古い本文を保存して競合コピーを作らない
  if (f && f.sha !== ed.base) {
    if (f.text === ed.last) ed.base = f.sha; // 自分の保存が push されただけ
    else diverged = true;
  }
  putNote(path, text, ed.base); ed.last = text;
  return diverged;
}
export function deleteNote(path) {
  var c = loadCache(), f = c.files[path]; if (!f) return;
  if (!f.sha) delete c.files[path]; else { f.deleted = true; f.dirty = false; f.v = (f.v || 0) + 1; }
  saveCache(c); notify(); scheduleSync();
}

var timer = null;
export function scheduleSync() {
  if (!isConfigured()) return;
  clearTimeout(timer);
  timer = setTimeout(function () { sync(); }, 3000);
}
var inited = false;
export function init() {
  if (inited) return; inited = true;
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden' && isConfigured() && pendingCount()) { clearTimeout(timer); sync(); }
  });
}

/* ---------- GitHub API ---------- */
function b64ToUtf8(b64) { return new TextDecoder().decode(Uint8Array.from(atob(String(b64).replace(/\s/g, '')), function (c) { return c.charCodeAt(0); })); }
function utf8ToB64(s) { var bytes = new TextEncoder().encode(s), bin = ''; for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]); return btoa(bin); }

function gh(cfg, path, opts) {
  opts = opts || {};
  return fetch('https://api.github.com/repos/' + encodeURIComponent(cfg.owner) + '/' + encodeURIComponent(cfg.repo) + '/' + path, {
    method: opts.method || 'GET', cache: 'no-store',
    headers: Object.assign({ Authorization: 'Bearer ' + cfg.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }, opts.body ? { 'Content-Type': 'application/json' } : {}),
    body: opts.body ? JSON.stringify(opts.body) : undefined
  }).then(function (res) {
    if (!res.ok) {
      return res.json().catch(function () { return {}; }).then(function (j) {
        var e = new Error('GitHub ' + res.status + ': ' + (j.message || '')); e.status = res.status; throw e;
      });
    }
    return res.status === 204 ? null : res.json();
  });
}

function ensureRef(cfg) {
  var refPath = 'git/ref/heads/' + encodeURIComponent(cfg.branch);
  return gh(cfg, refPath).catch(function (e) {
    if (e.status !== 404 && e.status !== 409) throw e;
    // 空のリポジトリ → CLAUDE.md を Contents API で作って、ブランチを初期化する
    return gh(cfg, 'contents/CLAUDE.md', { method: 'PUT', body: { message: '考えごとノート: 初期化', content: utf8ToB64(DATA_GUIDE), branch: cfg.branch } })
      .then(function () { return gh(cfg, refPath); });
  });
}

function mapLimit(items, fn) { return Promise.all(items.map(fn)); }

function run(cfg) {
  var headSha, baseTree, hasGuide = false, remote = {}, remoteShas = {};
  var cache0 = loadCache();
  return ensureRef(cfg).then(function (ref) {
    headSha = ref.object.sha;
    return gh(cfg, 'git/commits/' + headSha);
  }).then(function (commit) {
    baseTree = commit.tree.sha;
    return gh(cfg, 'git/trees/' + baseTree + '?recursive=1');
  }).then(function (tree) {
    (tree.tree || []).forEach(function (t) {
      if (t.type !== 'blob') return;
      if (t.path === 'CLAUDE.md') hasGuide = true;
      if (/^notes\/[^/]+\.md$/.test(t.path)) remoteShas[t.path] = t.sha;
    });
    var need = Object.keys(remoteShas).filter(function (p) { var l = cache0.files[p]; return !l || l.sha !== remoteShas[p]; });
    return mapLimit(need, function (p) {
      return gh(cfg, 'git/blobs/' + remoteShas[p]).then(function (b) { remote[p] = { sha: remoteShas[p], text: b64ToUtf8(b.content) }; });
    });
  }).then(function () {
    Object.keys(remoteShas).forEach(function (p) { if (!remote[p]) remote[p] = { sha: remoteShas[p] }; });
    var local = {};
    Object.keys(cache0.files).forEach(function (p) { if (/^notes\/[^/]+\.md$/.test(p)) local[p] = cache0.files[p]; });
    var r = reconcile(local, remote);
    var changes = Object.keys(r.files).filter(function (p) { var f = r.files[p]; return f.dirty || (f.deleted && remoteShas[p]); });
    // reconcile が消したが push 済みの deleted も、リモートに無ければ何もしなくてよい
    var pushed = {};
    var finish = function (shaMap) {
      var c = loadCache(), out = { files: {} }, p;
      for (p in c.files) if (!/^notes\/[^/]+\.md$/.test(p)) out.files[p] = c.files[p];
      Object.keys(r.files).forEach(function (path) {
        var f = r.files[path], cur = c.files[path], old = cache0.files[path];
        if (old && !cur) { // 同期中に手元で削除された(一度も同期していなかったノート)
          if (pushed[path] && shaMap && !f.deleted && shaMap[path]) out.files[path] = { text: f.text, sha: shaMap[path], dirty: false, deleted: true, at: old.at || 0, v: (old.v || 0) + 1 }; // push で作られたので、次の同期で削除する
          return;
        }
        var edited = cur && old && cur.v !== old.v; // 同期中に手元で編集された
        var sha = pushed[path] && shaMap ? (shaMap[path] || f.sha) : f.sha;
        if (f.deleted && pushed[path]) { if (edited) out.files[path] = Object.assign({}, cur, { sha: null }); return; }
        if (edited) { out.files[path] = Object.assign({}, cur, { sha: pushed[path] ? sha : cur.sha }); return; }
        if (!old && cur) { out.files[path] = cur; return; }
        var dirty = pushed[path] ? false : f.dirty;
        var at = old && old.text === f.text && old.at ? old.at : (f.dirty ? Date.now() : (cur && cur.at) || Date.now());
        out.files[path] = { text: f.text, sha: sha, dirty: dirty, deleted: f.deleted, at: at, v: (cur && cur.v) || (old && old.v) || 0 };
      });
      // 同期中に新しくできたノートは残す
      for (p in c.files) if (/^notes\/[^/]+\.md$/.test(p) && !r.files[p]) {
        var cu = c.files[p], ol = cache0.files[p];
        if (!ol) out.files[p] = cu;
        else if (cu.v !== ol.v && !cu.deleted) out.files[p] = Object.assign({}, cu, { sha: null, dirty: true }); // 他の端末で消されたが、同期中に編集した → 新規として残す
      }
      saveCache(out);
      return { ok: true, conflicts: r.conflicts, updated: changes.length };
    };
    if (!changes.length && hasGuide) return finish(null);
    var entries = changes.map(function (p) {
      pushed[p] = true;
      return r.files[p].deleted ? { path: p, mode: '100644', type: 'blob', sha: null } : { path: p, mode: '100644', type: 'blob', content: r.files[p].text };
    });
    if (!hasGuide) entries.push({ path: 'CLAUDE.md', mode: '100644', type: 'blob', content: DATA_GUIDE });
    var newTreeSha;
    return gh(cfg, 'git/trees', { method: 'POST', body: { base_tree: baseTree, tree: entries } }).then(function (t) {
      newTreeSha = t.sha;
      return gh(cfg, 'git/commits', { method: 'POST', body: { message: '考えごとノート: ' + changes.length + '件を更新', tree: newTreeSha, parents: [headSha] } });
    }).then(function (cm) {
      return gh(cfg, 'git/refs/heads/' + encodeURIComponent(cfg.branch), { method: 'PATCH', body: { sha: cm.sha } }).catch(function (e) {
        if (e.status === 422) { var x = new Error('retry'); x.retry = true; throw x; }
        throw e;
      });
    }).then(function () {
      return gh(cfg, 'git/trees/' + newTreeSha + '?recursive=1');
    }).then(function (after) {
      var m = {};
      (after.tree || []).forEach(function (t) { if (t.type === 'blob') m[t.path] = t.sha; });
      return finish(m);
    });
  });
}

function errText(e) {
  return e.status === 401 ? 'トークンが無効です' : e.status === 404 ? 'リポジトリが見つかりません(名前・権限を確認)' : e.status === 403 ? '権限が足りません(Contents の読み書き権限が必要)' : (e.message || '同期できませんでした');
}

export function sync() {
  var cfg = loadCfg();
  if (!cfg.token) return Promise.resolve({ ok: false, conflicts: [], unconfigured: true });
  if (st.running) { st.again = true; return Promise.resolve({ ok: false, conflicts: [], busy: true }); }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) { st.error = 'オフラインです'; notify(); return Promise.resolve({ ok: false, conflicts: [], error: st.error }); }
  st.running = true; st.error = ''; notify();
  return run(cfg).catch(function (e) { if (e.retry) return run(cfg); throw e; }).then(function (r) {
    st.running = false; st.last = Date.now(); if (r.conflicts && r.conflicts.length) st.conflictSeq++; notify(); return r;
  }, function (e) {
    st.running = false; st.error = e.retry ? '他の端末の更新と重なりました。もう一度お試しください' : errText(e); notify();
    return { ok: false, conflicts: [], error: st.error };
  }).then(function (r) {
    if (st.again) { st.again = false; setTimeout(function () { sync(); }, 0); }
    return r;
  });
}
