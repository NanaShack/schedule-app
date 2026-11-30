import { jpDate, uid } from '../lib/date.js';
import { ART, Sheet, CatChips } from '../ui/common.js';
const { html, useState } = window.htmPreact;

export function InboxSheet(props) {
  var settings = props.settings, item = props.item;
  var f = useState({ title: item ? item.title : '', cat: item ? item.cat : 'other', due: item && item.due ? item.due : '' });
  var v = f[0], set = function (k, val) { var n = Object.assign({}, v); n[k] = val; f[1](n); };
  var del = useState(false);
  var moveDate = useState(props.date);
  var q = v.title.trim();
  function save() {
    if (!q) return;
    props.store.setInbox(function (items) {
      if (item) items.forEach(function (i) { if (i.id === item.id) { i.title = q; i.cat = v.cat; i.due = v.due || null; } });
      else items.push({ id: uid(), title: q, cat: v.cat, due: v.due || null, done: false, doneAt: null, createdAt: Date.now() });
      return items;
    });
    props.toast(item ? '保存しました' : '「いつかやる」に追加しました'); props.onClose();
  }
  function moveToDay() {
    if (!q) return;
    var d0 = moveDate[0];
    props.store.setInbox(function (items) { return items.filter(function (i) { return i.id !== item.id; }); });
    props.store.setDay(d0, function (d) { d.tasks.push({ id: uid(), kind: 'todo', title: q, cat: v.cat, start: null, end: null, done: false, doneAt: null }); return d; });
    props.toast(jpDate(d0) + 'のToDoに入れました'); props.onClose();
  }
  function remove() { props.store.setInbox(function (items) { return items.filter(function (i) { return i.id !== item.id; }); }); props.toast('削除しました'); props.onClose(); }
  return html`<${Sheet} title="いつかやる" onClose=${props.onClose}>
    <div class="row" style="gap:10px">${ART.clip}<h2 class="h2" style="font-size:18px">${item ? 'いつかやる を編集' : 'いつかやる を追加'}</h2></div>
    <p class="muted" style="margin:0;font-size:12px">日付を決めずに入れておくToDoです。どの日のToDoを開いても表示されます。</p>
    <label class="field" for="ib-title">やること<input id="ib-title" class="input" value=${v.title} onInput=${function (e) { set('title', e.target.value); }} placeholder="例：年賀状を用意する" /></label>
    <div class="stack"><span class="label">カテゴリ</span><${CatChips} settings=${settings} value=${v.cat} onChange=${function (c) { set('cat', c); }} /></div>
    <div class="group"><div class="between"><label for="ib-due" style="font-size:14px">期限（あれば）</label><span class="row" style="gap:6px"><input id="ib-due" type="date" class="timein" value=${v.due} onChange=${function (e) { set('due', e.target.value); }} />${v.due && html`<button class="stepper" aria-label="期限を消す" onClick=${function () { set('due', ''); }}>×</button>`}</span></div></div>
    <div class="btns"><button class="btn sub" onClick=${props.onClose}>キャンセル</button><button class="btn" style=${q ? '' : 'opacity:.5'} onClick=${save}>保存</button></div>
    ${item && html`<div class="stack" style="border-top:1px solid var(--line-2);padding-top:12px">
      <span class="label">やる日が決まったら</span>
      <div class="row" style="flex-wrap:wrap"><label class="sr" for="ib-move">やる日</label><input id="ib-move" type="date" class="timein" value=${moveDate[0]} onChange=${function (e) { if (e.target.value) moveDate[1](e.target.value); }} />
        <button class="btn small" onClick=${moveToDay}>この日のToDoに入れる</button></div>
    </div>`}
    ${item && (del[0] ? html`<div class="btns"><button class="btn sub" onClick=${function () { del[1](false); }}>やめる</button><button class="btn danger" onClick=${remove}>本当に削除する</button></div>` : html`<button class="btn danger" onClick=${function () { del[1](true); }}>削除</button>`)}
  </${Sheet}>`;
}
