import { todayStr, uid, jpDate } from '../lib/date.js';
import { parseNote, normalizePaste, claudeRequest, dailyNotePath, appendJot, jotLines, recentDailyNotes } from '../lib/outline.js';
import * as NG from '../notes-github.js';
import { I, ART, Sheet } from '../ui/common.js';
const { html, useState, useEffect, useRef } = window.htmPreact;

var PILL = { unconfigured: '未設定', syncing: '同期中', synced: '同期済み', dirty: '未同期の変更あり', error: 'エラー' };

function md(at) { var d = new Date(at); return at ? (d.getMonth() + 1) + '/' + d.getDate() : ''; }

/* ---------- 編集の補助(textarea) ---------- */
function lineRange(text, a, b) {
  var s = text.lastIndexOf('\n', a - 1) + 1;
  var e = text.indexOf('\n', b); if (e < 0) e = text.length;
  return [s, e];
}
export function editKey(text, a, b, e) {
  // 戻り値: { text, a, b } か、何もしないとき null
  if (e.key === 'Tab') {
    var r = lineRange(text, a, b), lines = text.slice(r[0], r[1]).split('\n'), da = 0, db = 0;
    var out = lines.map(function (ln, i) {
      var d = 2, res = '  ' + ln;
      if (e.shiftKey) { var m = /^ {1,2}/.exec(ln); d = m ? -m[0].length : 0; res = m ? ln.slice(m[0].length) : ln; }
      if (i === 0) da = d;
      db += d;
      return res;
    });
    var na = Math.max(r[0], a + da), nb = Math.max(na, b + db);
    return { text: text.slice(0, r[0]) + out.join('\n') + text.slice(r[1]), a: na, b: nb };
  }
  if (e.key === 'Enter' && !e.shiftKey && a === b) {
    var rr = lineRange(text, a, a), line = text.slice(rr[0], rr[1]);
    var m2 = /^(\s*)- (\[[ xX]\] )?(.*)$/.exec(line);
    if (!m2) return null;
    if (a < rr[0] + (m2[1].length + 2 + (m2[2] ? m2[2].length : 0))) return null; // 行頭の記号の中では普通の改行
    if (m2[3] === '') { // 空の箇条書き + Enter → 箇条書きを外す
      return { text: text.slice(0, rr[0]) + text.slice(rr[1]), a: rr[0], b: rr[0] };
    }
    var ins = '\n' + m2[1] + '- ' + (m2[2] ? '[ ] ' : '');
    return { text: text.slice(0, a) + ins + text.slice(a), a: a + ins.length, b: a + ins.length };
  }
  return null;
}

function Editor(props) {
  var ref = useRef(null), tm = useRef(null);
  var f0 = NG.getFile(props.path);
  var t = useState(props.value);
  var ed = useRef({ base: f0 ? f0.sha : null, last: props.value }), dead = useRef(false);
  function save(v) {
    if (dead.current) return;
    if (NG.editorSave(props.path, v, ed.current)) { dead.current = true; clearTimeout(tm.current); props.onDiverged(); }
  }
  useEffect(function () { return function () { clearTimeout(tm.current); }; }, []);
  function change(v) { t[1](v); clearTimeout(tm.current); tm.current = setTimeout(function () { save(v); }, 400); }
  function onKey(e) {
    if (e.isComposing || e.keyCode === 229) return;
    var el = e.target, r = editKey(el.value, el.selectionStart, el.selectionEnd, e);
    if (!r) return;
    e.preventDefault(); el.value = r.text; el.setSelectionRange(r.a, r.b); change(r.text);
  }
  return html`<textarea ref=${ref} class="input" aria-label="ノートの本文" style="min-height:60vh;font-family:var(--font-num);font-size:15px;line-height:1.7;white-space:pre-wrap" value=${t[0]} onInput=${function (e) { change(e.target.value); }} onKeyDown=${onKey} onBlur=${function () { clearTimeout(tm.current); save(t[0]); }}></textarea>`;
}

