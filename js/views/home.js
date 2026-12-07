import { DOW, pad, hm2, parse, addDays, todayStr, toMin, hm, signed, jpDate, nowMin, uid, clamp } from '../lib/date.js';
import { fillShopping } from '../lib/settings.js';
import { shoppingHint } from '../lib/shopping.js';
import { catMap, colorOf, catName, inkFor, isBand } from '../lib/cats.js';
import { getDay, goalFor, planItems, commuteMode, workApplies } from '../lib/plan.js';
import { checkTask, uncheckTask, todayTaskList } from '../lib/tasks.js';
import { sleepDayFor, findOpenSleep, sleepFor, clockOf } from '../lib/sleep.js';
import { todayFreeSlots } from '../lib/free.js';
import { bigSlot, pickOne, remainingSlot, takenKeys } from '../lib/suggest.js';
import { bookCandidates, bookSuggestion } from '../lib/books.js';
import { missingRecords, autoTodos } from '../lib/records.js';
import { koyanagiEventsFor } from '../lib/koyanagi.js';
import { ART, safeUrl, AutoRow, openAuto, Gear, Seg, tagsOf, TagPills } from '../ui/common.js';
const { html, useState } = window.htmPreact;

function fmtMin(m) { m = ((m % 1440) + 1440) % 1440; return Math.floor(m / 60) + ':' + pad(m % 60); }
function safeLinks(settings) {
  return (settings.links || []).filter(function (l) { return l && l.name && safeUrl(l.url); });
}

