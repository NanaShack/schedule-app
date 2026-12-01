import { uid } from '../lib/date.js';
import { fillShopping } from '../lib/settings.js';
import { sortShopping } from '../lib/shopping.js';
const { html, useState } = window.htmPreact;

/* ---------- 買い物リスト ---------- */
export function Shopping(props) {
  var sh = fillShopping(props.store.state.shopping);
  var name = useState(''), memo = useState(''), editing = useState(null), urgentNew = useState(false);
  var open = sortShopping(sh.items.filter(function (x) { return !x.done; })); /* 急ぎを先に */
  var bought = sh.items.filter(function (x) { return x.done; }).sort(function (a, b) { return (b.doneAt || 0) - (a.doneAt || 0); });
  var names = sh.items.map(function (x) { return x.name; });
  var recent = sh.history.filter(function (n) { return names.indexOf(n) === -1; }).slice(0, 16);
  function upd(fn) { props.store.setShopping(fn); }
  function remember(st, n) { st.history = [n].concat(st.history.filter(function (h) { return h !== n; })).slice(0, 40); }
  function addItem(n, m, urgent) {
    n = (n || '').trim(); if (!n) return false;
    upd(function (st) { st.items.push({ id: uid(), name: n, memo: (m || '').trim(), urgent: !!urgent, done: false, doneAt: null, createdAt: Date.now() }); remember(st, n); return st; });
    return true;
  }
  function add() { if (addItem(name[0], memo[0], urgentNew[0])) { name[1](''); memo[1](''); urgentNew[1](false); var el = document.getElementById('shop-name'); if (el) el.focus(); } }
  function toggle(x) { var on = !x.done; upd(function (st) { st.items.forEach(function (i) { if (i.id === x.id) { i.done = on; i.doneAt = on ? Date.now() : null; } }); return st; }); }
  function toggleUrgent(x) { var on = !x.urgent; upd(function (st) { st.items.forEach(function (i) { if (i.id === x.id) i.urgent = on; }); return st; }); }
  function remove(x) { upd(function (st) { st.items = st.items.filter(function (i) { return i.id !== x.id; }); return st; }); }
  function clearBought() { var n = bought.length; upd(function (st) { st.items = st.items.filter(function (i) { return !i.done; }); return st; }); props.toast(n + '件を消しました'); }
  function saveEdit() {
    var e = editing[0], n = e.name.trim(); if (!n) return;
    upd(function (st) { st.items.forEach(function (i) { if (i.id === e.id) { i.name = n; i.memo = e.memo.trim(); } }); remember(st, n); return st; });
    editing[1](null);
  }
  function row(x) {
    if (editing[0] && editing[0].id === x.id) {
      var e = editing[0];
      return html`<div class="item" style="flex-direction:column;align-items:stretch;gap:8px">
        <label class="sr" for="shop-edit-name">品名</label>
        <input id="shop-edit-name" class="input" value=${e.name} onInput=${function (ev) { editing[1](Object.assign({}, e, { name: ev.target.value })); }} />
        <label class="sr" for="shop-edit-memo">メモ</label>
        <input id="shop-edit-memo" class="input" value=${e.memo} placeholder="数・お店など" onInput=${function (ev) { editing[1](Object.assign({}, e, { memo: ev.target.value })); }} onKeyDown=${function (ev) { if (ev.key === 'Enter' && !ev.isComposing) saveEdit(); }} />
        <div class="btns"><button class="btn sub" onClick=${function () { remove(x); editing[1](null); }}>削除</button><button class="btn sub" onClick=${function () { editing[1](null); }}>やめる</button><button class="btn" onClick=${saveEdit}>保存</button></div>
      </div>`;
    }
    return html`<div class=${'item' + (x.done ? ' done' : '')} style="--c:var(--accent)">
      <button class=${'box' + (x.done ? ' on' : '')} style="padding:0" aria-label=${x.name + (x.done ? 'をまだ買っていないに戻す' : 'を買った')} aria-pressed=${String(!!x.done)} onClick=${function () { toggle(x); }}>${x.done ? '✓' : ''}</button>
      <button class="grow" style="border:none;background:none;padding:0;text-align:left" onClick=${function () { editing[1]({ id: x.id, name: x.name, memo: x.memo || '' }); }}>
        <span class="title" style=${x.done ? 'text-decoration:line-through;color:var(--muted)' : ''}>${x.name}</span>${x.memo && html`<span class="sub">${x.memo}</span>`}
      </button>
      ${!x.done && html`<button class=${x.urgent ? 'chip-bad' : 'chip'} style=${'flex:none;border:' + (x.urgent ? 'none' : '1.5px solid var(--line)') + ';padding:3px 10px;font-weight:700'} aria-pressed=${String(!!x.urgent)} aria-label=${x.name + (x.urgent ? 'の急ぎを外す' : 'を急ぎにする')} onClick=${function () { toggleUrgent(x); }}>${x.urgent ? '急ぎ' : '急ぎ?'}</button>`}
      <button class="stepper" aria-label=${x.name + 'を削除'} style="color:var(--muted)" onClick=${function () { remove(x); }}>×</button>
    </div>`;
  }
  return html`
    <div class="card" style="gap:8px">
      <div class="row" style="gap:8px">
        <label class="sr" for="shop-name">買うもの</label>
        <input id="shop-name" class="input" style="flex-grow:1;min-width:0" value=${name[0]} placeholder="買うもの（例：牛乳）" onInput=${function (e) { name[1](e.target.value); }} onKeyDown=${function (e) { if (e.key === 'Enter' && !e.isComposing) add(); }} />
        <button class="btn small" style="padding:10px 14px;border-radius:10px;white-space:nowrap;flex:none" onClick=${add}>追加</button>
      </div>
      <label class="sr" for="shop-memo">メモ</label>
      <input id="shop-memo" class="input" value=${memo[0]} placeholder="メモ（数・お店など。なくてもOK）" onInput=${function (e) { memo[1](e.target.value); }} onKeyDown=${function (e) { if (e.key === 'Enter' && !e.isComposing) add(); }} />
      <label class="row" style="font-size:13px;color:var(--fg-2)"><input id="shop-urgent" type="checkbox" checked=${urgentNew[0]} onChange=${function (e) { urgentNew[1](e.target.checked); }} style="width:18px;height:18px;accent-color:var(--accent)" />急ぎ(ホームに「買い物があります」と出す)</label>
    </div>
    ${recent.length > 0 && html`<div class="stack" style="gap:6px"><span class="label">前に買ったもの（押すと追加）</span>
      <div class="chips">${recent.map(function (n) { return html`<button class="chip" onClick=${function () { addItem(n, ''); props.toast('「' + n + '」を追加しました'); }}>＋ ${n}</button>`; })}</div></div>`}
    <span class="section-title">買うもの${open.length ? '（' + open.length + '件）' : ''}</span>
    <div class="stack">${open.length ? open.map(row) : html`<div class="card"><div class="empty"><span>買うものはありません。上の欄から追加できます。</span></div></div>`}</div>
    ${bought.length > 0 && html`<div class="between"><span class="section-title" style="margin:0">買ったもの（${bought.length}件）</span>
      <button class="btn small ghost" style="padding:4px 12px" onClick=${clearBought}>まとめて消す</button></div>
      <div class="stack">${bought.map(row)}</div>`}
    <p class="muted" style="font-size:11px;margin:0">「急ぎ」の印をつけたものが残っていると、ホームに「買い物があります」と出ます。チェックすると「買ったもの」に移ります。品名を押すと名前やメモを直せます。一度入れたものは「前に買ったもの」から1回で追加できます。</p>`;
}
