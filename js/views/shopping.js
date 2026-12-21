import { uid } from '../lib/date.js';
import { fillShopping } from '../lib/settings.js';
import { sortShopping, fillStaples, addStaple, toggleBought, passShopFilter, stapleIdsInList } from '../lib/shopping.js';
import { QuickAdd } from '../ui/tasks.js';
const { html, useState } = window.htmPreact;

/* 最後に選んだカテゴリ(この端末に覚える) */
var CAT_KEY = 'schedule-book-shopcat';
function readCat() { try { return localStorage.getItem(CAT_KEY) || 'all'; } catch (e) { return 'all'; } }
function writeCat(v) { try { localStorage.setItem(CAT_KEY, v); } catch (e) { /* なし */ } }

function remember(st, n) { st.history = [n].concat(st.history.filter(function (h) { return h !== n; })).slice(0, 40); }
function addOneOff(store, n, opt) {
  n = (n || '').trim(); if (!n) return false;
  opt = opt || {};
  store.setShopping(function (st) { st.items.push({ id: uid(), name: n, memo: (opt.memo || '').trim(), urgent: !!opt.urgent, done: false, doneAt: null, createdAt: Date.now(), cat: opt.cat || null }); remember(st, n); return st; });
  return true;
}
function pushStaple(store, staple) { store.setShopping(function (st) { return addStaple(st, staple, uid(), Date.now()); }); }
function catLabel(cats, id) { var c = cats.filter(function (x) { return x.id === id; })[0]; return c ? c.name : ''; }

/* 大きめの1行(スーパーで見ながらチェックする) */
function BigRow(props) {
  var x = props.x;
  return html`<div class=${'item shopbig' + (x.done ? ' done' : '')} style="--c:var(--accent)">
    <button class=${'box xl' + (x.done ? ' on' : '')} style="padding:0" aria-label=${x.name + (x.done ? 'をまだ買っていないに戻す' : 'を買った')} aria-pressed=${String(!!x.done)} onClick=${function () { props.onToggle(x); }}>${x.done ? '✓' : ''}</button>
    <button class="grow plainbtn" onClick=${function () { props.onEdit && props.onEdit(x); }}>
      <span class="title">${x.name}</span>${(x.memo || props.catName) && html`<span class="sub">${[props.catName, x.memo].filter(Boolean).join('・')}</span>`}
    </button>
    ${props.extra}
  </div>`;
}

/* ホーム(休日)用:買うものの一覧・さっと追加・いつものから1回で入れる */
export function ShopQuick(props) {
  var s = props.store.state, sh = fillShopping(s.shopping), stp = fillStaples(s.staples);
  var open = sortShopping(sh.items.filter(function (x) { return !x.done; }));
  var inList = stapleIdsInList(sh);
  var rest = stp.items.filter(function (x) { return inList.indexOf(x.id) === -1; });
  var showStaples = useState(false);
  function toggle(x) { props.store.setShopping(function (st) { return toggleBought(st, x.id, Date.now()); }); if (!x.done) props.toast('「' + x.name + '」を買いました'); }
  return html`<div class="card">
    <div class="between"><span class="h2">買うもの${open.length ? html`<span class="muted" style="font-size:12px;font-weight:500;margin-left:6px">${open.length}件</span>` : ''}</span>
      <button class="btn small ghost" style="padding:4px 12px" onClick=${props.onOpen}>買い物リスト ›</button></div>
    ${open.length ? html`<div class="stack" style="gap:6px">${open.map(function (x) { return html`<${BigRow} x=${x} catName=${catLabel(stp.cats, x.cat)} onToggle=${toggle} />`; })}</div>`
      : html`<span class="muted" style="font-size:12px">買うものはありません。</span>`}
    <${QuickAdd} id="home-shop" label="買うもの" placeholder="買うものを入れる(例:電池)" onAdd=${function (t) { addOneOff(props.store, t); props.toast('「' + t + '」を入れました'); }} />
    ${rest.length > 0 && html`<button class="linkbtn" aria-expanded=${String(showStaples[0])} onClick=${function () { showStaples[1](!showStaples[0]); }}>${showStaples[0] ? 'いつものを閉じる' : 'いつものから入れる(' + rest.length + '件)'}</button>
      ${showStaples[0] && html`<div class="chips">${rest.map(function (x) { return html`<button class="chip" onClick=${function () { pushStaple(props.store, x); props.toast('「' + x.name + '」を入れました'); }}>＋ ${x.name}</button>`; })}</div>`}`}
  </div>`;
}

