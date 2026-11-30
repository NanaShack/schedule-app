/* 考えごとノートの同期の突き合わせ(通信なし・純粋関数)。study-notes の runSync の判断部分を .md 用に移したもの。
 *
 * reconcile(local, remote, now?) -> { files, conflicts }
 *   local[path]  = { text, sha, dirty, deleted }  sha が null なら一度も同期していない
 *   remote[path] = { sha, text }                  sha が local.sha と同じなら text は無くてよい(通信に頼らない)
 *   files        = local と同じ形。dirty は「push が必要」、deleted は「削除の push が必要」
 *   conflicts    = 新しくできた競合コピーのパス(notes/<id>-c<now>.md)
 * 判断:
 *   リモートだけにある                         → 追加 (dirty:false)
 *   手元が未編集で sha が違う                  → リモートを採用
 *   手元が編集済みでリモートの sha が手元と同じ → 手元のまま (dirty のまま push 対象)
 *   両方で編集 (dirty かつ sha が違う)         → リモートを採用 + 手元の内容を競合コピーに (dirty:true, sha:null)
 *   手元で削除済み・リモート未変更             → 削除のまま (push で削除)
 *   手元で削除済み・リモートが変わった         → リモートを採用して削除を取り消す
 *   同期済みなのにリモートから消えた           → 未編集なら消す。編集中なら新規扱い (sha:null)
 *   一度も同期していなくリモートにもない       → そのまま (dirty)。削除済みなら捨てる
 * 引数は書き換えない。now は競合コピーの名前に使う時刻 (省略で Date.now())。
 */

function copyText(text) {
  var lines = String(text || '').split('\n');
  for (var i = 0; i < lines.length; i++) {
    if (lines[i].indexOf('# ') === 0) {
      var t = lines[i].replace(/\s+$/, '');
      if (!/\(競合コピー\)$/.test(t)) t += '(競合コピー)';
      lines[i] = t;
      return lines.join('\n');
    }
  }
  return '# 無題(競合コピー)\n' + lines.join('\n');
}

function idOf(path) {
  var base = path.slice(path.lastIndexOf('/') + 1);
  return base.replace(/\.md$/, '');
}

export function reconcile(local, remote, now) {
  var ts = now == null ? Date.now() : now;
  var files = {};
  var conflicts = [];
  var path;
  for (path in local) if (Object.prototype.hasOwnProperty.call(local, path)) {
    var l = local[path];
    files[path] = { text: l.text, sha: l.sha == null ? null : l.sha, dirty: !!l.dirty, deleted: !!l.deleted };
  }
  for (path in remote) if (Object.prototype.hasOwnProperty.call(remote, path)) {
    var r = remote[path];
    var loc = local[path];
    if (!loc) { files[path] = { text: r.text, sha: r.sha, dirty: false, deleted: false }; continue; }
    if (loc.sha != null && loc.sha === r.sha) continue; // リモートは変わっていない
    if (loc.deleted) { files[path] = { text: r.text, sha: r.sha, dirty: false, deleted: false }; continue; }
    if (!loc.dirty) { files[path] = { text: r.text, sha: r.sha, dirty: false, deleted: false }; continue; }
    if (r.text !== undefined && r.text === loc.text) { files[path] = { text: r.text, sha: r.sha, dirty: false, deleted: false }; continue; } // 同じ編集
    // 両方で編集
    var base = 'notes/' + idOf(path) + '-c' + ts;
    var cp = base + '.md';
    for (var n = 2; local[cp] || remote[cp] || files[cp]; n++) cp = base + '-' + n + '.md';
    files[cp] = { text: copyText(loc.text), sha: null, dirty: true, deleted: false };
    conflicts.push(cp);
    files[path] = { text: r.text, sha: r.sha, dirty: false, deleted: false };
  }
  for (path in local) if (Object.prototype.hasOwnProperty.call(local, path) && !remote[path]) {
    var f = files[path];
    if (f.sha) { // 以前は同期済み → 他の端末で消された
      if (f.dirty && !f.deleted) f.sha = null; else delete files[path];
    } else if (f.deleted) delete files[path];
  }
  return { files: files, conflicts: conflicts };
}