/* ---------- 画面 ---------- */
export function Thinking(props) {
  var tick = useState(0);
  var cur = useState(props.openPath || null); // 開いているノートのパス
  var mode = useState('view');
  var q = useState('');
  var sheet = useState(null); // 'paste' | 'delete'
  var pasteText = useState('');
  var jot = useState(''); // 書きなぐり欄
  var seen = useRef(NG.conflictSeq());
  useEffect(function () {
    NG.init();
    var off = NG.subscribe(function () {
      tick[1](function (n) { return n + 1; });
      if (NG.conflictSeq() !== seen.current) { seen.current = NG.conflictSeq(); props.toast('競合コピーを作りました'); }
    });
    if (props.openPath && props.clearOpenPath) props.clearOpenPath();
    NG.sync();
    return off;
  }, []);
  var status = NG.status();
  function pillTap() { if (status === 'unconfigured') props.onGear(); else NG.sync(); }
  var pill = html`<button class=${'btn small sub'} style="border:1.5px solid var(--line)" aria-label=${'同期の状態: ' + PILL[status]} title=${NG.statusError()} onClick=${pillTap}>${PILL[status]}</button>`;

  function newNote(text) {
    var id = 'n-' + uid(), path = 'notes/' + id + '.md';
    NG.putNote(path, text); cur[1](path); mode[1](text === '# 無題\n- ' ? 'edit' : 'view');
  }
  /* 思いついたことをその日のノート(1日1枚・タイトルは日付)の下に足す */
  function writeJot() {
    var tx = jot[0]; if (!tx.trim()) return;
    var d = todayStr(), path = dailyNotePath(d);
    NG.putNote(path, appendJot(NG.getNote(path), tx, jpDate(d)));
    jot[1](''); props.toast('覚え書きに書きました');
  }
  function importPaste() {
    var text = pasteText[0].trim(); if (!text) return;
    var d = new Date();
    newNote(normalizePaste(text, '貼り付けたメモ ' + (d.getMonth() + 1) + '/' + d.getDate()));
    pasteText[1](''); sheet[1](null); props.toast('ノートを作りました');
  }

  var text = cur[0] ? NG.getNote(cur[0]) : null;
  if (cur[0] && text == null) { cur[1](null); }

  if (cur[0] && text != null) {
    var path = cur[0], note = parseNote(text), lines = text.split('\n');
    var sendTodo = function (tx) {
      props.store.setDay(todayStr(), function (d) { d.tasks.push({ id: uid(), kind: 'todo', title: tx, cat: 'other', start: null, end: null, done: false, doneAt: null, note: { path: path, text: tx } }); return d; });
      props.toast('今日のToDoに入れました');
    };
    var sendWish = function (tx) {
      props.store.setSettings(function (s) { s.wishes = (Array.isArray(s.wishes) ? s.wishes : []).concat([{ id: uid(), name: tx, min: 30, kind: 'other', phoneFree: false, note: { path: path, text: tx } }]); return s; });
      props.toast('「やりたいこと」に入れました');
    };
    var toggleLine = function (i) {
      var ls = text.split('\n');
      ls[i] = ls[i].replace(/\[( |x|X)\]/, function (m, c) { return c === ' ' ? '[x]' : '[ ]'; });
      NG.putNote(path, ls.join('\n'));
    };
    var copy = function () {
      var p = navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(claudeRequest(text)) : Promise.reject();
      p.then(function () { props.toast('Claude用の文面をコピーしました'); }, function () { props.toast('コピーできませんでした'); });
    };
    var body;
    if (mode[0] === 'edit') body = html`<${Editor} key=${path} path=${path} value=${text} onDiverged=${function () { mode[1]('view'); props.toast('他の端末の編集を取り込みました。直前の内容は競合コピーに残っています'); NG.sync(); }} />`;
    else {
      var todoAt = {}; note.todos.forEach(function (t) { todoAt[t.line] = t; });
      body = html`<div class="card" style="gap:6px">${lines.map(function (ln, i) {
        if (ln.indexOf('# ') === 0 && i === lines.findIndex(function (x) { return x.indexOf('# ') === 0; })) return null;
        var t = todoAt[i];
        if (t) return html`<div class="row" style=${'gap:8px;padding-left:' + (t.depth * 16) + 'px;flex-wrap:wrap'}>
          <button class=${'box' + (t.checked ? ' on' : '')} style="padding:0;flex:none" aria-label=${t.text + (t.checked ? 'を未完了に戻す' : 'を完了にする')} aria-pressed=${String(t.checked)} onClick=${function () { toggleLine(i); }}>${t.checked ? '✓' : ''}</button>
          <span style=${'flex:1 1 120px;font-size:14px;overflow-wrap:anywhere' + (t.checked ? ';text-decoration:line-through;color:var(--muted)' : '')}>${t.text}</span>
          <button class="btn small sub" onClick=${function () { sendTodo(t.text); }}>やることへ</button>
          <button class="btn small sub" onClick=${function () { sendWish(t.text); }}>やりたいことへ</button>
        </div>`;
        var m = /^(\s*)[-*] (.*)$/.exec(ln);
        if (m) return html`<div class="row" style=${'gap:8px;align-items:flex-start;padding-left:' + (Math.floor(m[1].replace(/\t/g, '  ').length / 2) * 16) + 'px'}><span class="muted" style="flex:none">•</span><span style="font-size:14px;line-height:1.6;overflow-wrap:anywhere">${m[2]}</span></div>`;
        if (!ln.trim()) return html`<div style="height:6px"></div>`;
        return html`<div style=${'font-size:14px;line-height:1.6;overflow-wrap:anywhere' + (/^#+ /.test(ln) ? ';font-weight:700' : '')}>${ln.replace(/^#+ /, '')}</div>`;
      })}</div>`;
    }
    return html`<div class="app">
      <div class="top"><div class="row" style="gap:4px;margin-left:-10px;min-width:0"><button class="iconbtn plain" aria-label="一覧に戻る" onClick=${function () { cur[1](null); mode[1]('view'); }}>${I.back}</button><h1 style="margin:0;font-size:18px;overflow-wrap:anywhere">${note.title || '無題'}</h1></div>${pill}</div>
      <div class="row" style="flex-wrap:wrap;gap:8px">
        <button class="btn small ghost" onClick=${function () { mode[1](mode[0] === 'edit' ? 'view' : 'edit'); }}>${mode[0] === 'edit' ? '完了' : '編集'}</button>
        <button class="btn small sub" onClick=${copy}>Claudeに渡す</button>
        <button class="btn small sub" onClick=${function () { sheet[1]('delete'); }}>削除</button>
      </div>
      ${body}
      ${sheet[0] === 'delete' && html`<${Sheet} title="削除" onClose=${function () { sheet[1](null); }}>
        <h2 class="h2" style="font-size:18px">このノートを削除しますか？</h2>
        <div class="btns"><button class="btn sub" onClick=${function () { sheet[1](null); }}>やめる</button><button class="btn danger" onClick=${function () { NG.deleteNote(path); sheet[1](null); cur[1](null); }}>削除する</button></div>
      </${Sheet}>`}
    </div>`;
  }

  var kw = q[0].trim().toLowerCase();
  var allNotes = NG.listNotes();
  var memos = recentDailyNotes(allNotes, 7); /* 開いたらすぐ見える覚え書き(最近7日分) */
  var notes = allNotes.filter(function (n) { return !/^notes\/d-\d{4}-\d{2}-\d{2}\.md$/.test(n.path) && (!kw || n.text.toLowerCase().indexOf(kw) !== -1); });
  return html`<div class="app">
    <div class="top"><h1 style="margin:0;font-size:22px">考えごと</h1>${pill}</div>
    <div class="card" style="gap:8px">
      <div class="stack" style="gap:2px"><label class="h2" for="nt-jot">おぼえがき</label><span class="muted" style="font-size:11px">思いついたことをそのまま。日付は自動で入ります</span></div>
      <textarea id="nt-jot" class="input" rows="3" style="resize:vertical" placeholder="なんでも書きなぐってOK" value=${jot[0]} onInput=${function (e) { jot[1](e.target.value); }} onKeyDown=${function (e) { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); writeJot(); } }}></textarea>
      <div class="row" style="gap:8px">
        <button class="btn small" style=${'flex:1' + (jot[0].trim() ? '' : ';opacity:.5')} onClick=${writeJot}>書く</button>
      </div>
      ${memos.length ? memos.map(function (m) {
        return html`<div class="stack" style="gap:4px;border-top:1px solid var(--line-2);padding-top:8px">
          <button class="between" style="border:none;background:none;padding:0;text-align:left" aria-label=${jpDate(m.date) + 'の覚え書きを開く'} onClick=${function () { cur[1](m.path); mode[1]('view'); }}>
            <span style="font-size:13px;font-weight:700">${m.date === todayStr() ? '今日 ' : ''}${jpDate(m.date)}</span><span class="muted" style="font-size:12px">開く ›</span></button>
          ${jotLines(m.text).map(function (l) { return html`<div class="row" style="gap:8px;align-items:flex-start"><span class="muted" style="flex:none">•</span><span style="font-size:14px;line-height:1.6;overflow-wrap:anywhere">${l}</span></div>`; })}
        </div>`;
      }) : html`<span class="muted" style="font-size:12px">書いた覚え書きは、ここに日付ごとに出ます。</span>`}
    </div>
    ${status === 'unconfigured' && html`<div class="card"><span style="font-size:13px;line-height:1.6">いまはこの端末だけに保存しています。PCとスマホで共有するには、設定の「考えごとノートの同期」を入れてください。</span><button class="btn small ghost" onClick=${props.onGear}>設定を開く</button></div>`}
    <div class="row" style="gap:8px"><button class="btn small" style="flex:1" onClick=${function () { newNote('# 無題\n- '); }}>＋ 新しいノート</button><button class="btn small sub" style="flex:1" onClick=${function () { sheet[1]('paste'); }}>貼り付けて取り込む</button></div>
    <span class="section-title" style="margin:0">ノート</span>
    <label class="sr" for="nt-q">ノートを探す</label><input id="nt-q" class="input" placeholder="ノートを探す" value=${q[0]} onInput=${function (e) { q[1](e.target.value); }} />
    <div class="stack">${notes.length ? notes.map(function (n) {
      return html`<button class="item" style="--c:var(--accent)" onClick=${function () { cur[1](n.path); mode[1]('view'); }}><span class="grow"><span class="title">${n.title}</span><span class="sub">${md(n.at)}</span></span></button>`;
    }) : html`<div class="card"><div class="empty">${ART.notebook}<span>${kw ? '見つかりませんでした。' : '考えごとを書きとめておけます。'}</span></div></div>`}</div>
    ${sheet[0] === 'paste' && html`<${Sheet} title="貼り付けて取り込む" onClose=${function () { sheet[1](null); }}>
      <h2 class="h2" style="font-size:18px">貼り付けて取り込む</h2>
      <label class="field" for="nt-paste">Claudeの返事やメモを貼ってください<textarea id="nt-paste" class="input" value=${pasteText[0]} onInput=${function (e) { pasteText[1](e.target.value); }}></textarea></label>
      <div class="btns"><button class="btn sub" onClick=${function () { sheet[1](null); }}>やめる</button><button class="btn" onClick=${importPaste}>取り込む</button></div>
    </${Sheet}>`}
  </div>`;
}