export function Home(props) {
  var s = props.store.state, settings = s.settings, cm = catMap(settings);
  var turnS = useState(0), turn = turnS[0]; // おすすめの「ほかの」
  var t = todayStr(), day = getDay(s.days, t);
  var sl = sleepFor(s.days, t);
  var goal = goalFor(settings, t, s.days);
  var hour = new Date().getHours();
  var greet = hour < 5 ? 'こんばんは' : hour < 11 ? 'おはようございます' : hour < 18 ? 'こんにちは' : 'こんばんは';
  var works = workApplies(settings, day);
  var mode = commuteMode(settings, day);
  var showDay = Object.assign({}, day, { events: day.events.concat(koyanagiEventsFor(t, s.koyanagi)) }); /* 表示だけ。保存には使わない */
  var allDay = showDay.events.filter(function (e) { return e.allDay; });
  var items = planItems(settings, showDay);
  var todos = todayTaskList(day.tasks); /* 家事も今日のToDoも全部(時間の入ったものは流れにも出る) */
  var shopLeft = fillShopping(s.shopping).items.filter(function (x) { return !x.done; }).length;
  var yd = s.days[addDays(t, -1)], ySteps = yd && typeof yd.steps === 'number' ? yd.steps : null;
  var inboxLeft = (s.inbox || []).filter(function (x) { return !x.done; }).length;
  var counts = [];
  if (inboxLeft > 0) counts.push('いつかやる ' + inboxLeft + '件');
  if (shopLeft > 0) counts.push('買い物 ' + shopLeft + '件');
  var hints = [];
  var shopHint = shoppingHint(s.shopping, works); /* 急ぎの印がついた買い物が残っているときだけ */
  if (ySteps != null && ySteps < 3000) hints.push('昨日は' + ySteps.toLocaleString('ja-JP') + '歩でした');
  var next = null;
  for (var i = 1; i <= 90 && !next; i++) {
    var dd = addDays(t, i), d = s.days[dd];
    if (d && d.events.length) { var e = d.events.slice().sort(function (a, b) { return (toMin(a.start) || 0) - (toMin(b.start) || 0); })[0]; next = { date: dd, ev: e, days: i }; }
  }
  function setCommute(m) { props.store.setDay(t, function (d) { d.commute = m; return d; }); }
  function openItem(it) {
    if (it.src === 'event') { var ev = showDay.events.filter(function (x) { return x.id === it.id; })[0]; if (ev) props.onEditEvent(t, ev); }
    else if (it.src === 'task') { var tk = day.tasks.filter(function (x) { return x.id === it.id; })[0]; if (tk) props.openTask(t, tk); }
    else if (it.src === 'routine') props.openRoutine(t, it);
    else if (it.src === 'commute') props.openCommute(t);
    else if (it.src === 'work') props.openWork(t);
  }
  function toggleTask(x, date) {
    var on = !x.done;
    props.store.setDay(date || t, function (d) { return on ? checkTask(d, x.id, Date.now()) : uncheckTask(d, x.id); });
  }
  /* 夜中(朝5時まで)は、寝る前にまとめてチェックできるよう前の日のやることも出す */
  var yDate = addDays(t, -1);
  var yTodos = nowMin() < 300 ? todayTaskList(getDay(s.days, yDate).tasks) : [];
  function taskRow(x, date) {
    var color = colorOf(cm, x.cat);
    var when = x.start ? x.start + (x.end ? '–' + x.end : '') : '時間なし';
    var sub = x.done ? '完了' + (x.doneAt ? ' ' + hm(clockOf(x.doneAt)) : '') : x.daily && !x.start ? '毎日・' + (x.min || 30) + '分' : (x.kind === 'chore' ? '家事・' : '') + when;
    return html`<div class=${'item' + (x.done ? ' done' : '')} style=${'--c:' + color}>
      <button class=${'box' + (x.done ? ' on' : '')} style="padding:0" aria-label=${x.title + (x.done ? 'を未完了に戻す' : 'を完了にする')} aria-pressed=${String(!!x.done)} onClick=${function () { toggleTask(x, date); }}>${x.done ? '✓' : ''}</button>
      <button class="grow" style="border:none;background:none;padding:0;text-align:left" onClick=${function () { props.openTask(date, x); }}><span class="title">${x.title}</span><span class="sub">${sub}</span></button>
    </div>`;
  }
  function flowRow(it) {
    var band = isBand(cm, it.cat), color = it.faint ? '#9AA0A8' : colorOf(cm, it.cat); /* 時間割だけの予定はグレー */
    var evObj = it.src === 'event' ? showDay.events.filter(function (x) { return x.id === it.id; })[0] : null;
    return html`<button class="evrow" style=${'--c:' + color + (it.maybe ? ';opacity:.5' : band ? ';opacity:.55' : '')} onClick=${function () { openItem(it); }}>
      <span class="time">${fmtMin(it.start)}</span>
      <span class="body"><b>${it.title}</b><span>${fmtMin(it.start)}〜${fmtMin(it.end)}・${catName(cm, it.cat)}${it.done ? '・完了' : ''}</span>${evObj && html`<${TagPills} settings=${settings} ev=${evObj} />`}</span>
    </button>`;
  }
  var wishes = (Array.isArray(settings.wishes) ? settings.wishes : []).filter(function (w) { return w && w.name; });
  var slots = todayFreeSlots({ settings: settings, days: s.days, date: t, now: nowMin() });
  /* まとまった空き時間(60分以上)がある日だけ、時間割とは分けて1つだけ誘う。やるを押したら今日はもう出さない */
  var big = bigSlot(slots);
  var bookSgs = bookCandidates(s.books || [], { includeDone: settings.bookIncludeDone }).map(function (b) { return bookSuggestion(b, 30); });
  var rest = remainingSlot(big, day.tasks); /* やるにした分を引いて、まだ60分以上あれば次を出す */
  var taken = takenKeys(day.tasks);
  var pick = rest ? pickOne({ slot: rest, wishes: wishes, books: bookSgs, last: settings.suggestLast || {}, turn: turn, exclude: taken, seed: t + ':' + (big.origStart != null ? big.origStart : big.start) + ':' + taken.length }) : null;
  function doSuggest(sg) {
    var w = sg.wishId ? wishes.filter(function (x) { return x.id === sg.wishId; })[0] : null;
    var task = { id: uid(), kind: 'todo', title: w ? w.name : sg.title || sg.text, cat: sg.cat, min: sg.min, start: null, end: null, done: false, doneAt: null };
    if (sg.wishId) task.wish = sg.wishId; else task.book = sg.bookId;
    props.store.setDay(t, function (d) { d.tasks.push(task); return d; });
    props.store.setSettings(function (st) { st.suggestLast = Object.assign({}, st.suggestLast); st.suggestLast[sg.key] = t; return st; });
    turnS[1](0);
    props.toast('やることに入れました');
  }
  function durJa(m) { return m >= 60 ? Math.floor(m / 60) + '時間' + (m % 60 ? (m % 60) + '分' : '') : m + '分'; }
  function slotRow(slot) {
    return html`<div class="row" style="gap:8px;padding:6px 0;border-top:1px dashed var(--line-2)"><span class="time">${fmtMin(slot.start)}</span><span class="muted" style="font-size:12px">空き ${durJa(slot.end - slot.start)}</span></div>`;
  }
  var flow = items.map(function (it) { return { at: it.start, tie: 0, el: flowRow(it) }; })
    .concat(slots.map(function (sl) { return { at: sl.start, tie: 1, el: slotRow(sl) }; }))
    .sort(function (a, b) { return a.at - b.at || a.tie - b.tie; });
  var missing = missingRecords({ day: day });
  var autos = autoTodos(settings, { day: day, nextDay: s.days[addDays(t, 1)] });
  var links = safeLinks(settings);
  return html`<div class="app">
    <div class="top">
      <div class="stack" style="gap:0">
        <span class="muted" style="font-size:13px">${parse(t).getFullYear()}年</span>
        <span style="font-size:26px;font-weight:700;line-height:1.2">${jpDate(t, false)}<span style="font-size:16px;font-weight:500;margin-left:6px">${DOW[parse(t).getDay()]}曜日</span></span>
        <span style="font-size:13px;color:var(--fg-2)">${greet}</span>
      </div>
      <div class="row" style="gap:4px">${hour >= 18 || hour < 5 ? ART.night : ART.sunrise}<${Gear} onClick=${props.onGear} /></div>
    </div>
    ${props.banner}
    <${SleepButtons} store=${props.store} toast=${props.toast} openSleep=${props.openSleep} />
    ${works && html`<div class="between" style="gap:12px">
      <span style="font-size:13px;font-weight:700">今日の通勤</span>
      <div style="width:180px"><${Seg} label="今日の通勤" value=${mode} onChange=${setCommute} options=${[['car', '車'], ['train', '電車・徒歩']]} /></div>
    </div>`}
    ${shopHint && html`<button style="border:none;background:none;padding:0;text-align:left;font-size:13px;font-weight:700;color:var(--bad)" onClick=${props.onShopping}>🛒 ${shopHint} ›</button>`}
    ${hints.length > 0 && html`<span class="muted" style="font-size:12px">${hints.join('・')}</span>`}
    ${missing.length > 0 && html`<div class="row" style="gap:6px;font-size:12px"><span class="muted">今日まだ:</span>${missing.map(function (m, i) {
      return html`<span class="row" style="gap:6px">${i > 0 && html`<span class="muted">・</span>`}<button style="border:none;background:none;padding:0;font-size:12px;font-weight:700;color:var(--accent)" onClick=${function () { props.openRecord(m === '体重' ? 'weight' : 'steps'); }}>${m}</button></span>`;
    })}</div>`}
    <div class="card">
      <div class="between"><span class="h2">今日の流れ</span><span class="muted" style="font-size:12px">${items.length + allDay.length}件</span></div>
      ${allDay.map(function (e) {
        return html`<button class="evrow" style=${'--c:' + colorOf(cm, e.cat) + (e.maybe ? ';opacity:.5' : '')} onClick=${function () { props.onEditEvent(t, e); }}>
          <span class="time">終日</span>
          <span class="body"><b>${e.title}</b><span>${catName(cm, e.cat)}</span><${TagPills} settings=${settings} ev=${e} /></span>
        </button>`;
      })}
      ${flow.map(function (f) { return f.el; })}
      ${!items.length && !allDay.length && html`<div class="empty">${ART.calendar}<span>今日の予定はありません。マンスリーの＋から追加できます。</span></div>`}
    </div>
    ${pick && html`<div class="card" style="gap:8px">
      <div class="between"><span class="h2">今日のおすすめ</span><button class="btn small ghost" style="padding:4px 12px" onClick=${function () { turnS[1](turn + 1); }}>ほかの</button></div>
      <span class="muted" style="font-size:12px">空き時間 ${fmtMin(big.start)}〜${fmtMin(big.end)}(${taken.length ? "のこり" + durJa(rest.end - rest.start) : durJa(big.end - big.start)})</span>
      <div class="between" style="gap:8px"><span style="font-size:15px;font-weight:700">${pick.text}</span><button class="btn small" style="padding:4px 14px" aria-label=${pick.text + ' をやる'} onClick=${function () { doSuggest(pick); }}>やる</button></div>
    </div>`}
    <div class="card">
      <div class="between"><span class="h2">やること</span><button class="btn small ghost" style="padding:4px 12px" onClick=${props.onTodo}>ToDo ›</button></div>
      ${autos.map(function (a) { return html`<${AutoRow} a=${a} onOpen=${function (x) { openAuto(x, props); }} />`; })}
      ${yTodos.length > 0 && html`<span class="label" style="margin-top:2px">昨日の分(${jpDate(yDate)})</span>${yTodos.map(function (x) { return taskRow(x, yDate); })}<span class="label" style="margin-top:4px">今日の分</span>`}
      ${todos.length ? todos.map(function (x) { return taskRow(x, t); }) : !autos.length && html`<span class="muted" style="font-size:12px">今日のやることはありません。ToDoの＋から家事やToDoを追加できます。</span>`}
      ${counts.length > 0 && html`<button class="muted" style="border:none;background:none;padding:0;text-align:left;font-size:11px" onClick=${props.onTodo}>${counts.join('・')}</button>`}
    </div>
    ${wishes.length > 0 && html`<div class="card">
      <div class="between"><span class="h2">やりたい</span><button class="btn small ghost" style="padding:4px 12px" onClick=${props.onTodo}>ToDo ›</button></div>
      <div class="row" style="flex-wrap:wrap;gap:8px">${wishes.map(function (w) {
        return html`<button class="btn small sub" onClick=${function () { props.openWish(w); }}>${w.name}</button>`;
      })}</div>
    </div>`}
    ${links.length > 0 && html`<div class="row" style="flex-wrap:wrap;gap:8px">${links.map(function (l) {
      return html`<a class="btn small sub" href=${l.url} style="text-decoration:none">${l.name}</a>`;
    })}</div>`}
    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">
      <button class="card tight" style="border:none;text-align:left;gap:2px" onClick=${props.onSleep}>
        <span class="between label">昨日の睡眠<span style="color:var(--accent);font-weight:700">›</span></span>
        <span class="num" style="font-size:16px;font-weight:600">${sl ? Math.floor(sl.min / 60) + 'h' + pad(sl.min % 60) + 'm' : '--'}</span>
        ${sl && html`<span style="font-size:11px" class=${sl.min >= goal.min ? 't-good' : 't-bad'}>目標より ${signed(sl.min - goal.min)}</span>`}
      </button>
      <button class="card tight" style="border:none;text-align:left;gap:2px" onClick=${props.onDiet}>
        <span class="between label">今日の歩数<span style="color:var(--accent);font-weight:700">›</span></span>
        <span class="num" style="font-size:16px;font-weight:600">${typeof day.steps === 'number' ? day.steps.toLocaleString('ja-JP') : '--'}<span style="font-size:11px">歩</span></span>
      </button>
    </div>
    <button class="btn sub" style="text-align:left;display:flex;justify-content:space-between;align-items:center" onClick=${props.onHealth}><span>ヘルス(体重・歩数・睡眠時間の推移)</span><span style="color:var(--accent);font-weight:700">›</span></button>
    ${next && html`<div class="stack">
      <span class="label" style="font-size:13px">次の予定</span>
      <button class="card" style=${'border:none;text-align:left;flex-direction:row;align-items:center;justify-content:space-between;background:' + colorOf(cm, next.ev.cat) + ';color:' + inkFor(colorOf(cm, next.ev.cat))} onClick=${function () { props.onEditEvent(next.date, next.ev); }}>
        <span class="stack" style="gap:2px"><span style="font-size:12px;opacity:.85">${jpDate(next.date)}${next.ev.allDay ? '' : ' ' + next.ev.start}</span><span style="font-size:15px;font-weight:700">${next.ev.title}</span>${tagsOf(settings, next.ev).length > 0 && html`<span style="font-size:11px;opacity:.9">${tagsOf(settings, next.ev).map(function (t) { return '#' + t.name; }).join(' ')}</span>`}</span>
        <span class="row"><span style="font-size:13px;font-weight:500">${next.days === 1 ? '明日' : 'あと' + next.days + '日'}</span>${ART.ticket}</span>
      </button>
    </div>`}
  </div>`;
}

