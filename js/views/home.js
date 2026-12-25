import { DOW, pad, hm2, parse, addDays, todayStr, toMin, hm, signed, jpDate, nowMin, uid, clamp, isHoliday } from '../lib/date.js';
import { shoppingHint } from '../lib/shopping.js';
import { catMap, colorOf, catName, inkFor, isBand } from '../lib/cats.js';
import { getDay, goalFor, planItems, commuteMode, workApplies } from '../lib/plan.js';
import { todayTaskList, checkTask } from '../lib/tasks.js';
import { isOffDay, setDayType, SLOTS, slotOf, dueInbox, progress } from '../lib/today.js';
import { TaskRow, QuickAdd, addQuickTodo, linkedActual, isSameDay, moveTask } from '../ui/tasks.js';
import { PinnedMemos, MemoCard } from '../ui/memos.js';
import { ShopQuick } from './shopping.js';
import { EveningCard } from '../ui/evening.js';
import { sleepDayFor, findOpenSleep, sleepFor, clockOf } from '../lib/sleep.js';
import { todayFreeSlots } from '../lib/free.js';
import { bigSlot, pickOne, remainingSlot, takenKeys } from '../lib/suggest.js';
import { bookCandidates, bookSuggestion } from '../lib/books.js';
import { weightValue, checkRecordTasks, autoTodos } from '../lib/records.js';
import { koyanagiEventsFor } from '../lib/koyanagi.js';
import { watchRows } from '../lib/watch.js';
import { ART, safeUrl, AutoRow, openAuto, Gear, Seg, tagsOf, TagPills } from '../ui/common.js';
const { html, useState } = window.htmPreact;

function fmtMin(m) { m = ((m % 1440) + 1440) % 1440; return Math.floor(m / 60) + ':' + pad(m % 60); }
function safeLinks(settings) {
  return (settings.links || []).filter(function (l) { return l && l.name && safeUrl(l.url); });
}