/* ---------- 買い物リスト ---------- */
export function Shopping(props) {
  var store = props.store, s = store.state;
  var sh = fillShopping(s.shopping), stp = fillStaples(s.staples);
  var catS = useState(readCat()), cat = catS[0];
  if (cat !== 'all' && cat !== 'single' && !stp.cats.some(function (c) { return c.id === cat; })) cat = 'all';
  function pick(v) { catS[1](v); writeCat(v); }
  var memo = useState(''), editing = useState(null), urgentNew = useState(false), manage = useState(false), nameS = useState('');
  var openAll = sortShopping(sh.items.filter(function (x) { return !x.done; })); /* 急ぎを先に */
  var open = openAll.filter(function (x) { return passShopFilter(x, cat); });
  var bought = sh.items.filter(function (x) { return x.done; }).sort(function (a, b) { return (b.doneAt || 0) - (a.doneAt || 0); });
  var names = sh.items.map(function (x) { return x.name; });
  var stapleNames = stp.items.map(function (x) { return x.name; });
  var recent = sh.history.filter(function (n) { return names.indexOf(n) === -1 && stapleNames.indexOf(n) === -1; }).slice(0, 16);
  var inList = stapleIdsInList(sh);
  var stapleView = stp.items.filter(function (x) { return cat === 'all' || x.cat === cat; });
  function upd(fn) { store.setShopping(fn); }
  function add() {
    var n = nameS[0];
    if (addOneOff(store, n, { memo: memo[0], urgent: urgentNew[0], cat: cat !== 'all' && cat !== 'single' ? cat : null })) {
      nameS[1](''); memo[1](''); urgentNew[1](false); var el = document.getElementById('shop-name'); if (el) el.focus();
    }
  }
  function toggle(x) { upd(function (st) { return toggleBought(st, x.id, Date.now()); }); }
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
    return html`<${BigRow} x=${x} catName=${cat === 'all' ? catLabel(stp.cats, x.cat) : ''} onToggle=${toggle} onEdit=${function () { editing[1]({ id: x.id, name: x.name, memo: x.memo || '' }); }}
      extra=${html`${!x.done && html`<button class=${x.urgent ? 'chip-bad' : 'chip'} style=${'flex:none;border:' + (x.urgent ? 'none' : '1.5px solid var(--line)') + ';padding:3px 10px;font-weight:700'} aria-pressed=${String(!!x.urgent)} aria-label=${x.name + (x.urgent ? 'の急ぎを外す' : 'を急ぎにする')} onClick=${function () { toggleUrgent(x); }}>${x.urgent ? '急ぎ' : '急ぎ?'}</button>`}
      <button class="stepper" aria-label=${x.name + 'を削除'} style="color:var(--muted)" onClick=${function () { remove(x); }}>×</button>`} />`;
  }
  var filters = [['all', 'すべて']].concat(stp.cats.map(function (c) { return [c.id, c.name]; })).concat([['single', '単発']]);
  function countOf(f) { return openAll.filter(function (x) { return passShopFilter(x, f); }).length; }
  return html`
    <div class="shopcats" role="group" aria-label="カテゴリ">${filters.map(function (f) {
      var n = countOf(f[0]);
      return html`<button aria-pressed=${String(cat === f[0])} onClick=${function () { pick(f[0]); }}>${f[1]}${n > 0 && html`<span class="n">${n}</span>`}</button>`;
    })}</div>
    <span class="section-title">買うもの${open.length ? '(' + open.length + '件)' : ''}</span>
    <div class="stack" style="gap:6px">${open.length ? open.map(row) : html`<div class="card"><div class="empty"><span>${cat === 'all' ? '買うものはありません。' : 'このカテゴリの買うものはありません。'}</span></div></div>`}</div>
    ${cat !== 'single' && html`<div class="card" style="gap:8px">
      <div class="between"><span class="h2" style="font-size:14px">いつもの(なくなったら買う)</span>
        <button class="btn small ghost" style="padding:4px 12px" aria-expanded=${String(manage[0])} onClick=${function () { manage[1](!manage[0]); }}>${manage[0] ? '編集を終わる' : '編集'}</button></div>
      ${manage[0] ? html`<${StapleEditor} store=${store} stp=${stp} cat=${cat} toast=${props.toast} />`
        : stapleView.length ? html`<div class="chips">${stapleView.map(function (x) {
          var on = inList.indexOf(x.id) !== -1;
          return html`<button class="chip big" aria-pressed=${String(on)} disabled=${on} onClick=${function () { pushStaple(store, x); props.toast('「' + x.name + '」を買うものに入れました'); }}>${on ? '✓ ' : '＋ '}${x.name}</button>`;
        })}</div><span class="muted" style="font-size:11px">押すと「買うもの」に入ります。買ってチェックすると買うものから消え、ここには残ります。</span>`
        : html`<span class="muted" style="font-size:12px">牛乳・洗剤など、なくなったら買うものを「編集」から登録できます。</span>`}
    </div>`}
    <div class="card" style="gap:8px">
      <span class="h2" style="font-size:14px">単発の買いものを追加</span>
      <div class="row" style="gap:8px">
        <label class="sr" for="shop-name">買うもの</label>
        <input id="shop-name" class="input" style="flex-grow:1;min-width:0" value=${nameS[0]} placeholder="買うもの(例:ペンライト)" onInput=${function (e) { nameS[1](e.target.value); }} onKeyDown=${function (e) { if (e.key === 'Enter' && !e.isComposing) add(); }} />
        <button class="btn small" style="padding:10px 14px;border-radius:10px;white-space:nowrap;flex:none" onClick=${add}>追加</button>
      </div>
      <label class="sr" for="shop-memo">メモ</label>
      <input id="shop-memo" class="input" value=${memo[0]} placeholder="メモ(数・お店など。なくてもOK)" onInput=${function (e) { memo[1](e.target.value); }} onKeyDown=${function (e) { if (e.key === 'Enter' && !e.isComposing) add(); }} />
      <label class="row" style="font-size:13px;color:var(--fg-2)"><input id="shop-urgent" type="checkbox" checked=${urgentNew[0]} onChange=${function (e) { urgentNew[1](e.target.checked); }} style="width:18px;height:18px;accent-color:var(--accent)" />急ぎ(ホームに「買い物があります」と出す)</label>
      ${recent.length > 0 && html`<div class="stack" style="gap:6px"><span class="label">前に買ったもの(押すと追加)</span>
        <div class="chips">${recent.map(function (n) { return html`<button class="chip" onClick=${function () { addOneOff(store, n); props.toast('「' + n + '」を追加しました'); }}>＋ ${n}</button>`; })}</div></div>`}
    </div>
    ${bought.length > 0 && html`<div class="between"><span class="section-title" style="margin:0">買ったもの(${bought.length}件)</span>
      <button class="btn small ghost" style="padding:4px 12px" onClick=${clearBought}>まとめて消す</button></div>
      <div class="stack" style="gap:6px">${bought.map(row)}</div>`}
    <p class="muted" style="font-size:11px;margin:0">「急ぎ」の印をつけたものが残っていると、ホームに「買い物があります」と出ます。単発のものはチェックすると「買ったもの」に移ります。品名を押すと名前やメモを直せます。</p>`;
}