/* 寝る・起きたボタン（ホーム） */
export function SleepButtons(props) {
  var s = props.store.state;
  var openSleep = findOpenSleep(s.days);
  function pressBed() {
    var now = Date.now(), sd = sleepDayFor(now);
    props.store.setDay(sd, function (d) { d.sleeps = (d.sleeps || []).concat([{ id: uid(), bed: now, wake: null }]); return d; });
    props.toast('就寝 ' + hm(nowMin()) + ' を記録しました');
  }
  function pressWake() {
    if (!openSleep) { props.openSleep(todayStr(), { wakeNow: true }); return; }
    var now = Date.now(), o = openSleep;
    props.store.setDay(o.date, function (d) { (d.sleeps || []).forEach(function (g) { if (g.id === o.seg.id) g.wake = now; }); return d; });
    props.toast('起床 ' + hm(nowMin()) + ' を記録しました');
  }
  return html`<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">
        <button class="card tight" style=${'border:none;flex-direction:row;align-items:center;gap:10px;text-align:left;' + (openSleep ? 'background:#F6D77A;color:#1C2230' : 'background:color-mix(in srgb,#F6D77A 30%,var(--surface))')} onClick=${pressWake}>
          <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="7" fill=${openSleep ? '#FFFFFF' : '#F6D77A'}></circle><g fill=${openSleep ? '#FFFFFF' : '#F6D77A'}><rect x="13" y="1" width="2" height="4" rx="1"></rect><rect x="13" y="23" width="2" height="4" rx="1"></rect><rect x="1" y="13" width="4" height="2" rx="1"></rect><rect x="23" y="13" width="4" height="2" rx="1"></rect></g></svg>
          <span class="stack" style="gap:0"><span style="font-size:14px;font-weight:700">起きた</span><span style="font-size:11px">${openSleep ? hm(clockOf(openSleep.seg.bed)) + 'から睡眠中' : '押した時刻を記録'}</span></span>
        </button>
        <button class="card tight" style=${'border:none;flex-direction:row;align-items:center;gap:10px;text-align:left;background:var(--accent);color:var(--accent-ink);' + (openSleep ? 'opacity:.5' : '')} disabled=${!!openSleep} onClick=${pressBed}>
          <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><path d="M15 4a10 10 0 1 0 9 14A8.5 8.5 0 0 1 15 4z" fill="#F3D27A"></path></svg>
          <span class="stack" style="gap:0"><span style="font-size:14px;font-weight:700">寝る</span><span style="font-size:11px">${openSleep ? '「起きた」を押すと終わります' : '二度寝のときももう一度押す'}</span></span>
        </button>
      </div>`;
}
