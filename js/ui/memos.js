/* 物忘れ防止のメモ(ホーム)。日付・時刻なしで書ける。残したいものは上に固定、不要になったら完了で見えなくする */
import { uid } from '../lib/date.js';
import { fillMemos, visibleMemos, doneMemos } from '../lib/memos.js';
import { QuickAdd } from './tasks.js';
const { html, useState } = window.htmPreact;

function upd(store, id, fn) { store.setMemos(function (m) { m.items.forEach(function (x) { if (x.id === id) fn(x); }); return m; }); }

/* 固定したメモだけを、ホームの上のほうに目立つように */
export function PinnedMemos(props) {
  var list = visibleMemos(props.store.state.memos).filter(function (x) { return x.pinned; });
  if (!list.length) return null;
  return html`<div class="pinned" role="region" aria-label="忘れたくないこと">
    <span class="label" style="color:inherit">📌 忘れたくないこと</span>
    ${list.map(function (x) { return html`<span class="pin-text">${x.text}</span>`; })}
  </div>`;
}

export function MemoCard(props) {
  var store = props.store, m = fillMemos(store.state.memos);
  var list = visibleMemos(m), done = doneMemos(m);
  var edit = useState(null), showDone = useState(false);
  function add(t) { store.setMemos(function (mm) { mm.items.push({ id: 'm-' + uid(), text: t, pinned: false, done: false, createdAt: Date.now(), doneAt: null }); return mm; }); }
  function saveEdit() {
    var e = edit[0], t = e.text.trim();
    if (t) upd(store, e.id, function (x) { x.text = t; });
    edit[1](null);
  }
  function row(x) {
    if (edit[0] && edit[0].id === x.id) {
      return html`<div class="memo editing">
        <label class="sr" for="memo-edit">メモ</label>
        <textarea id="memo-edit" class="input" style="min-height:64px" value=${edit[0].text} onInput=${function (e) { edit[1]({ id: x.id, text: e.target.value }); }}></textarea>
        <div class="btns"><button class="btn sub" onClick=${function () { store.setMemos(function (mm) { mm.items = mm.items.filter(function (i) { return i.id !== x.id; }); return mm; }); edit[1](null); props.toast('メモを消しました'); }}>消す</button><button class="btn" onClick=${saveEdit}>保存</button></div>
      </div>`;
    }
    return html`<div class=${'memo' + (x.pinned ? ' on' : '') + (x.done ? ' done' : '')}>
      <button class="plainbtn grow" aria-label=${'メモ「' + x.text + '」を編集'} onClick=${function () { edit[1]({ id: x.id, text: x.text }); }}><span class="memo-text">${x.text}</span></button>
      ${x.done ? html`<button class="btn small sub" onClick=${function () { upd(store, x.id, function (i) { i.done = false; i.doneAt = null; }); }}>戻す</button>`
        : html`<button class=${'pinbtn' + (x.pinned ? ' on' : '')} aria-pressed=${String(!!x.pinned)} aria-label=${x.pinned ? '固定を外す' : '上に固定する'} onClick=${function () { upd(store, x.id, function (i) { i.pinned = !i.pinned; i.pinnedAt = i.pinned ? Date.now() : null; }); }}>📌</button>
        <button class="pinbtn" aria-label=${'「' + x.text + '」を完了にする'} onClick=${function () { upd(store, x.id, function (i) { i.done = true; i.doneAt = Date.now(); }); props.toast('メモを完了にしました', { label: '元に戻す', run: function () { upd(store, x.id, function (i) { i.done = false; i.doneAt = null; }); } }); }}>✓</button>`}
    </div>`;
  }
  return html`<div class="card">
    <div class="between"><span class="h2">メモ</span><span class="muted" style="font-size:12px">${list.length ? list.length + '件' : ''}</span></div>
    <${QuickAdd} id="memo-new" label="メモ" placeholder="忘れたくないことを書く" onAdd=${add} />
    ${list.length ? html`<div class="stack" style="gap:6px">${list.map(row)}</div>` : html`<span class="muted" style="font-size:12px">📌を押すと、ホームの上に固定されます。✓で完了にすると見えなくなります。</span>`}
    ${done.length > 0 && html`<button class="linkbtn" aria-expanded=${String(showDone[0])} onClick=${function () { showDone[1](!showDone[0]); }}>${showDone[0] ? '完了したメモを隠す' : '完了したメモ(' + done.length + '件)'}</button>
      ${showDone[0] && html`<div class="stack" style="gap:6px">${done.map(row)}</div>`}`}
  </div>`;
}