export function Home(props) {
  var s = props.store.state, settings = s.settings, cm = catMap(settings);
  var turnS = useState(0), turn = turnS[0]; // おすすめの「ほかの」
  var slotS = useState('any'); // 休日のさっと追加の枠
  var t = todayStr(), day = getDay(s.days, t);
  var off = isOffDay(t, day), autoOff = isHoliday(t);
  var sl = sleepFor(s.days, t);
  var goal = goalFor(settings, t, s.days);
  var hour = new Date().getHours();
  var greet = hour < 5 ? 'こんばんは' : hour < 11 ? 'おはようございます' : hour < 18 ? 'こんにちは' : 'こんばんは';
  var works = workApplies(settings, day);
  var mode = commuteMode(settings, day);
  var showDay = Object.assign({}, day, { events: day.events.concat(koyanagiEventsFor(t, s.koyanagi)) }); /* 表示だけ。保存には使わない */
  var allDay = showDay.events.filter(function (e) { return e.allDay; });
  var items = planItems(settings, showDay);
  var todos = todayTaskList(day.tasks); /* 家事も今日のToDoも全部(未完了が上、完了は下) */
  var due = dueInbox(s.inbox, t, function (ms) { return isSameDay(ms, t); }); /* 期限が今日(すぎたものも)の「いつかやる」 */
  /* 設定で出している記録のToDo(体重をはかる など)。記録すると自動でチェックがつく */
  var autos = autoTodos(settings, { day: day, nextDay: s.days[addDays(t, 1)] });
  var prog = progress(day.tasks.concat(autos), due);
  var inboxLeft = (s.inbox || []).filter(function (x) { return !x.done; }).length;
  var yd = s.days[addDays(t, -1)], ySteps = yd && typeof yd.steps === 'number' ? yd.steps : null;
  var shopHint = shoppingHint(s.shopping, works); /* 急ぎの印がついた買い物が残っているときだけ */
  var next = null;
  for (var i = 1; i <= 90 && !next; i++) {
    var dd = addDays(t, i), d = s.days[dd];
    if (d && d.events.length) { var e = d.events.slice().sort(function (a, b) { return (toMin(a.start) || 0) - (toMin(b.start) || 0); })[0]; next = { date: dd, ev: e, days: i }; }
  }
  function setCommute(m) { props.store.setDay(t, function (d) { d.commute = m; return d; }); }
  function setOff(v) {
    props.store.setDay(t, function (d) { return setDayType(d, v, autoOff); });
    props.toast(v ? '今日は休日のホームにしました' : '今日は平日のホームにしました');
  }
  function openItem(it) {
    if (it.src === 'event') { var ev = showDay.events.filter(function (x) { return x.id === it.id; })[0]; if (ev) props.onEditEvent(t, ev); }
    else if (it.src === 'task') { var tk = day.tasks.filter(function (x) { return x.id === it.id; })[0]; if (tk) props.openTask(t, tk); }
    else if (it.src === 'routine') props.openRoutine(t, it);
    else if (it.src === 'commute') props.openCommute(t);
    else if (it.src === 'work') props.openWork(t);
  }
  /* 夜中(朝5時まで)は、寝る前にまとめてチェックできるよう前の日のやることも出す */
  var yDate = addDays(t, -1), yDay = getDay(s.days, yDate);
  var lateNight = nowMin() < 300;
  var yTodos = lateNight ? todayTaskList(yDay.tasks) : [];
  /* 朝からは、昨日チェックし忘れたものを「昨日のやり残し」として出す(今日チェックしたものも元に戻せるよう残す)。閉じたら今日はもう出さない */
  var yLeft = !lateNight && !day.yLeftOff ? todayTaskList(yDay.tasks).filter(function (x) { return !x.done || (x.doneAt && isSameDay(x.doneAt, t)); }) : [];
  if (!yLeft.some(function (x) { return !x.done; })) yLeft = yLeft.filter(function (x) { return x.doneAt && Date.now() - x.doneAt < 10 * 60000; }); /* 全部済んだら少しして消える */
  function closeYLeft() { props.store.setDay(t, function (d) { d.yLeftOff = true; return d; }); props.toast('昨日のやり残しを閉じました'); }
  function row(x, date, dd) { return html`<${TaskRow} x=${x} date=${date} cm=${cm} p=${props} actual=${linkedActual(dd || day, x)} />`; }
  function autoRow(a) {
    return html`<div class=${'item trow' + (a.done ? ' done' : '')} style="--c:var(--accent)">
      <span class=${'box big' + (a.done ? ' on' : '')} role="checkbox" aria-checked=${String(!!a.done)} aria-disabled="true" aria-label=${a.title + '(記録すると自動でつきます)'}>${a.done ? '✓' : ''}</span>
      <button class="plainbtn grow" onClick=${function () { openAuto(a, props); }}><span class="title">${a.title}</span><span class="sub">${a.done ? '記録ずみ' : '記録するとチェックがつきます'}</span></button>
    </div>`;
  }
  function dueRow(x) { return html`<${TaskRow} x=${x} date=${t} cm=${cm} p=${props} due=${true} />`; }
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
    .concat(off ? [] : slots.map(function (sl) { return { at: sl.start, tie: 1, el: slotRow(sl) }; }))
    .sort(function (a, b) { return a.at - b.at || a.tie - b.tie; });
  var links = safeLinks(settings);

  /* ---- 1. 今日やること(平日も休日も一番上) ---- */
  var listBody;
  if (!off) {
    var undone = todos.filter(function (x) { return !x.done; }), doneL = todos.filter(function (x) { return x.done; });
    listBody = html`
      ${undone.map(function (x) { return row(x, t); })}
      ${due.filter(function (x) { return !x.done; }).map(dueRow)}
      ${autos.filter(function (a) { return !a.done; }).map(autoRow)}
      ${autos.filter(function (a) { return a.done; }).map(autoRow)}
      ${doneL.map(function (x) { return row(x, t); })}
      ${due.filter(function (x) { return x.done; }).map(dueRow)}`;
  } else {
    listBody = SLOTS.map(function (sv) {
      var inSlot = todos.filter(function (x) { return slotOf(x) === sv[0]; });
      var dueHere = sv[0] === 'any' ? due : [];
      var autoHere = sv[0] === 'any' ? autos : [];
      if (!inSlot.length && !dueHere.length && !autoHere.length) return null;
      var u = inSlot.filter(function (x) { return !x.done; }), dn = inSlot.filter(function (x) { return x.done; });
      return html`<div class="slotgroup"><span class="slotname">${sv[1]}</span>
        ${u.map(function (x) { return row(x, t); })}${dueHere.filter(function (x) { return !x.done; }).map(dueRow)}${autoHere.filter(function (a) { return !a.done; }).map(autoRow)}${autoHere.filter(function (a) { return a.done; }).map(autoRow)}${dn.map(function (x) { return row(x, t); })}${dueHere.filter(function (x) { return x.done; }).map(dueRow)}
      </div>`;
    });
  }
  var pct = prog.total ? Math.round(prog.done / prog.total * 100) : 0;
  var todayCard = html`<section class="card today" aria-label=${off ? 'やること' : '今日のToDo'}>
    <div class="between"><span class="h2" style="font-size:17px">${off ? 'やること' : '今日のToDo'}</span>
      <span class="num" style="font-size:15px;font-weight:600">${prog.done}/${prog.total}<span style="font-family:var(--font-body);font-size:12px;font-weight:500;margin-left:2px">完了</span></span></div>
    <div class="bar big" role="progressbar" aria-label="進み具合" aria-valuemin="0" aria-valuemax=${prog.total} aria-valuenow=${prog.done}><div style=${'width:' + pct + '%'}></div></div>
    ${yTodos.length > 0 && html`<span class="label" style="margin-top:2px">昨日の分(${jpDate(yDate)})</span>${yTodos.map(function (x) { return row(x, yDate, yDay); })}<span class="label" style="margin-top:4px">今日の分</span>`}
    ${yLeft.length > 0 && html`<div class="yleft" role="region" aria-label="昨日のやり残し">
      <div class="between"><span class="label" style="color:var(--bad);font-weight:700">昨日のやり残し(${jpDate(yDate)})・${yLeft.filter(function (x) { return !x.done; }).length}件</span>
        <button class="linkbtn" style="padding:0" onClick=${closeYLeft}>閉じる</button></div>
      ${yLeft.map(function (x) {
        return html`<${TaskRow} x=${x} date=${yDate} cm=${cm} p=${props} actual=${linkedActual(yDay, x)}
          extra=${!x.done && !x.daily && html`<button class="btn small sub" style="flex:none;border:1.5px solid var(--line)" aria-label=${x.title + 'を今日に回す'} onClick=${function () { moveTask(props, yDate, t, x); }}>今日に回す</button>`} />`;
      })}
      <span class="muted" style="font-size:11px">チェックすると昨日の分として完了になります。</span>
    </div>`}
    ${prog.total ? listBody : html`<span class="muted" style="font-size:13px">${off ? '今日やることはまだありません。下の欄に書くとすぐ入ります。' : '今日のToDoはまだありません。下の欄に書くとすぐ入ります。'}</span>`}
    ${off && html`<div class="seg mini" role="group" aria-label="追加する枠">${SLOTS.map(function (sv) { return html`<button aria-pressed=${String(slotS[0] === sv[0])} onClick=${function () { slotS[1](sv[0]); }}>${sv[1]}</button>`; })}</div>`}
    <${QuickAdd} id="home-todo" label=${off ? 'やること' : 'ToDo'} placeholder=${off ? 'やることを書く' : 'ToDoを書く(例:銀行に電話)'} onAdd=${function (title) { addQuickTodo(props, t, title, off ? slotS[0] : null); }} />
    <div class="between" style="gap:8px">
      <button class="linkbtn" onClick=${function () { props.openTask(t, null); }}>＋ 家事リストから選ぶ</button>
      <button class="linkbtn" onClick=${props.onTodo}>ToDo${inboxLeft ? '・いつかやる ' + inboxLeft + '件' : ''} ›</button>
    </div>
  </section>`;

  var scheduleInner = html`
    ${works && html`<div class="between" style="gap:12px">
      <span style="font-size:13px;font-weight:700">今日の通勤</span>
      <div style="width:180px"><${Seg} label="今日の通勤" value=${mode} onChange=${setCommute} options=${[['car', '車'], ['train', '電車・徒歩']]} /></div>
    </div>`}
    ${allDay.map(function (e) {
      return html`<button class="evrow" style=${'--c:' + colorOf(cm, e.cat) + (e.maybe ? ';opacity:.5' : '')} onClick=${function () { props.onEditEvent(t, e); }}>
        <span class="time">終日</span>
        <span class="body"><b>${e.title}</b><span>${catName(cm, e.cat)}</span><${TagPills} settings=${settings} ev=${e} /></span>
      </button>`;
    })}
    ${flow.map(function (f) { return f.el; })}
    ${!items.length && !allDay.length && html`<div class="empty">${ART.calendar}<span>今日の予定はありません。マンスリーの＋から追加できます。</span></div>`}`;
  var scheduleCard = off
    ? html`<details class="card fold"><summary><span class="h2">今日の予定(時間割)</span><span class="muted" style="font-size:12px">${items.length + allDay.length}件 ▾</span></summary>${scheduleInner}</details>`
    : html`<section class="card" aria-label="今日の予定"><div class="between"><span class="h2">今日の予定</span><span class="muted" style="font-size:12px">${items.length + allDay.length}件</span></div>${scheduleInner}</section>`;

  /* ---- 今日見るもの(配信予定)。前日・翌日の予定は、その予定の日付で開く ---- */
  function eventsOn(date) { return getDay(s.days, date).events.concat(koyanagiEventsFor(date, s.koyanagi)); }
  var watch = watchRows({ cm: cm, now: nowMin(), prev: eventsOn(yDate), today: showDay.events, next: eventsOn(addDays(t, 1)) });
  var watchCard = watch.length > 0 && html`<section class="card watch" aria-label="今日見るもの">
    <span class="h2">📺 今日見るもの</span>
    ${watch.map(function (r) {
      return html`<button key=${r.key} class=${'watchrow' + (r.live ? ' live' : '')} style=${'--c:' + colorOf(cm, r.ev.cat)} onClick=${function () { props.onEditEvent(addDays(t, r.day), r.ev); }}>
        <b>${r.title}</b>
        <span class="when"><span>${r.when}</span>${r.place && html`<span class="place">(${r.place})</span>`}</span>
        ${r.lines.map(function (l) { return html`<span class=${'line' + (l.live ? ' live' : '')}>└ ${l.text}</span>`; })}
      </button>`;
    })}
  </section>`;

  return html`<div class="app">
    <div class="top">
      <div class="stack" style="gap:0;min-width:0">
        <span class="muted" style="font-size:12px">${parse(t).getFullYear()}年・${greet}</span>
        <span style="font-size:24px;font-weight:700;line-height:1.2;white-space:nowrap">${jpDate(t, false)}<span style="font-size:15px;font-weight:500;margin-left:6px">${DOW[parse(t).getDay()]}曜日</span></span>
      </div>
      <div class="row" style="gap:6px">
        <div class="seg mini" role="group" aria-label="今日のホーム" style="width:112px">${[[false, '平日'], [true, '休日']].map(function (o) { return html`<button aria-pressed=${String(off === o[0])} onClick=${function () { if (off !== o[0]) setOff(o[0]); }}>${o[1]}</button>`; })}</div>
        <${Gear} onClick=${props.onGear} />
      </div>
    </div>
    ${watchCard}
    ${props.banner}
    ${todayCard}
    <${PinnedMemos} store=${props.store} />
    ${!off && shopHint && html`<button style="border:none;background:none;padding:0;text-align:left;font-size:13px;font-weight:700;color:var(--bad)" onClick=${props.onShopping}>🛒 ${shopHint} ›</button>`}
    ${off && html`<${ShopQuick} store=${props.store} toast=${props.toast} onOpen=${props.onShopping} />`}
    ${scheduleCard}
    <${RecordsCard} store=${props.store} toast=${props.toast} openSleep=${props.openSleep} openRecord=${props.openRecord} onHealth=${props.onHealth} sl=${sl} goal=${goal} day=${day} ySteps=${ySteps} />
    <${EveningCard} store=${props.store} date=${yDate} title="昨日の夜の使い方(仕事のあと〜就寝)" openActual=${props.openActual} openSleep=${props.openSleep} />
    <${MemoCard} store=${props.store} toast=${props.toast} />
    ${pick && html`<div class="card" style="gap:8px">
      <div class="between"><span class="h2">今日のおすすめ</span><button class="btn small ghost" style="padding:4px 12px" onClick=${function () { turnS[1](turn + 1); }}>ほかの</button></div>
      <span class="muted" style="font-size:12px">空き時間 ${fmtMin(big.start)}〜${fmtMin(big.end)}(${taken.length ? "のこり" + durJa(rest.end - rest.start) : durJa(big.end - big.start)})</span>
      <div class="between" style="gap:8px"><span style="font-size:15px;font-weight:700">${pick.text}</span><button class="btn small" style="padding:4px 14px" aria-label=${pick.text + ' をやる'} onClick=${function () { doSuggest(pick); }}>やる</button></div>
    </div>`}
    ${wishes.length > 0 && html`<div class="card">
      <div class="between"><span class="h2">やりたい</span><button class="btn small ghost" style="padding:4px 12px" onClick=${props.onTodo}>ToDo ›</button></div>
      <div class="row" style="flex-wrap:wrap;gap:8px">${wishes.map(function (w) {
        return html`<button class="btn small sub" onClick=${function () { props.openWish(w); }}>${w.name}</button>`;
      })}</div>
    </div>`}
    ${links.length > 0 && html`<div class="row" style="flex-wrap:wrap;gap:8px">${links.map(function (l) {
      return html`<a class="btn small sub" href=${l.url} style="text-decoration:none">${l.name}</a>`;
    })}</div>`}
    ${next && html`<div class="stack">
      <span class="label" style="font-size:13px">次の予定</span>
      <button class="card" style=${'border:none;text-align:left;flex-direction:row;align-items:center;justify-content:space-between;background:' + colorOf(cm, next.ev.cat) + ';color:' + inkFor(colorOf(cm, next.ev.cat))} onClick=${function () { props.onEditEvent(next.date, next.ev); }}>
        <span class="stack" style="gap:2px"><span style="font-size:12px;opacity:.85">${jpDate(next.date)}${next.ev.allDay ? '' : ' ' + next.ev.start}</span><span style="font-size:15px;font-weight:700">${next.ev.title}</span>${tagsOf(settings, next.ev).length > 0 && html`<span style="font-size:11px;opacity:.9">${tagsOf(settings, next.ev).map(function (t) { return '#' + t.name; }).join(' ')}</span>`}</span>
        <span class="row"><span style="font-size:13px;font-weight:500">${next.days === 1 ? '明日' : 'あと' + next.days + '日'}</span>${ART.ticket}</span>
      </button>
    </div>`}
  </div>`;
}