/* 繰り返し買うものの追加・名前・カテゴリ・並べ替え・削除と、カテゴリの追加・名前の変更 */
function StapleEditor(props) {
  var store = props.store, stp = props.stp;
  var nameS = useState(''), catS = useState(props.cat !== 'all' && props.cat !== 'single' ? props.cat : (stp.cats[0] || {}).id), newCat = useState('');
  function upd(fn) { store.setStaples(fn); }
  function add() {
    var n = nameS[0].trim(); if (!n) return;
    if (stp.items.some(function (x) { return x.name === n; })) { props.toast('「' + n + '」はもう登録しています'); return; }
    var c = catS[0];
    upd(function (st) { st.items.push({ id: 'st-' + uid(), name: n, cat: c }); return st; });
    nameS[1](''); var el = document.getElementById('stp-new'); if (el) el.focus();
  }
  function move(i, d) { upd(function (st) { var a = st.items, j = i + d; if (j < 0 || j >= a.length) return st; var x = a[i]; a[i] = a[j]; a[j] = x; return st; }); }
  function addCat() {
    var n = newCat[0].trim(); if (!n) return;
    if (stp.cats.some(function (c) { return c.name === n; })) { props.toast('同じ名前のカテゴリがあります'); return; }
    upd(function (st) { st.cats.push({ id: 'sc-' + uid(), name: n }); return st; }); newCat[1]('');
  }
  return html`<div class="stack" style="gap:10px">
    <div class="group">${stp.items.map(function (x, i) {
      return html`<div class="row" style="gap:6px;flex-wrap:wrap">
        <label class="sr" for=${'stp-' + x.id}>品名</label>
        <input id=${'stp-' + x.id} class="input" style="flex:1 1 110px;padding:6px 10px;font-size:16px" value=${x.name} onChange=${function (e) { var v = e.target.value.trim(); if (v) upd(function (st) { st.items[i].name = v; return st; }); else e.target.value = x.name; }} />
        <label class="sr" for=${'stc-' + x.id}>カテゴリ</label>
        <select id=${'stc-' + x.id} class="input" style="width:auto;flex:none;padding:6px 8px;font-size:16px" value=${x.cat || ''} onChange=${function (e) { var v = e.target.value; upd(function (st) { st.items[i].cat = v; return st; }); }}>${stp.cats.map(function (c) { return html`<option value=${c.id}>${c.name}</option>`; })}</select>
        <span class="row" style="gap:4px">
          <button class="stepper" aria-label=${x.name + 'を上へ'} disabled=${i === 0} onClick=${function () { move(i, -1); }}>▲</button>
          <button class="stepper" aria-label=${x.name + 'を下へ'} disabled=${i === stp.items.length - 1} onClick=${function () { move(i, 1); }}>▼</button>
          <button class="stepper" aria-label=${x.name + 'を削除'} style="color:var(--bad)" onClick=${function () { upd(function (st) { st.items.splice(i, 1); return st; }); }}>×</button>
        </span>
      </div>`;
    })}
      <div class="row" style="gap:6px;flex-wrap:wrap">
        <label class="sr" for="stp-new">登録する品名</label>
        <input id="stp-new" class="input" style="flex:1 1 110px" value=${nameS[0]} placeholder="例:牛乳" onInput=${function (e) { nameS[1](e.target.value); }} onKeyDown=${function (e) { if (e.key === 'Enter' && !e.isComposing) add(); }} />
        <label class="sr" for="stp-newcat">カテゴリ</label>
        <select id="stp-newcat" class="input" style="width:auto;flex:none;font-size:16px" value=${catS[0]} onChange=${function (e) { catS[1](e.target.value); }}>${stp.cats.map(function (c) { return html`<option value=${c.id}>${c.name}</option>`; })}</select>
        <button class="btn small" style="padding:10px 14px;border-radius:10px" onClick=${add}>登録</button>
      </div>
    </div>
    <span class="label">カテゴリ(名前を押して変えられます)</span>
    <div class="group">${stp.cats.map(function (c, i) {
      var used = stp.items.some(function (x) { return x.cat === c.id; });
      return html`<div class="row" style="gap:6px">
        <label class="sr" for=${'scn-' + c.id}>カテゴリの名前</label>
        <input id=${'scn-' + c.id} class="input" style="flex-grow:1;padding:6px 10px;font-size:16px" value=${c.name} onChange=${function (e) { var v = e.target.value.trim(); if (v) upd(function (st) { st.cats[i].name = v; return st; }); else e.target.value = c.name; }} />
        ${!used && stp.cats.length > 1 && html`<button class="stepper" aria-label=${c.name + 'を削除'} style="color:var(--bad)" onClick=${function () { upd(function (st) { st.cats.splice(i, 1); return st; }); }}>×</button>`}
      </div>`;
    })}
      <div class="row" style="gap:6px">
        <label class="sr" for="scn-new">新しいカテゴリ</label>
        <input id="scn-new" class="input" style="flex-grow:1" value=${newCat[0]} placeholder="カテゴリを追加(例:薬)" onInput=${function (e) { newCat[1](e.target.value); }} onKeyDown=${function (e) { if (e.key === 'Enter' && !e.isComposing) addCat(); }} />
        <button class="btn small" style="padding:10px 14px;border-radius:10px" onClick=${addCat}>追加</button>
      </div>
    </div>
  </div>`;
}
