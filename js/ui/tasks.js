/* 家事・ToDo の1行と、チェックしたときの動き(ホーム・ToDo・マンスリーで共通) */
import { toMin, hm, todayStr, parse, jpDate, signed, uid } from '../lib/date.js';
import { colorOf, catName } from '../lib/cats.js';
import { getDay } from '../lib/plan.js';
import { checkTask, uncheckTask, actualDiff } from '../lib/tasks.js';
import { clockOf } from '../lib/sleep.js';
const { html, useState } = window.htmPreact;

function asItem(a) { var s = toMin(a.start), e = toMin(a.end); if (e <= s) e += 1440; return { src: 'actual', id: a.id, link: a.link, title: a.title, cat: a.cat, start: s, end: e }; }
export function linkedActual(day, task) { return ((day && day.actuals) || []).filter(function (a) { return a.link === 't:' + task.id; })[0] || null; }
export function openLinkedActual(p, date, a) { p.openActual(date, asItem(a), null); }

/* チェック:実績に入れて、その場で「時刻を直す」を出す。外したら実績からも消す */
export function toggleTask(p, date, x) {
  var on = !x.done, now = Date.now();
  var day = getDay(p.store.state.days, date);
  p.store.setDay(date, function (d) { return on ? checkTask(d, x.id, now) : uncheckTask(d, x.id); });
  if (!on) { p.toast('「' + x.title + '」を未完了に戻しました'); return; }
  var a = linkedActual(checkTask(day, x.id, now), x);
  if (a && !linkedActual(day, x)) p.toast('実績 ' + a.start + '–' + a.end + (a.planStart ? '(予定どおり)' : ''), { label: '時刻を直す', run: function () { openLinkedActual(p, date, a); } });
  else p.toast('「' + x.title + '」を完了にしました');
}

/* 実績の状態:直したもの(修正済み)/予定の時刻のまま/チェックした時刻で入れたまま */
export function actualBadge(a) {
  if (!a) return null;
  var d = actualDiff(a);
  if (a.edited) return { text: '修正済み' + (d && d.dur ? '・予定より' + signed(d.dur) : ''), cls: 'fixed' };
  return { text: a.planStart ? '予定のまま' : 'チェック時刻', cls: 'raw' };
}

/* inboxDue: 期限つきの「いつかやる」を同じ見た目で出すとき */
export function TaskRow(props) {
  var x = props.x, p = props.p, date = props.date, cm = props.cm;
  var color = colorOf(cm, x.cat);
  var a = props.actual;
  var sub;
  if (props.due) sub = x.done ? '完了' : x.due < todayStr() ? '期限 ' + jpDate(x.due, false) + '(すぎています)' : x.due === todayStr() ? '期限 今日' : '期限 この日';
  else if (x.done) sub = '完了 ' + (x.doneAt ? hm(clockOf(x.doneAt)) : '');
  else sub = (x.kind === 'chore' ? '家事・' : '') + (x.start ? x.start + (x.end ? '–' + x.end : '') : x.daily ? '毎日・' + (x.min || 30) + '分' : '時間なし');
  var badge = actualBadge(a);
  function onCheck() {
    if (props.due) {
      var on = !x.done;
      p.store.setInbox(function (items) { items.forEach(function (i) { if (i.id === x.id) { i.done = on; i.doneAt = on ? Date.now() : null; } }); return items; });
      if (on) p.toast('「' + x.title + '」を完了にしました');
      return;
    }
    toggleTask(p, date, x);
  }
  function onOpen() { if (props.due) p.openInbox(date, x); else p.openTask(date, x); }
  return html`<div class=${'item trow' + (x.done ? ' done' : '')} style=${'--c:' + color}>
    <button class=${'box big' + (x.done ? ' on' : '')} style="padding:0" aria-label=${x.title + (x.done ? 'を未完了に戻す' : 'を完了にする')} aria-pressed=${String(!!x.done)} onClick=${onCheck}>${x.done ? '✓' : ''}</button>
    <span class="grow">
      <button class="plainbtn" onClick=${onOpen}><span class="title">${x.title}</span><span class=${'sub' + (props.due && !x.done && x.due <= todayStr() ? ' t-bad' : '')}>${sub}</span></button>
      ${x.done && a && html`<button class="actline" aria-label=${x.title + 'の実績の時刻を直す'} onClick=${function () { openLinkedActual(p, date, a); }}>
        <span class="num">実績 ${a.start}–${a.end}</span>${badge && html`<span class=${'abadge ' + badge.cls}>${badge.text}</span>`}<span class="edit">✎ 直す</span>
      </button>`}
    </span>
    ${props.extra}
    ${props.showTag && html`<span class="tag" style=${'--c:' + color}>${props.due ? '期限' : catName(cm, x.cat)}</span>`}
  </div>`;
}

/* 別の日に回す(時刻は外す)。毎日のやることは回さない(その日の分が別に入る) */
export function moveTask(p, from, to, x) {
  p.store.setDay(from, function (d) { d.tasks = d.tasks.filter(function (t) { return t.id !== x.id; }); d.actuals = d.actuals.filter(function (a) { return a.link !== 't:' + x.id; }); return d; });
  p.store.setDay(to, function (d) { d.tasks.push(Object.assign({}, x, { id: uid(), start: null, end: null, done: false, doneAt: null })); return d; });
  p.toast('「' + x.title + '」を' + (to === todayStr() ? '今日' : jpDate(to)) + 'に回しました');
}

/* 1行のさっと追加。Enter か「追加」で登録(時刻・カテゴリはあとから編集で) */
export function QuickAdd(props) {
  var v = useState('');
  function add() {
    var t = v[0].trim(); if (!t) return;
    props.onAdd(t); v[1]('');
    var el = document.getElementById(props.id); if (el) el.focus();
  }
  return html`<div class="quick">
    <label class="sr" for=${props.id}>${props.label}</label>
    <input id=${props.id} class="input" enterkeyhint="done" autocomplete="off" value=${v[0]} placeholder=${props.placeholder} onInput=${function (e) { v[1](e.target.value); }} onKeyDown=${function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); add(); } }} />
    <button class="btn small" aria-label=${props.label + 'を追加'} onClick=${add}>追加</button>
  </div>`;
}

/* ToDo を1件足す(時刻なし・カテゴリ「その他」。休日は枠つき) */
export function addQuickTodo(p, date, title, slot) {
  var task = { id: uid(), kind: 'todo', title: title, cat: 'other', start: null, end: null, done: false, doneAt: null };
  if (slot && slot !== 'any') task.slot = slot;
  p.store.setDay(date, function (d) { d.tasks.push(task); return d; });
  p.toast('「' + title + '」を入れました');
}
export function isSameDay(ms, date) { var d = new Date(ms), x = parse(date); return d.getFullYear() === x.getFullYear() && d.getMonth() === x.getMonth() && d.getDate() === x.getDate(); }