/* 歩数・体重・睡眠の記録(ホーム)。今日まだのものは赤い「未記録」。押すとその場で入力 */
function RecordsCard(props) {
  var day = props.day, sl = props.sl, goal = props.goal;
  var w = weightValue(day), st = typeof day.steps === 'number' ? day.steps : null;
  var missing = [];
  if (st == null) missing.push('歩数');
  if (w == null) missing.push('体重');
  if (!sl) missing.push('睡眠');
  function tile(label, value, unit, onClick, sub) {
    var none = value == null;
    return html`<button class=${'rectile' + (none ? ' none' : '')} aria-label=${label + (none ? '(まだ記録していません)を入れる' : 'を直す')} onClick=${onClick}>
      <span class="label">${label}</span>
      <span class="num v">${none ? '未記録' : html`${value}<small>${unit}</small>`}</span>
      ${sub}
    </button>`;
  }
  return html`<section class="card" aria-label="記録">
    <div class="between"><span class="h2">記録</span>
      ${missing.length ? html`<span class="t-bad" style="font-size:12px;font-weight:700">今日まだ:${missing.join('・')}</span>` : html`<span class="t-good" style="font-size:12px;font-weight:700">今日の記録はそろっています</span>`}</div>
    <${SleepButtons} store=${props.store} toast=${props.toast} openSleep=${props.openSleep} />
    <div class="rectiles">
      ${tile('歩数', st != null ? st.toLocaleString('ja-JP') : null, '歩', function () { props.openRecord('steps'); }, props.ySteps != null && html`<span class="muted" style="font-size:10px">昨日 ${props.ySteps.toLocaleString('ja-JP')}</span>`)}
      ${tile('体重', w != null ? w.toFixed(1) : null, 'kg', function () { props.openRecord('weight'); })}
      ${tile('睡眠', sl ? Math.floor(sl.min / 60) + 'h' + pad(sl.min % 60) : null, 'm', function () { props.openSleep(todayStr()); }, sl && html`<span style="font-size:10px" class=${sl.min >= goal.min ? 't-good' : 't-bad'}>目標より ${signed(sl.min - goal.min)}</span>`)}
    </div>
    <button class="linkbtn" style="align-self:flex-start" onClick=${props.onHealth}>体重・歩数・睡眠時間の推移 ›</button>
  </section>`;
}

/* 寝る・起きたボタン（ホーム） */
export function SleepButtons(props) {
  var s = props.store.state;
  var openSleep = findOpenSleep(s.days);
  function pressBed() {
    var now = Date.now(), sd = sleepDayFor(now);
    props.store.setDay(sd, function (d) { d.sleeps = (d.sleeps || []).concat([{ id: uid(), bed: now, wake: null }]); return d; });
    props.store.setDay(todayStr(), function (d) { return checkRecordTasks(d, 'bed', now); }); /* 「就寝」などのやることにチェック */
    props.toast('就寝 ' + hm(nowMin()) + ' を記録しました');
  }
  function pressWake() {
    if (!openSleep) { props.openSleep(todayStr(), { wakeNow: true }); return; }
    var now = Date.now(), o = openSleep;
    props.store.setDay(o.date, function (d) { (d.sleeps || []).forEach(function (g) { if (g.id === o.seg.id) g.wake = now; }); return d; });
    props.store.setDay(todayStr(), function (d) { return checkRecordTasks(d, 'wake', now); });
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
