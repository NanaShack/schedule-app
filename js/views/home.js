import { DOW, pad, parse, addDays, todayStr, toMin, hm, signed, jpDate, nowMin, uid, clamp } from '../lib/date.js';
import { fillShopping } from '../lib/settings.js';
import { catMap, colorOf, catName, inkFor } from '../lib/cats.js';
import { getDay, goalFor, taskStats } from '../lib/plan.js';
import { sleepDayFor, findOpenSleep, sleepFor, clockOf } from '../lib/sleep.js';
import { ART, Gear, tagsOf, TagPills } from '../ui/common.js';
const { html } = window.htmPreact;

export function Home(props) {
  var s = props.store.state, settings = s.settings, cm = catMap(settings);
  var t = todayStr(), day = getDay(s.days, t);
  var sl = sleepFor(s.days, t);
  var goal = goalFor(settings, t);
  var stats = taskStats(day);
  var hour = new Date().getHours();
  var greet = hour < 5 ? 'こんばんは' : hour < 11 ? 'おはようございます' : hour < 18 ? 'こんにちは' : 'こんばんは';
  var events = day.events.slice().sort(function (a, b) { return (a.allDay ? -1 : toMin(a.start)) - (b.allDay ? -1 : toMin(b.start)); });
  var next = null;
  for (var i = 1; i <= 90 && !next; i++) {
    var dd = addDays(t, i), d = s.days[dd];
    if (d && d.events.length) { var e = d.events.slice().sort(function (a, b) { return (toMin(a.start) || 0) - (toMin(b.start) || 0); })[0]; next = { date: dd, ev: e, days: i }; }
  }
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
    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px">
      <button class="card" style="border:none;text-align:left;gap:6px" onClick=${props.onSleep}>
        <span class="between label">昨日の睡眠<span style="color:var(--accent);font-weight:700">記録 ›</span></span>
        <span class="between"><span class="big">${sl ? html`${Math.floor(sl.min / 60)}<small>h</small>${pad(sl.min % 60)}<small>m</small>` : '--'}</span>${ART.moon}</span>
        ${sl ? html`<span style="font-size:12px;font-weight:500" class=${sl.min >= goal.min ? 't-good' : 't-bad'}>目標より ${signed(sl.min - goal.min)}</span>
          <div class="bar"><div style=${'width:' + clamp(sl.min / goal.min * 100, 0, 100) + '%'}></div></div>
          <span class="num muted" style="font-size:11px">${hm(clockOf(sl.bed))} → ${hm(clockOf(sl.wake))}${sl.wakeUps ? '・途中で起きた' + sl.wakeUps + '回' : ''}</span>`
        : html`<span class="muted" style="font-size:12px">ホームの「寝る」「起きた」を押すと記録されます</span>`}
      </button>
      <button class="card" style="border:none;text-align:left;gap:6px" onClick=${props.onTodo}>
        <span class="label">今日のToDo</span>
        <span class="between"><span style="font-size:14px;line-height:1.1">あと<span class="big" style="margin:0 2px">${stats.total - stats.done}</span>件</span>${ART.clip}</span>
        <span class="muted" style="font-size:12px">${stats.total}件中 ${stats.done}件完了</span>
        <div class="bar"><div style=${'width:' + (stats.total ? stats.done / stats.total * 100 : 0) + '%'}></div></div>
        <span class="muted" style="font-size:11px">家事 ${stats.choreDone}/${stats.choreTotal}・ToDo ${stats.todoDone}/${stats.todoTotal}</span>
        ${(s.inbox || []).filter(function (x) { return !x.done; }).length > 0 && html`<span class="muted" style="font-size:11px">いつかやる ${(s.inbox || []).filter(function (x) { return !x.done; }).length}件</span>`}
        ${fillShopping(s.shopping).items.filter(function (x) { return !x.done; }).length > 0 && html`<span class="muted" style="font-size:11px">買い物 ${fillShopping(s.shopping).items.filter(function (x) { return !x.done; }).length}件</span>`}
      </button>
    </div>
    ${(function () {
      var st2 = typeof day.steps === 'number' ? day.steps : null;
      return html`<button class="card" style="border:none;text-align:left;gap:4px" onClick=${props.onDiet}>
        <span class="between label">今日の歩数<span style="color:var(--accent);font-weight:700">記録 ›</span></span>
        <span class="num" style="font-size:18px;font-weight:600">${st2 != null ? st2.toLocaleString('ja-JP') : '--'}<span style="font-size:12px">歩</span></span>
      </button>`;
    })()}
    <div class="card">
      <div class="between"><span class="h2">今日の予定</span><span class="muted" style="font-size:12px">${events.length}件</span></div>
      ${events.length ? events.map(function (e) {
        return html`<button class="evrow" style=${'--c:' + colorOf(cm, e.cat)} onClick=${function () { props.onEditEvent(t, e); }}>
          <span class="time">${e.allDay ? '終日' : e.start}</span>
          <span class="body"><b>${e.title}</b><span>${e.allDay ? '' : e.start + '〜' + (e.end || '') + '・'}${catName(cm, e.cat)}</span><${TagPills} settings=${settings} ev=${e} /></span>
        </button>`;
      }) : html`<div class="empty">${ART.calendar}<span>今日の予定はありません。マンスリーの＋から追加できます。</span></div>`}
    </div>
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
